CREATE TABLE "student_attendance_closures" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "weekStart" DATE NOT NULL,
  "mode" TEXT NOT NULL,
  "dismissed" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "correctionReason" TEXT,
  "correctedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "student_attendance_closures_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_attendance_closures_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_closures_mode_check" CHECK ("mode" IN ('FIXED', 'FLEXIBLE'))
);
CREATE UNIQUE INDEX "attendance_closure_workspace_student_week_key" ON "student_attendance_closures"("workspaceId", "studentId", "weekStart");
CREATE INDEX "attendance_closure_workspace_week_idx" ON "student_attendance_closures"("workspaceId", "weekStart");
