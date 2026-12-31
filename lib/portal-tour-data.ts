import "server-only";
import { prisma } from "@/lib/prisma";
import { hasActivePortalRoutine } from "@/lib/portal-service-access";
import { activeSportsPointStart } from "@/lib/sports-point-policy";
import { isCompetitiveGamificationEligible } from "@/lib/student-service";
import { loadCurrentWeeklyMission } from "@/lib/weekly-mission-data";
import { nutritionAIStatus } from "@/lib/nutrition-ai";
import type { StudentServiceType } from "@/types/gestion";
import type { TourCapabilities } from "@/lib/portal-tour";

export async function portalTourCapabilities(studentId: string, workspaceId: string, serviceType: StudentServiceType, active: boolean): Promise<TourCapabilities> {
  const [routine, weekly, nutrition] = await Promise.all([
    serviceType !== "CLASSES" ? hasActivePortalRoutine(studentId, workspaceId) : false,
    loadCurrentWeeklyMission(studentId, undefined, true),
    prisma.nutritionProfile.findUnique({ where: { studentId }, select: { consentAt: true, personalizationEnabled: true } }),
  ]);
  // Nutrition and evaluations are universal routes in the current client portal.
  // Assistant follows the existing provider + consent + personalization gate.
  return { classes: active && serviceType !== "PERSONALIZED", routine, weekly: Boolean(weekly && (!weekly.unavailable || weekly.personalizedGoal && !weekly.personalizedGoal.unavailable)), points: Boolean(activeSportsPointStart()) || isCompetitiveGamificationEligible(serviceType), nutrition: true, assistant: nutritionAIStatus().configured && Boolean(nutrition?.consentAt && nutrition.personalizationEnabled) };
}
