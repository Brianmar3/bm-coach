import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { loadConstancy } from "@/lib/student-consistency-data";
export const dynamic="force-dynamic";
export async function GET(){
  let workspaceId:string;
  try {workspaceId=(await requireTrainerWorkspace()).workspaceId;} catch {return Response.json({error:"No autorizado."},{status:401});}
  try {return Response.json(await loadConstancy(workspaceId),{headers:{"Cache-Control":"private, no-store"}});} catch {return Response.json({error:"No se pudo cargar la constancia."},{status:500});}
}
