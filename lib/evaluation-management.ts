import { buildEvaluationWorkspaceStudents, sortEvaluationList, type EvaluationListItem, type EvaluationWorkspaceStudent } from "./evaluation-workspace.ts";
import { filterEvaluationStudents, type EvaluationServiceFilter, type EvaluationStudentStatusFilter } from "./evaluation-student-filter.ts";
import type { EvaluationStudentSummary } from "../types/evaluation-progress.ts";

export const EVALUATION_REMINDER_DAYS = [0, 30, 60, 90] as const;
export type EvaluationReminderDays = typeof EVALUATION_REMINDER_DAYS[number];
export const validEvaluationReminderDays = (value: unknown): value is EvaluationReminderDays => EVALUATION_REMINDER_DAYS.some(days => value === days);
export const savedEvaluationReminderDays = (settings: unknown): EvaluationReminderDays => {
  const days = settings && typeof settings === "object" ? (settings as { evaluationReminderDays?: unknown }).evaluationReminderDays : undefined;
  return validEvaluationReminderDays(days) ? days : 0;
};
export type EvaluationManagementFilter = "ALL" | "COMPLETED" | "NONE" | "IN_PROGRESS" | "SUGGESTED";
export type EvaluationManagementStudent = EvaluationWorkspaceStudent & {
  completedCount: number; lastCompletedDate: string; inProgressId: string; hasDraft: boolean; suggested: boolean;
};

export function buildEvaluationManagement(students: EvaluationStudentSummary[], evaluations: EvaluationListItem[], today: string, days: EvaluationReminderDays): EvaluationManagementStudent[] {
  const uniqueStudents = [...new Map(students.map(student => [student.id, student])).values()];
  const uniqueEvaluations = [...new Map(evaluations.map(evaluation => [evaluation.id, evaluation])).values()];
  const histories = new Map<string, EvaluationListItem[]>();
  for (const evaluation of uniqueEvaluations) {
    const list = histories.get(evaluation.studentId) ?? [];
    list.push(evaluation); histories.set(evaluation.studentId, list);
  }
  return buildEvaluationWorkspaceStudents(uniqueStudents, uniqueEvaluations, today).map(student => {
    const history = sortEvaluationList(histories.get(student.id) ?? []);
    const completed = history.filter(evaluation => evaluation.status === "COMPLETED" || evaluation.status === "REASSESSMENT_RECOMMENDED");
    const draft = history.find(evaluation => evaluation.status === "IN_PROGRESS");
    const lastCompletedDate = completed[0]?.date ?? "";
    const elapsed = lastCompletedDate ? (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${lastCompletedDate}T12:00:00Z`)) / 86400000 : -1;
    return { ...student, completedCount: completed.length, lastCompletedDate,
      hasDraft: Boolean(draft), inProgressId: draft?.source === "PHYSICAL" ? draft.id : "",
      suggested: days > 0 && Boolean(lastCompletedDate) && elapsed >= days };
  });
}

export function evaluationManagementMatches(student: EvaluationManagementStudent, status: EvaluationManagementFilter) {
  return status === "ALL" || (status === "COMPLETED" && student.completedCount > 0) || (status === "NONE" && student.completedCount === 0)
    || (status === "IN_PROGRESS" && student.hasDraft) || (status === "SUGGESTED" && student.suggested);
}

export function filterEvaluationManagement(students: EvaluationManagementStudent[], filters: {
  query: string; service: EvaluationServiceFilter; studentStatus: EvaluationStudentStatusFilter; scheduleId: string;
  status: EvaluationManagementFilter; from: string; to: string;
}) {
  const base = filterEvaluationStudents(students, { ...filters, status: "ALL", validity: "ALL" });
  return base.filter(student => evaluationManagementMatches(student, filters.status)
    && (!filters.from || Boolean(student.lastCompletedDate && student.lastCompletedDate >= filters.from))
    && (!filters.to || Boolean(student.lastCompletedDate && student.lastCompletedDate <= filters.to)));
}

export function evaluationManagementCounts(students: EvaluationManagementStudent[]) {
  return { COMPLETED: students.filter(student => student.completedCount > 0).length,
    NONE: students.filter(student => student.completedCount === 0).length,
    IN_PROGRESS: students.filter(student => student.hasDraft).length, SUGGESTED: students.filter(student => student.suggested).length };
}
