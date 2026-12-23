-- Additive only. Existing accounts remain accessible; no contact-email backfill.
ALTER TABLE "student_portal_credentials"
  ADD COLUMN "pendingRecoveryEmail" TEXT,
  ADD COLUMN "recoveryNoticePresentedAt" TIMESTAMP(3);
ALTER TABLE "student_portal_credentials" ADD CONSTRAINT "student_pending_recovery_email_canonical"
  CHECK ("pendingRecoveryEmail" IS NULL OR ("pendingRecoveryEmail" = lower(btrim("pendingRecoveryEmail")) AND length("pendingRecoveryEmail") BETWEEN 3 AND 254));
