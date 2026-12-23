import "server-only";
import { prisma } from "@/lib/prisma";

/** Atomic per-account claim, including simultaneous devices with existing sessions. */
export async function claimRecoveryNotice(studentId: string) {
  const result = await prisma.studentPortalCredential.updateMany({
    where: { studentId, active: true, mustChangePassword: false, recoveryEmail: null, recoveryNoticePresentedAt: null },
    data: { recoveryNoticePresentedAt: new Date() },
  });
  return result.count === 1;
}
