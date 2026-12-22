ALTER TABLE "student_portal_credentials" ADD COLUMN "recoveryEmail" TEXT;
CREATE UNIQUE INDEX "student_portal_credentials_recoveryEmail_key" ON "student_portal_credentials"("recoveryEmail");
ALTER TABLE "student_portal_credentials" ADD CONSTRAINT "student_recovery_email_canonical"
  CHECK ("recoveryEmail" IS NULL OR ("recoveryEmail" = lower(btrim("recoveryEmail")) AND length("recoveryEmail") BETWEEN 3 AND 254));

CREATE TABLE "student_recovery_tokens" (
  "tokenHash" TEXT PRIMARY KEY,
  "studentId" TEXT NOT NULL REFERENCES "student_portal_credentials"("studentId") ON DELETE CASCADE,
  "purpose" TEXT NOT NULL CHECK ("purpose" IN ('VERIFY', 'RESET')),
  "email" TEXT NOT NULL,
  "credentialProof" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "student_recovery_tokens_studentId_idx" ON "student_recovery_tokens"("studentId");
CREATE INDEX "student_recovery_tokens_expiresAt_idx" ON "student_recovery_tokens"("expiresAt");

CREATE TABLE "student_recovery_limits" (
  "key" TEXT PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "student_recovery_limits_expiresAt_idx" ON "student_recovery_limits"("expiresAt");
