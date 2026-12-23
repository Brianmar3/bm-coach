import { constancyEventKey, constancyMessage, type ConstancyStudent } from "./student-consistency.ts";
export type ConstancyReport = {enabled:boolean;week:string;students:ConstancyStudent[]};
export type ConstancyDelivery = {
  student: (student:ConstancyStudent,key:string,message:string)=>Promise<boolean>;
  trainer: (key:string,count:number)=>Promise<boolean>;
};
/** Persist unique notification keys before any delivery. Failed/uncertain pushes are not retried automatically. */
export async function publishConstancy(workspaceId:string,report:ConstancyReport,delivery:ConstancyDelivery) {
  if(!report.enabled) return {students:0,trainer:false};
  const flagged=report.students.filter(s=>s.state==="FOLLOW_UP"||s.state==="RISK");
  let students=0;
  for(const student of flagged) if(await delivery.student(student,constancyEventKey(workspaceId,student.id,report.week),constancyMessage(student.weeks[0]))) students++;
  const trainer=flagged.length>0&&await delivery.trainer(constancyEventKey(workspaceId,"trainer",report.week),flagged.length);
  return {students,trainer};
}
