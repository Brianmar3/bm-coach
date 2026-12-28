-- Nullable preferences preserve the standard dashboard for all existing memberships.
ALTER TABLE "workspace_memberships"
  ADD COLUMN "dashboardLayout" JSONB,
  ADD COLUMN "dashboardLayoutVersion" INTEGER NOT NULL DEFAULT 0;
