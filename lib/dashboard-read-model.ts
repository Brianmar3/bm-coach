import type { EvaluationStatus } from "@prisma/client";
import type { DashboardPriority } from "@/types/dashboard";
import type { PaymentAccountStatus } from "@/types/gestion";
import type { StudentServiceType } from "@/types/gestion";

export type DashboardBirthdayCandidate = {
  studentId: string;
  studentName: string;
  birthDate: string;
  status: string;
  workspaceId: string;
  accountType?: string | null;
};

export type DashboardBirthday = {
  studentId: string;
  studentName: string;
};

export function dashboardBirthdays(candidates: DashboardBirthdayCandidate[], today: string, workspaceId: string): DashboardBirthday[] {
  const todayMonthDay = /^\d{4}-(\d{2}-\d{2})$/.exec(today)?.[1];
  if (!todayMonthDay) return [];
  return candidates
    .filter((candidate) => candidate.workspaceId === workspaceId)
    .filter((candidate) => candidate.accountType !== "SELF_SERVICE")
    .filter((candidate) => candidate.status !== "inactivo")
    .filter((candidate) => /^\d{4}-(\d{2}-\d{2})$/.test(candidate.birthDate) && candidate.birthDate.slice(5) === todayMonthDay)
    .map(({ studentId, studentName }) => ({ studentId, studentName }));
}

export type EvaluationPriorityRecord = {
  studentId: string;
  status: EvaluationStatus;
  reassessmentDate: Date | null;
};

export function latestEvaluationPriorityCounts(
  evaluations: EvaluationPriorityRecord[],
  activeStudentIds: Set<string>,
  today: string,
) {
  const seen = new Set<string>();
  let inProgress = 0;
  let reassessments = 0;

  for (const evaluation of evaluations) {
    if (seen.has(evaluation.studentId) || !activeStudentIds.has(evaluation.studentId)) continue;
    seen.add(evaluation.studentId);
    if (evaluation.status === "IN_PROGRESS") {
      inProgress += 1;
      continue;
    }
    const reassessmentKey = evaluation.reassessmentDate?.toISOString().slice(0, 10) ?? "";
    if (evaluation.status === "REASSESSMENT_RECOMMENDED" || (reassessmentKey && reassessmentKey <= today)) {
      reassessments += 1;
    }
  }

  return { inProgress, reassessments };
}

export function buildDashboardPriorities(input: {
  overdue: number;
  dueSoon: number;
  unconfigured: number;
  reassessments: number;
  evaluationsInProgress: number;
}): DashboardPriority[] {
  const priorities: DashboardPriority[] = [
    { id: "overdue", label: "Cuotas vencidas", count: input.overdue, href: "/pagos?estado=VENCIDA", tone: "danger" },
    { id: "due-soon", label: "Vencen en 3 días", count: input.dueSoon, href: "/pagos?estado=VENCE_PRONTO", tone: "warning" },
    { id: "unconfigured", label: "Clientes sin configurar", count: input.unconfigured, href: "/alumnos", tone: "gold" },
    { id: "reassessments", label: "Reevaluaciones pendientes", count: input.reassessments, href: "/evaluaciones", tone: "info" },
    { id: "evaluations-in-progress", label: "Evaluaciones en curso", count: input.evaluationsInProgress, href: "/evaluaciones", tone: "neutral" },
  ];
  return priorities.filter((priority) => priority.count > 0);
}

export function compactRanking(
  totals: Array<{ studentId: string; points: number }>,
  names: Map<string, string>,
  activeStudentIds: Set<string>,
  limit = 3,
) {
  return totals
    .filter((entry) => activeStudentIds.has(entry.studentId) && entry.points > 0)
    .map((entry) => ({ ...entry, studentName: names.get(entry.studentId) ?? "Cliente sin nombre" }))
    .sort((left, right) => right.points - left.points || left.studentName.localeCompare(right.studentName, "es"))
    .slice(0, limit);
}

export function countPaymentStatuses(statuses: PaymentAccountStatus[]) {
  return {
    overdue: statuses.filter((status) => status === "VENCIDA").length,
    dueSoon: statuses.filter((status) => status === "VENCE_PRONTO").length,
    unconfigured: statuses.filter((status) => status === "SIN_CONFIGURAR").length,
  };
}

export type DashboardPaymentAttentionCandidate = {
  studentId: string;
  status: PaymentAccountStatus;
  dueDate: string;
};

export function dashboardPaymentAttention(
  candidates: DashboardPaymentAttentionCandidate[],
  today: string,
  dueSoonThrough: string,
) {
  const statusByStudent = new Map<string, "overdue" | "dueSoon">();
  for (const candidate of candidates) {
    if (candidate.status === "VENCIDA") {
      statusByStudent.set(candidate.studentId, "overdue");
      continue;
    }
    if (
      candidate.status === "VENCE_PRONTO"
      && candidate.dueDate >= today
      && candidate.dueDate <= dueSoonThrough
      && !statusByStudent.has(candidate.studentId)
    ) statusByStudent.set(candidate.studentId, "dueSoon");
  }
  const overdueStudentIds = [...statusByStudent].filter(([, status]) => status === "overdue").map(([studentId]) => studentId);
  const dueSoonStudentIds = [...statusByStudent].filter(([, status]) => status === "dueSoon").map(([studentId]) => studentId);
  return {
    overdueStudentIds,
    dueSoonStudentIds,
    overdueCount: overdueStudentIds.length,
    dueSoonCount: dueSoonStudentIds.length,
    attentionCount: overdueStudentIds.length + dueSoonStudentIds.length,
  };
}

export type DashboardActivityCandidate = {
  studentId: string;
  status: string;
  serviceType: StudentServiceType;
  hasEstablishedRoutine: boolean;
  hasEstablishedClasses: boolean;
  hasRecentWorkout: boolean;
  hasRecentAttendance: boolean;
};

export function lowActivityStudentIds(candidates: DashboardActivityCandidate[]) {
  return [...new Set(candidates.filter((student) => {
    if (student.status !== "activo") return false;
    if (student.serviceType === "PERSONALIZED") return false;
    return student.hasEstablishedClasses && !student.hasRecentAttendance;
  }).map((student) => student.studentId))];
}

export type DashboardTodayClass = {
  id: string;
  startTime: string;
  enrolled: number;
  attendance: number;
};

export function dashboardTodayAttendance(classes: DashboardTodayClass[], currentTime: string) {
  const uniqueClasses = new Map(classes.map((item) => [item.id, item]));
  let present = 0;
  let expected = 0;

  for (const item of uniqueClasses.values()) {
    expected += Math.max(0, item.enrolled);
    if (item.startTime <= currentTime) present += Math.max(0, item.attendance);
  }

  return {
    present,
    expected,
    percentage: expected > 0 ? Math.round((present / expected) * 100) : 0,
  };
}
