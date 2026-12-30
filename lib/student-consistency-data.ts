import "server-only";
import { consistencyWorkspaceAllowed } from "@/lib/student-consistency-policy";
import { prisma } from "@/lib/prisma";
import { loadWeeklyAttendance } from "@/lib/weekly-attendance-data";
import { addDateDays, argentinaDateKey, weekRange } from "@/lib/weekly-attendance";
import { databaseDateKey } from "@/lib/payment-dates";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { constancyWeek, constancyState, type ConstancyStudent } from "@/lib/student-consistency";
import type { Student } from "@/types/gestion";
import { personalizedWeeklyGoal } from "@/lib/personalized-weekly-goal";
import { combinedConstancy } from "@/lib/student-consistency";
import { loadAutomaticAbsences } from "@/lib/automatic-absence-data";
export async function loadConstancy(workspaceId: string, today = argentinaDateKey()) {
  const current = weekRange(today)!;
  if (!consistencyWorkspaceAllowed(workspaceId)) return {enabled:false, week:current.start, students:[] as ConstancyStudent[]};
  const settings = await prisma.coachSettingsRecord.findFirst({where:{workspaceId},orderBy:{updatedAt:"desc"}});
  const enabled = (settings?.data as {consistencyEnabled?:boolean}|null)?.consistencyEnabled === true;
  if (!enabled) return {enabled, week:current.start, students:[] as ConstancyStudent[]};
  const students = await prisma.studentRecord.findMany({where:{workspaceId,AND:[coachedStudentsWhere]},select:{id:true,serviceType:true,data:true,createdAt:true,membershipHistory:{orderBy:{startDate:"desc"}},statusEvents:{select:{eventDate:true,type:true}}}});
  const suspensions = await prisma.classDaySuspension.findMany({where:{workspaceId,date:{gte:new Date(addDateDays(current.start,-28)+"T00:00:00Z"),lt:new Date(current.start+"T00:00:00Z")}}});
  const weeks = await Promise.all([7,14,21,28].map(days=>loadWeeklyAttendance(addDateDays(current.start,-days),workspaceId)));
  const closures = await loadAutomaticAbsences(workspaceId, null, addDateDays(current.start, -28), current.start, today);
  const [routineAssignments, sessions] = await Promise.all([
    prisma.trainingRoutineAssignment.findMany({ where: { active: true, archivedAt: null, student: { workspaceId }, routine: { workspaceId, kind: "ASSIGNED", status: "ACTIVA", archivedAt: null } },
      select: { studentId: true, assignedAt: true, routine: { select: { id: true, updatedAt: true, days: { where: { active: true, archivedAt: null, OR: [{ exercises: { some: { active: true, archivedAt: null } } }, { blocks: { some: { active: true, archivedAt: null } } }] }, select: { id: true, dayNumber: true } } } } }, orderBy: { routine: { updatedAt: "desc" } } }),
    prisma.workoutSession.findMany({ where: { student: { workspaceId }, status: "COMPLETED", date: { gte: new Date(addDateDays(current.start,-28)+"T00:00:00Z"), lt: new Date(current.start+"T00:00:00Z") } },
      select: { id: true, studentId: true, routineId: true, dayId: true, routineDayNumberSnapshot: true, date: true, status: true } }),
  ]);
  const rows: ConstancyStudent[] = students.flatMap(student=>{
    const data=student.data as unknown as Student;
    if (data.status !== "activo" || data.lifecycleStatus === "inactivo" || data.lifecycleStatus === "suspendido") return [];
    const history=weeks.map(week=>{
      const start=week.metadata.start,end=week.metadata.end;
      const overlapping=student.membershipHistory.filter(m=>databaseDateKey(m.startDate)<=end&&(!m.endDate||databaseDateKey(m.endDate)>=start));
      const member=overlapping[0];
      const joined=data.joinedAt || argentinaDateKey(student.createdAt);
      const closed=suspensions.some(day=>databaseDateKey(day.date)>=start&&databaseDateKey(day.date)<=end);
      const statusChanged=student.statusEvents.some(event=>databaseDateKey(event.eventDate)>=start&&databaseDateKey(event.eventDate)<=end);
      const eligible=!closed&&!statusChanged&&joined<=start&&overlapping.length===1&&member?.status==="ACTIVE"&&member.serviceType!=="PERSONALIZED"&&databaseDateKey(member.startDate)<=start&&(!member.endDate||databaseDateKey(member.endDate)>=end);
      const closure = closures.find(item => item.studentId === student.id && item.weekStart === start);
      if (closure) return { start, target: closure.expected, present: closure.present,
        reason: !eligible ? "Sin plan histórico estable para una semana completa" : closure.reason ?? (closure.dismissed.length ? "Semana con corrección manual" : null) };
      return constancyWeek(start,week.students.find(s=>s.id===student.id),Boolean(eligible));
    });
    const routineWeeks = weeks.map(week => {
      const start=week.metadata.start, end=week.metadata.end;
      const assignment=routineAssignments.find(item=>item.studentId===student.id);
      const joined=data.joinedAt || argentinaDateKey(student.createdAt);
      const stable=assignment && databaseDateKey(assignment.assignedAt)<=start && databaseDateKey(assignment.routine.updatedAt)<=start;
      const statusChanged=student.statusEvents.some(event=>databaseDateKey(event.eventDate)>=start&&databaseDateKey(event.eventDate)<=end);
      const overlapping=student.membershipHistory.filter(m=>databaseDateKey(m.startDate)<=end&&(!m.endDate||databaseDateKey(m.endDate)>=start));
      const member=overlapping[0];
      const eligible=stable && joined<=start && !statusChanged && overlapping.length===1 && member?.status==="ACTIVE" && member.serviceType!=="CLASSES" && databaseDateKey(member.startDate)<=start && (!member.endDate||databaseDateKey(member.endDate)>=end);
      const goal=personalizedWeeklyGoal(end, stable ? assignment.routine : null, sessions.filter(item=>item.studentId===student.id).map(item=>({...item,date:databaseDateKey(item.date)})));
      return {start,target:goal.target,present:goal.progress,reason:eligible && goal.target>0 ? null : "Sin planificación histórica estable para una semana completa"};
    });
    const resolved = student.serviceType === "PERSONALIZED" ? {state:constancyState(routineWeeks),weeks:routineWeeks,modality:"PERSONALIZED" as const,routineWeeks}
      : student.serviceType === "MIXED" ? combinedConstancy(history,routineWeeks)
      : {state:constancyState(history),weeks:history,modality:"CLASSES" as const,classWeeks:history};
    return [{id:student.id,name:`${data.firstName??""} ${data.lastName??""}`.trim(),...resolved}];
  });
  return {enabled,week:current.start,students:rows};
}
