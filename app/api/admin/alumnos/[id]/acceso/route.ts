import { Prisma } from "@prisma/client";
import { assertStudentAccessPhoneAvailable, lockStudentAccessPhone, StudentAccessPhoneConflict, studentAccessPhoneResponse } from "@/lib/student-access-phone";
import { assertStudentInWorkspace, requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { prisma } from "@/lib/prisma";
import { hashPassword, normalizeUsername, temporaryPassword, validRequestOrigin } from "@/lib/portal-auth";
import { recoveryEmail } from "@/lib/recovery-email";
import type { Student } from "@/types/gestion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function accessResponse(credential: { username: string; active: boolean; mustChangePassword: boolean; createdAt: Date; updatedAt: Date }) {
  return { exists: true, username: credential.username, active: credential.active, mustChangePassword: credential.mustChangePassword, createdAt: credential.createdAt.toISOString(), updatedAt: credential.updatedAt.toISOString() };
}

async function uniqueUsername(student: Student, studentId: string) {
  const source = student.email?.trim() || student.phone?.replace(/\D/g, "") || `cliente-${studentId.slice(0, 8)}`;
  const base = normalizeUsername(source).slice(0, 80);
  let candidate = base;
  for (let attempt = 0; attempt < 20; attempt++) {
    const existing = await prisma.studentPortalCredential.findUnique({ where: { username: candidate }, select: { studentId: true } });
    if (!existing) return candidate;
    candidate = `${base}-${Math.floor(1000 + Math.random() * 9000)}`;
  }
  throw new Error("No se pudo generar un usuario único.");
}

export async function GET(_request: Request, context: RouteContext<"/api/admin/alumnos/[id]/acceso">) {
  const { id } = await context.params;
  await assertStudentInWorkspace(id, (await requireTrainerWorkspace()).workspaceId);
  const credential = await prisma.studentPortalCredential.findUnique({ where: { studentId: id } });
  return Response.json(credential ? accessResponse(credential) : { exists: false, active: false });
}

export async function POST(request: Request, context: RouteContext<"/api/admin/alumnos/[id]/acceso">) {
  if (!validRequestOrigin(request)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  try {
    const { id } = await context.params;
  await assertStudentInWorkspace(id, (await requireTrainerWorkspace()).workspaceId);
    const existing = await prisma.studentPortalCredential.findUnique({ where: { studentId: id } });
    if (existing) return Response.json({ error: "El cliente ya tiene acceso. Usá Restablecer contraseña." }, { status: 409 });
    const record = await prisma.studentRecord.findUnique({ where: { id } });
    if (!record) return Response.json({ error: "Cliente no encontrado." }, { status: 404 });
    const student = record.data as unknown as Student;
    const studentType = student.studentType ?? "Adulto";
    const phone = student.phone?.trim() ?? "";
    const hasPhone = Boolean(phone.replace(/\D/g, ""));
    if (studentType === "Kids" && !hasPhone) return Response.json({ error: "Los clientes Kids sin teléfono no tienen acceso al portal." }, { status: 400 });
    const body = await request.json().catch(() => null);
    const email = recoveryEmail(body?.email);
    if (!email) return Response.json({ error: "Ingresá un correo válido para crear el acceso. El cliente deberá verificarlo desde su cuenta." }, { status: 400 });
    const username = await uniqueUsername(student, id);
    const password = temporaryPassword();
    const passwordHash = await hashPassword(password);
    const credential = await prisma.$transaction(async tx => {
      await lockStudentAccessPhone(tx, phone);
      const current = await tx.studentRecord.findUnique({ where: { id } });
      if (!current || current.workspaceId !== record.workspaceId || (current.data as unknown as Student).phone !== student.phone) throw new StudentAccessPhoneConflict();
      await assertStudentAccessPhoneAvailable(phone, record.workspaceId, id, tx);
      return tx.studentPortalCredential.create({ data: { studentId: id, username, pendingRecoveryEmail: email, passwordHash, active: true, mustChangePassword: true } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });
    return Response.json({ ...accessResponse(credential), temporaryPassword: password }, { status: 201 });
  } catch (error) {
    if (error instanceof StudentAccessPhoneConflict) return studentAccessPhoneResponse();
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return studentAccessPhoneResponse();
    console.error("Error al crear acceso del alumno", error);
    return Response.json({ error: "No se pudo crear el acceso del cliente." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext<"/api/admin/alumnos/[id]/acceso">) {
  try {
    const { id } = await context.params;
  await assertStudentInWorkspace(id, (await requireTrainerWorkspace()).workspaceId);
    const body = (await request.json()) as { action?: "reset" | "activate" | "deactivate" };
    const existing = await prisma.studentPortalCredential.findUnique({ where: { studentId: id } });
    if (!existing) return Response.json({ error: "El cliente todavía no tiene acceso." }, { status: 404 });
    if (body.action === "reset") {
      const password = temporaryPassword();
      const passwordHash = await hashPassword(password);
      const credential = await prisma.$transaction(async (transaction) => {
        await transaction.studentPortalSession.deleteMany({ where: { studentId: id } });
        return transaction.studentPortalCredential.update({ where: { studentId: id }, data: { passwordHash, active: true, mustChangePassword: true, failedLoginAttempts: 0, lockedUntil: null } });
      });
      return Response.json({ ...accessResponse(credential), temporaryPassword: password });
    }
    if (body.action === "deactivate") {
      const credential = await prisma.$transaction(async (transaction) => {
        await transaction.studentPortalSession.deleteMany({ where: { studentId: id } });
        return transaction.studentPortalCredential.update({ where: { studentId: id }, data: { active: false, failedLoginAttempts: 0, lockedUntil: null } });
      });
      return Response.json(accessResponse(credential));
    }
    if (body.action === "activate") {
      const credential = await prisma.studentPortalCredential.update({ where: { studentId: id }, data: { active: true, failedLoginAttempts: 0, lockedUntil: null } });
      return Response.json(accessResponse(credential));
    }
    return Response.json({ error: "Acción no válida." }, { status: 400 });
  } catch (error) {
    console.error("Error al actualizar acceso del alumno", error);
    return Response.json({ error: "No se pudo actualizar el acceso del cliente." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext<"/api/admin/alumnos/[id]/acceso">) {
  const { id } = await context.params;
  await assertStudentInWorkspace(id, (await requireTrainerWorkspace()).workspaceId);
  await prisma.studentPortalCredential.deleteMany({ where: { studentId: id } });
  return new Response(null, { status: 204 });
}
