import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SIGNUP_PHONE_CONFLICT, signupPhoneIdentity } from "./student-signup-phone.ts";

export class StudentAccessPhoneConflict extends Error { constructor() { super(SIGNUP_PHONE_CONFLICT); } }

export async function lockStudentAccessPhone(client: Prisma.TransactionClient, phone: string) {
  const key = signupPhoneIdentity(phone);
  if (key) await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 47812))`;
}

/** Existing access is global; a record without access is scoped to its own coach. */
export async function assertStudentAccessPhoneAvailable(phone: string, workspaceId: string | null, excludeId?: string, client: Prisma.TransactionClient | typeof prisma = prisma) {
  const key = signupPhoneIdentity(phone);
  if (!key) return;
  const rows = await client.$queryRaw<{ normalized: string | null; phone: string | null }[]>`
    SELECT s."phoneNormalized" AS normalized, s."data"->>'phone' AS phone
    FROM "students" s
    WHERE s."id" IS DISTINCT FROM ${excludeId ?? null}
      AND (s."workspaceId" = ${workspaceId} OR EXISTS (
        SELECT 1 FROM "student_portal_credentials" c WHERE c."studentId" = s."id"
      ))`;
  if (rows.some(row => signupPhoneIdentity(row.normalized ?? "") === key || signupPhoneIdentity(row.phone ?? "") === key)) throw new StudentAccessPhoneConflict();
}

export function studentAccessPhoneResponse() {
  return Response.json({ error: SIGNUP_PHONE_CONFLICT, code: "ACCOUNT_ACCESS_REQUIRED" }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
}
