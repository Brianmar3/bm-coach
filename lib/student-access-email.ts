import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SIGNUP_EMAIL_CONFLICT = "No se puede continuar con esos datos. Revisalos o usá tu acceso existente.";
export class StudentAccessEmailConflict extends Error { constructor() { super(SIGNUP_EMAIL_CONFLICT); } }
type Client = Prisma.TransactionClient | typeof prisma;

/** A pending/contact address is not proof of identity and does not reserve a mailbox. */
export async function assertStudentAccessEmailAvailable(email: string, excludeId?: string, client: Client = prisma) {
  if (!email) return;
  const existing = await client.studentPortalCredential.findFirst({
    where: { ...(excludeId ? { studentId: { not: excludeId } } : {}), OR: [
      { recoveryEmail: { equals: email, mode: "insensitive" } },
      { username: { equals: email, mode: "insensitive" } },
    ] }, select: { studentId: true },
  });
  if (existing) throw new StudentAccessEmailConflict();
}

/** Shared by registration and verification; the unique verified-email index is the final guard. */
export async function lockStudentAccessEmail(client: Prisma.TransactionClient, email: string) {
  if (email) await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 47813))`;
}
