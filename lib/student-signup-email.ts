import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendSignupEmailCode, type RecoveryMailConfig } from "@/lib/student-recovery-mail";

export const SIGNUP_CODE_SECONDS = 600;
export const SIGNUP_RESEND_SECONDS = 60;
export class SignupEmailError extends Error {
  constructor(message = "Verificá tu correo antes de crear la cuenta.", readonly status = 400, readonly retryAfter = 0) { super(message); }
}
export const signupCookieName = (token: string) => `arezges_signup_${createHash("sha256").update(token).digest("hex").slice(0, 16)}`;
export const signupCookieOptions = () => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/api/student-invitations", maxAge: 1800 });
export const validSignupSecret = (secret: unknown): secret is string => typeof secret === "string" && /^[\w-]{43}$/.test(secret);
export const newSignupSecret = () => randomBytes(32).toString("base64url");
const challengeId = (secret: string) => createHash("sha256").update(secret).digest("hex");
const codeDigest = (config: RecoveryMailConfig, id: string, generation: string, code: string) => createHmac("sha256", config.apiKey).update(`student-signup:v1\0${id}\0${generation}\0${code}`).digest("hex");

export async function sendSignupCode(config: RecoveryMailConfig, invitationId: string, secret: string, email: string, now = new Date()) {
  const id = challengeId(secret), generation = randomBytes(16).toString("hex");
  let code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = new Date(now.getTime() + SIGNUP_CODE_SECONDS * 1000);
  await prisma.$transaction(async (tx) => {
    // Serializes even the first send, when there is no row to lock yet.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 1))`;
    const current = await tx.studentSignupEmailChallenge.findUnique({ where: { id } });
    if (current?.consumedAt) throw new SignupEmailError();
    const remaining = current ? Math.ceil((current.lastSentAt.getTime() + SIGNUP_RESEND_SECONDS * 1000 - now.getTime()) / 1000) : 0;
    if (remaining > 0) throw new SignupEmailError("Esperá antes de solicitar otro código.", 429, remaining);
    // A resend must not accidentally repeat the immediately preceding numeric code.
    while (current && current.codeHash === codeDigest(config, id, current.generation, code)) code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const data = { invitationId, email, codeHash: codeDigest(config, id, generation, code), generation, attempts: 0, lastSentAt: now, sentAt: null, expiresAt, verifiedAt: null, consumedAt: null };
    await tx.studentSignupEmailChallenge.upsert({ where: { id }, create: { id, ...data }, update: data });
  });
  // Never mark the code usable before the provider confirms acceptance.
  await sendSignupEmailCode(config, email, code, `signup-${generation}`);
  const accepted = await prisma.studentSignupEmailChallenge.updateMany({ where: { id, generation, consumedAt: null }, data: { sentAt: new Date() } });
  if (accepted.count !== 1) throw new SignupEmailError("La solicitud cambió. Usá el código más reciente.");
  return { sent: true, retryAfter: SIGNUP_RESEND_SECONDS, expiresAt: expiresAt.toISOString() };
}

export async function verifySignupCode(config: RecoveryMailConfig, invitationId: string, secret: string, email: string, code: string, now = new Date()) {
  const id = challengeId(secret);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "student_signup_email_challenges" WHERE "id" = ${id} FOR UPDATE`;
    const current = await tx.studentSignupEmailChallenge.findUnique({ where: { id } });
    if (!current || current.invitationId !== invitationId || current.email !== email || !current.sentAt || current.expiresAt <= now || current.verifiedAt || current.consumedAt || current.attempts >= 5) return { verified: false, remainingAttempts: 0 };
    const expected = codeDigest(config, id, current.generation, code);
    const matched = current.codeHash.length === expected.length && timingSafeEqual(Buffer.from(current.codeHash), Buffer.from(expected));
    await tx.studentSignupEmailChallenge.update({ where: { id }, data: { attempts: current.attempts + 1, ...(matched ? { verifiedAt: now } : {}) } });
    return { verified: matched, remainingAttempts: 4 - current.attempts, ...(matched ? { expiresAt: current.expiresAt.toISOString() } : {}) };
  });
}

/** Runs in the SAME transaction as account creation and invitation consumption. */
export async function consumeSignupEmail(tx: Prisma.TransactionClient, invitationId: string, secret: string | undefined, email: string, now = new Date()) {
  if (!validSignupSecret(secret)) throw new SignupEmailError();
  const id = challengeId(secret);
  await tx.$queryRaw`SELECT "id" FROM "student_signup_email_challenges" WHERE "id" = ${id} FOR UPDATE`;
  const current = await tx.studentSignupEmailChallenge.findUnique({ where: { id } });
  if (!current || current.invitationId !== invitationId || current.email !== email || !current.sentAt || !current.verifiedAt || current.expiresAt <= now || current.consumedAt) throw new SignupEmailError();
  await tx.studentSignupEmailChallenge.update({ where: { id }, data: { consumedAt: now } });
}
