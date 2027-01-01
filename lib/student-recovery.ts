import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { prisma } from "@/lib/prisma";
import { assertStudentAccessEmailAvailable, lockStudentAccessEmail } from "@/lib/student-access-email";
import { sessionTokenHash } from "@/lib/portal-auth";
import { RECOVERY_LINK_MINUTES, sendRecoveryLink, type RecoveryMailConfig, type RecoveryPurpose } from "@/lib/student-recovery-mail";

export class InvalidRecoveryLink extends Error {}

export function recoveryNetwork(request: Request) {
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.trim() ?? "" : "";
  return isIP(ip) ? ip : "shared";
}

export async function allowRecoveryRequest(secret: string, scope: string, subject: string, limit: number, windowMs = 60 * 60_000, now = new Date()) {
  const key = createHmac("sha256", secret).update(`${scope}\0${subject}`).digest("hex");
  const expiresAt = new Date(now.getTime() + windowMs);
  const rows = await prisma.$queryRaw<{ attempts: number }[]>`
    INSERT INTO "student_recovery_limits" ("key", "attempts", "expiresAt")
    VALUES (${key}, 1, ${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE WHEN "student_recovery_limits"."expiresAt" <= ${now} THEN 1 ELSE "student_recovery_limits"."attempts" + 1 END,
      "expiresAt" = CASE WHEN "student_recovery_limits"."expiresAt" <= ${now} THEN ${expiresAt} ELSE "student_recovery_limits"."expiresAt" END
    WHERE "student_recovery_limits"."expiresAt" <= ${now} OR "student_recovery_limits"."attempts" < ${limit}
    RETURNING "attempts"`;
  return rows.length === 1;
}

export async function issueRecoveryLink(config: RecoveryMailConfig, purpose: RecoveryPurpose, email: string, credential: { studentId: string; passwordHash: string }) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = sessionTokenHash(token);
  const now = new Date();
  await prisma.studentRecoveryToken.deleteMany({ where: { studentId: credential.studentId, expiresAt: { lte: now } } });
  const data = {
    tokenHash, purpose, email, studentId: credential.studentId,
    credentialProof: sessionTokenHash(credential.passwordHash),
    expiresAt: new Date(now.getTime() + RECOVERY_LINK_MINUTES * 60_000),
  };
  if (purpose === "VERIFY") {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "studentId" FROM "student_portal_credentials" WHERE "studentId" = ${credential.studentId} FOR UPDATE`;
      const current = await tx.studentPortalCredential.findUnique({ where: { studentId: credential.studentId } });
      if (!current?.active || current.mustChangePassword || current.passwordHash !== credential.passwordHash) throw new InvalidRecoveryLink();
      await lockStudentAccessEmail(tx, email);
      await assertStudentAccessEmailAvailable(email, credential.studentId, tx);
      // Correcting/resending invalidates earlier verification links, never the verified address.
      await tx.studentRecoveryToken.deleteMany({ where: { studentId: credential.studentId, purpose: "VERIFY" } });
      await tx.studentPortalCredential.update({ where: { studentId: credential.studentId }, data: { pendingRecoveryEmail: email } });
      await tx.studentRecoveryToken.create({ data });
    });
  } else {
    await prisma.studentRecoveryToken.create({ data });
  }
  try {
    await sendRecoveryLink(config, email, purpose, token, tokenHash);
  } catch (error) {
    await prisma.studentRecoveryToken.deleteMany({ where: { tokenHash } });
    throw error;
  }
}

export async function consumeRecoveryLink(token: string, action: { purpose: "VERIFY"; studentId: string } | { purpose: "RESET"; newPasswordHash: string }) {
  const tokenHash = sessionTokenHash(token);
  return prisma.$transaction(async (tx) => {
    const owner = await tx.studentRecoveryToken.findUnique({ where: { tokenHash }, select: { studentId: true } });
    if (!owner || (action.purpose === "VERIFY" && owner.studentId !== action.studentId)) throw new InvalidRecoveryLink();
    // Acquire the credential lock first so concurrent confirmations/resets can't both succeed.
    await tx.$queryRaw`SELECT "studentId" FROM "student_portal_credentials" WHERE "studentId" = ${owner.studentId} FOR UPDATE`;
    const record = await tx.studentRecoveryToken.findUnique({ where: { tokenHash }, include: { credential: true } });
    if (!record || record.purpose !== action.purpose || record.expiresAt <= new Date()
      || !record.credential.active || record.credential.mustChangePassword
      || record.credentialProof !== sessionTokenHash(record.credential.passwordHash)) throw new InvalidRecoveryLink();

    if (action.purpose === "VERIFY") {
      if (record.credential.pendingRecoveryEmail && record.credential.pendingRecoveryEmail !== record.email) throw new InvalidRecoveryLink();
      await lockStudentAccessEmail(tx, record.email);
      await assertStudentAccessEmailAvailable(record.email, owner.studentId, tx);
      await tx.studentPortalCredential.update({ where: { studentId: owner.studentId }, data: { recoveryEmail: record.email, pendingRecoveryEmail: null } });
    } else {
      if (record.email !== record.credential.recoveryEmail) throw new InvalidRecoveryLink();
      await tx.studentPortalCredential.update({ where: { studentId: owner.studentId }, data: {
        passwordHash: action.newPasswordHash, mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null,
      } });
      await tx.studentPortalSession.deleteMany({ where: { studentId: owner.studentId } });
    }
    await tx.studentRecoveryToken.deleteMany({ where: { studentId: owner.studentId } });
  });
}
