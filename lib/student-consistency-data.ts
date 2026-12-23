import "server-only";
import { consistencyWorkspaceAllowed } from "@/lib/student-consistency-policy";
import { prisma } from "@/lib/prisma";
import { loadWeeklyAttendance } from "@/lib/weekly-attendance-data";
import { addDateDays, argentinaDateKey, weekRange } from "@/lib/weekly-attendance";
import { databaseDateKey } from "@/lib/payment-dates";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { constancyWeek, constancyState, type ConstancyStudent } from "@/lib/student-consistency";
import type { Student } from "@/types/gestion";
export async function loadConstancy(workspaceId: string, today = argentinaDateKey()) {
  const current = weekRange(today)!;
  if (!consistencyWorkspaceAllowed(workspaceId)) return {enabled:false, week:current.start, students:[] as ConstancyStudent[]};
  const settings = await prisma.coachSettingsRecord.findFirst({where:{workspaceId},orderBy:{updatedAt:"desc"}});
  const enabled = (settings?.data as {consistencyEnabled?:boolean}|null)?.consistencyEnabled === true;
  if (!enabled) return {enabled, week:current.start, students:[] as ConstancyStudent[]};
  const students = await prisma.studentRecord.findMany({where:{workspaceId,AND:[coachedStudentsWhere]},select:{id:true,data:true,createdAt:true,membershipHistory:{orderBy:{startDate:"desc"}},statusEvents:{select:{eventDate:true,type:true}}}});
  const suspensions = await prisma.classDaySuspension.findMany({where:{workspaceId,date:{gte:new Date(addDateDays(current.start,-28)+"T00:00:00Z"),lt:new Date(current.start+"T00:00:00Z")}}});
  const weeks = await Promise.all([7,14,21,28].map(days=>loadWeeklyAttendance(addDateDays(current.start,-days),workspaceId)));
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
      return constancyWeek(start,week.students.find(s=>s.id===student.id),Boolean(eligible));
    });
    return [{id:student.id,name:`${data.firstName??""} ${data.lastName??""}`.trim(),state:constancyState(history),weeks:history}];
  });
  return {enabled,week:current.start,students:rows};
}
