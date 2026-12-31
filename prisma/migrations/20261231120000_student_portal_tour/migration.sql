CREATE TABLE "student_portal_tours" (
  "studentId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "tourKey" TEXT NOT NULL,
  "state" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "student_portal_tours_pkey" PRIMARY KEY ("studentId", "workspaceId", "tourKey"),
  CONSTRAINT "student_portal_tours_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
