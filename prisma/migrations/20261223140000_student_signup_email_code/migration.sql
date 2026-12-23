CREATE TABLE "student_signup_email_challenges" (
  "id" TEXT PRIMARY KEY,
  "invitationId" TEXT NOT NULL REFERENCES "student_invitations"("id") ON DELETE CASCADE,
  "email" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "generation" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0 CHECK ("attempts" BETWEEN 0 AND 5),
  "lastSentAt" TIMESTAMP(3) NOT NULL,
  "sentAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3)
);
CREATE INDEX "student_signup_email_challenges_expiresAt_idx" ON "student_signup_email_challenges"("expiresAt");
