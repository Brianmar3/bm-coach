import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { StudentServiceType } from "@/types/gestion";

export const STUDENT_INVITATION_DAYS = 7;
export type StudentInvitationDisplayStatus = "PENDING" | "USED" | "EXPIRED" | "REVOKED";

export function studentInvitationToken() { return randomBytes(32).toString("base64url"); }
export function studentInvitationTokenHash(token: string) { return createHash("sha256").update(token).digest("hex"); }
function invitationKey() {
  const secret = process.env.BM_COACH_ADMIN_TOKEN;
  if (!secret || secret.length < 32) throw new Error("La clave de invitaciones no está configurada.");
  return createHash("sha256").update(`student-invitations:v1:${secret}`).digest();
}
export function encryptStudentInvitationToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", invitationKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}
export function decryptStudentInvitationToken(value: string) {
  const [iv, tag, ciphertext] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", invitationKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
export function validStudentInvitationToken(token: unknown): token is string { return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token); }
export function invitationServiceType(stored: StudentServiceType | null): StudentServiceType { return stored ?? "PERSONALIZED"; }
export function studentInvitationDisplayStatus(invitation: { status: string; expiresAt: Date; usedAt?: Date | null }, now = new Date()): StudentInvitationDisplayStatus {
  if (invitation.status === "USED" || invitation.usedAt) return "USED";
  if (invitation.status === "REVOKED") return "REVOKED";
  return invitation.expiresAt <= now ? "EXPIRED" : "PENDING";
}

export { parseStudentInvitationRegistration } from "./student-signup-form.ts";
export type { StudentInvitationRegistration } from "./student-signup-form.ts";
