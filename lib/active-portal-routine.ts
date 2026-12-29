import { argentinaDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import type { Prisma } from "@prisma/client";

export function activePortalRoutineWhere(studentId: string, workspaceId: string, today = argentinaDateKey()) {
  return {
    workspaceId,
    OR: [{ startDate: null }, { startDate: { lte: dateKeyToDatabase(today) } }],
    scope: "WORKSPACE",
    kind: "ASSIGNED",
    status: "ACTIVA",
    archivedAt: null,
    days: {
      some: {
        active: true,
        archivedAt: null,
        OR: [{ exercises: { some: { active: true, archivedAt: null } } }, { blocks: { some: { active: true, archivedAt: null } } }],
      },
    },
    assignments: {
      some: {
        studentId,
        active: true,
        archivedAt: null,
      },
    },
  } satisfies Prisma.TrainingRoutineWhereInput;
}
