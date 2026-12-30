import { consistencyAllowedWorkspaceIds, consistencySendingAllowed } from "@/lib/student-consistency-policy";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { loadConstancy } from "@/lib/student-consistency-data";
import { publishConstancy } from "@/lib/student-consistency-delivery";
import { sendStudentPush } from "@/lib/push-notifications";
import { dispatchTrainerPush } from "@/lib/trainer-notifications";
import { closeAutomaticAbsenceWeek } from "@/lib/automatic-absence-data";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const duplicate=(error:unknown)=>error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002";
export async function GET(request:Request){
  if(!process.env.CRON_SECRET||request.headers.get("authorization")!==`Bearer ${process.env.CRON_SECRET}`)return Response.json({error:"No autorizado."},{status:401});
  // Attendance closure is independent of push delivery and uses the existing weekly task.
  if (process.env.AUTOMATIC_ABSENCES_ENABLED === "true") {
    const workspaces = [...new Set((process.env.AUTOMATIC_ABSENCES_WORKSPACE_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean))];
    for (const workspaceId of workspaces) await closeAutomaticAbsenceWeek(workspaceId);
  }
  if(process.env.CONSISTENCY_NOTIFICATIONS_ENABLED!=="true")return Response.json({enabled:false});
  const allowedIds=consistencyAllowedWorkspaceIds();
  if(!allowedIds.length)return Response.json({enabled:false,created:0});
  const settings=await prisma.coachSettingsRecord.findMany({where:{workspaceId:{in:allowedIds},data:{path:["consistencyEnabled"],equals:true}},select:{workspaceId:true},distinct:["workspaceId"]});
  let created=0;
  for(const {workspaceId} of settings){
    if(!consistencySendingAllowed(workspaceId))continue;
    const report=await loadConstancy(workspaceId);
    const enabled=async()=>{if(!consistencySendingAllowed(workspaceId))return false;const current=await prisma.coachSettingsRecord.findFirst({where:{workspaceId},orderBy:{updatedAt:"desc"}});return (current?.data as {consistencyEnabled?:boolean}|null)?.consistencyEnabled===true;};
    const result=await publishConstancy(workspaceId,report,{
      student:async(student,eventKey,message)=>{
        if(!await enabled())return false;
        const active=await prisma.studentRecord.findFirst({where:{id:student.id,workspaceId,data:{path:["status"],equals:"activo"}},select:{id:true}});
        if(!active)return false;
        try{await prisma.studentNotification.create({data:{studentId:student.id,type:"CONSISTENCY",eventKey,title:"Seguimiento de constancia",message,url:"/portal/clases"}});}catch(error){if(duplicate(error))return false;throw error;}
        await sendStudentPush(student.id,{title:"Seguimos con vos",body:message,url:"/portal/clases",tag:eventKey,type:"CONSISTENCY",eventKey},enabled);
        return true;
      },
      trainer:async(eventKey,count)=>{
        if(!await enabled())return false;
        const title="Resumen semanal de constancia",message=`${count} clientes requieren seguimiento. Revisá su evolución y acompañalos.`,url="/dashboard#constancia";
        let notification;
        try{notification=await prisma.trainerNotification.create({data:{workspaceId,type:"CONSISTENCY",eventKey,title,message,url}});}catch(error){if(duplicate(error))return false;throw error;}
        await dispatchTrainerPush(notification.id,{title,body:message,url,tag:eventKey},workspaceId);
        return true;
      }
    });created+=result.students+Number(result.trainer);
  }
  return Response.json({created});
}
