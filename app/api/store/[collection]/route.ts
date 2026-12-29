import { consistencyWorkspaceAllowed } from "@/lib/student-consistency-policy";
import { validRequestOrigin } from "@/lib/portal-auth";
import { saveWorkspaceLogoDraft, type WorkspaceLogoChange } from "@/lib/workspace-personalization-logo";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { publicStudent } from "@/lib/student-media";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { isSelfService } from "@/lib/self-service";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { argentinaDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import { recordPlanFrequencyChange } from "@/lib/student-history";
import { Prisma } from "@prisma/client";
import { assignedPlan, canonicalPlanName, isPersistentPlanId, plansWithIds, removedAssignedPlan, synchronizedStudentPlan, validateCoachPlans, validatePaymentMethods } from "@/lib/coach-plans";
import type { CoachSettings, Student } from "@/types/gestion";
import { normalizeTransferDetails, validateTransferDetails } from "@/lib/transfer-payment";
import { allowedLogoModes, normalizeAccentColor, normalizeCustomLogoUrl, normalizeLogoMode, normalizeWorkspaceName, subtitleSettingsForSave, resolveWorkspaceBranding } from "@/lib/workspace-branding";
import { loadWorkspaceBrandingPlan } from "@/lib/workspace-branding-server";
import { assertTrainerCanReplaceStudents, TrainerStudentLimitError } from "@/lib/trainer-plan-limits-server";

const collections = {
  "bm-coach-students": prisma.studentRecord,
  "bm-coach-payments": prisma.paymentRecord,
  "bm-coach-events": prisma.eventRecord,
  "bm-coach-settings": prisma.coachSettingsRecord,
};

type StoredRecord = { id: string; data: Prisma.JsonValue };
type StoreRepository = { findMany: (args: { orderBy: { updatedAt: "desc" } }) => Promise<StoredRecord[]> };

function getCollection(name: string): StoreRepository | undefined {
  return collections[name as keyof typeof collections] as unknown as StoreRepository | undefined;
}

export async function GET(_request: Request, context: RouteContext<"/api/store/[collection]">) {
  const { collection } = await context.params;
  const repository = getCollection(collection);
  if (!repository) return Response.json({ error: "Colección no disponible." }, { status: 404 });
  const { workspaceId } = await requireTrainerWorkspace();
  const records = collection === "bm-coach-students"
    ? await prisma.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere] }, orderBy: { updatedAt: "desc" } })
    : collection === "bm-coach-settings"
      ? await prisma.coachSettingsRecord.findMany({ where: { workspaceId }, orderBy: { updatedAt: "desc" } })
      : collection === "bm-coach-payments"
        ? await prisma.paymentRecord.findMany({ where: { workspaceId }, orderBy: { updatedAt: "desc" } })
        : await prisma.eventRecord.findMany({ where: { workspaceId, NOT: { id: { startsWith: "account-deletion-audit-" } } }, orderBy: { updatedAt: "desc" } });
  if (collection === "bm-coach-settings") {
    const brandingPlan = await loadWorkspaceBrandingPlan(workspaceId);
    return Response.json(records.map((record) => ({ id: record.id, ...record.data as object, ...resolveWorkspaceBranding(record.data as { accentColor?: unknown; logoMode?: unknown; customLogoUrl?: unknown }, brandingPlan), brandingPlan })));
  }
  return Response.json(records.map((record) => collection === "bm-coach-students"
    ? publicStudent(record.id, { ...record.data as { profileImageUrl?: string }, id: record.id })
    : ({ id: record.id, ...record.data as object })));
}

export async function PUT(request: Request, context: RouteContext<"/api/store/[collection]">) {
  const { collection } = await context.params;
  const repository = getCollection(collection);
  if (!repository) return Response.json({ error: "Colección no disponible." }, { status: 404 });
  const { workspaceId } = await requireTrainerWorkspace();
  let file: File | null = null;
  let removeLogo = false;
  let body: { items?: Array<{ id: string }> };
  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    if (collection !== "bm-coach-settings" || !validRequestOrigin(request)) return Response.json({ error: "Solicitud no permitida." }, { status: 403 });
    const form = await request.formData().catch(() => null);
    if (!form) return Response.json({ error: "Formulario inválido." }, { status: 400 });
    const upload = form.get("logo");
    file = upload instanceof File ? upload : null;
    removeLogo = form.get("removeLogo") === "true";
    if (upload && !file || file && removeLogo) return Response.json({ error: "Logo inválido." }, { status: 400 });
    try { body = JSON.parse(String(form.get("settings"))); } catch { return Response.json({ error: "Configuración inválida." }, { status: 400 }); }
  } else {
    try { body = await request.json(); } catch { return Response.json({ error: "Datos inválidos." }, { status: 400 }); }
  }
  if (!body || typeof body !== "object") return Response.json({ error: "Datos inválidos." }, { status: 400 });
  if (!Array.isArray(body.items) || body.items.some((item) => typeof item?.id !== "string" || !item.id)) return Response.json({ error: "Datos inválidos." }, { status: 400 });
  if (collection === "bm-coach-events" && body.items.some((item) => item.id.startsWith("account-deletion-audit-"))) return Response.json({ error: "Identificador reservado." }, { status: 400 });
  if (collection === "bm-coach-settings") {
    const items = body.items;
    return file || removeLogo ? saveWorkspaceLogoDraft(workspaceId, file, removeLogo, change => saveCoachSettings(items, workspaceId, change)) : saveCoachSettings(items, workspaceId);
  }
  if (collection === "bm-coach-students") {
    const items = body.items;
    if (items.some(isSelfService)) return Response.json({ error: "Las cuentas autogestionadas se administran por separado." }, { status: 400 });
    try {
      const saved = await prisma.$transaction(async (transaction) => {
        const reserved = await transaction.studentRecord.count({ where: { workspaceId, id: { in: items.map((item) => item.id) }, data: { path: ["accountType"], equals: "SELF_SERVICE" } } });
        if (reserved) return false;
        await assertTrainerCanReplaceStudents(workspaceId, items.map((data) => ({ data })), transaction);
        const existingPhotos = await transaction.studentRecord.findMany({ where: { workspaceId }, select: { id: true, data: true } });
        const photos = new Map(existingPhotos.map(record => [record.id, record.data as { profileImageUrl?: string; avatarPresetId?: string; rankingParticipation?: boolean }]));
        await transaction.studentRecord.deleteMany({ where: { workspaceId, AND: [coachedStudentsWhere] } });
        if (items.length) await transaction.studentRecord.createMany({ data: items.map((item) => ({ workspaceId, id: item.id, data: { ...item, profileImageUrl: photos.get(item.id)?.profileImageUrl ?? "", avatarPresetId: photos.get(item.id)?.avatarPresetId ?? "", rankingParticipation: photos.get(item.id)?.rankingParticipation !== false } as Prisma.InputJsonValue })) });
        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return Response.json(saved ? { ok: true } : { error: "Una cuenta autogestionada no puede reemplazarse desde clientes." }, { status: saved ? 200 : 409 });
    } catch (error) {
      if (error instanceof TrainerStudentLimitError) return Response.json({ error: error.message, code: "TRAINER_STUDENT_LIMIT_REACHED", action: "Ver planes" }, { status: error.status });
      throw error;
    }
  }
  if (collection === "bm-coach-payments") {
    await prisma.paymentRecord.deleteMany({ where: { workspaceId } });
    if (body.items.length) await prisma.paymentRecord.createMany({ data: body.items.map((item) => ({ workspaceId, id: item.id, data: item as Prisma.InputJsonValue })) });
  } else {
    await prisma.eventRecord.deleteMany({ where: { workspaceId, NOT: { id: { startsWith: "account-deletion-audit-" } } } });
    if (body.items.length) await prisma.eventRecord.createMany({ data: body.items.map((item) => ({ workspaceId, id: item.id, data: item as Prisma.InputJsonValue })) });
  }
  return Response.json({ ok: true });
}

async function saveCoachSettings(items: Array<{ id: string }>, workspaceId: string, logoChange?: WorkspaceLogoChange) {
  if (items.length !== 1) return Response.json({ error: "La configuración principal no es válida." }, { status: 400 });
  const requested = items[0] as unknown as CoachSettings;
  if (requested.consistencyEnabled !== undefined && typeof requested.consistencyEnabled !== "boolean") return Response.json({error:"La opción de constancia no es válida."},{status:400});
  if (!Array.isArray(requested.plans) || !Array.isArray(requested.paymentMethods)) {
    return Response.json({ error: "Los planes y métodos de pago no son válidos." }, { status: 400 });
  }
  if (requested.consistencyEnabled === true && !consistencyWorkspaceAllowed(workspaceId)) return Response.json({error:"Este espacio no está autorizado para el piloto de constancia."},{status:403});
  const planError = validateCoachPlans(requested.plans);
  const methodError = validatePaymentMethods(requested.paymentMethods);
  const transferError = validateTransferDetails(requested.transferDetails);
  const accentColor = normalizeAccentColor(requested.accentColor);
  const logoMode = normalizeLogoMode(requested.logoMode);
  if (!accentColor) return Response.json({ error: "El color principal debe usar formato HEX, por ejemplo #3B82F6." }, { status: 400 });
  if (!logoMode) return Response.json({ error: "El estilo del logo no es válido." }, { status: 400 });
  if (planError || methodError || transferError) return Response.json({ error: planError ?? methodError ?? transferError }, { status: 400 });

  const brandingPlan = await loadWorkspaceBrandingPlan(workspaceId);
  try {
    return await prisma.$transaction(async (transaction) => {
      const [currentRecord, studentRecords] = await Promise.all([
        transaction.coachSettingsRecord.findFirst({ where: { workspaceId }, orderBy: { updatedAt: "desc" }, select: { id: true, data: true } }),
        transaction.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere] }, select: { id: true, data: true } }),
      ]);
      const current = currentRecord?.data as unknown as CoachSettings | undefined;
      const currentCustomLogoUrl = normalizeCustomLogoUrl(current?.customLogoUrl);
      const systemName = brandingPlan === "PREMIUM" ? (typeof requested.systemName === "string" && requested.systemName.trim() === "" ? "ArezGES" : normalizeWorkspaceName(requested.systemName)) : normalizeWorkspaceName(current?.systemName) ?? "ArezGES";
      const subtitle = subtitleSettingsForSave(requested, current, brandingPlan === "PREMIUM");
      if ("error" in subtitle) return Response.json({ error: subtitle.error }, { status: subtitle.status });
      if (logoChange && brandingPlan !== "PREMIUM") return Response.json({ error: "El logo propio requiere PREMIUM." }, { status: 403 });
      const nextLogoUrl = logoChange ? logoChange.url : currentCustomLogoUrl;
      if (logoChange) logoChange.previousUrl = currentCustomLogoUrl;
      if (!systemName) return Response.json({ error: "El nombre de tu espacio debe tener entre 1 y 36 caracteres." }, { status: 400 });
      if (!allowedLogoModes(brandingPlan).includes(logoMode)) return Response.json({ error: `El plan ${brandingPlan} no permite usar el estilo ${logoMode}.` }, { status: 403 });
      if (!logoChange && normalizeCustomLogoUrl(requested.customLogoUrl) !== currentCustomLogoUrl) return Response.json({ error: "El logo personalizado sólo puede cambiarse mediante la carga segura de archivos." }, { status: 400 });
      if (logoMode === "CUSTOM" && !nextLogoUrl) return Response.json({ error: "Subí un logo válido antes de activar el estilo personalizado." }, { status: 400 });
      const requestedPersistentPlans = plansWithIds(requested.plans);
      const currentPlans = plansWithIds(current?.plans).map((plan, index) => {
        if (plan.id) return plan;
        const samePlan = requestedPersistentPlans.find((candidate) =>
          canonicalPlanName(candidate.name) === canonicalPlanName(plan.name)
          && Number(candidate.price) === Number(plan.price));
        return { ...plan, id: samePlan?.id || requestedPersistentPlans[index]?.id || "" };
      });
      const nextPlans = requested.plans.map((plan) => ({
        ...plan,
        id: isPersistentPlanId(plan.id) ? plan.id.trim() : randomUUID(),
        name: canonicalPlanName(plan.name),
        frequencyDays: plan.frequencyDays === undefined ? currentPlans.find(current => current.id === plan.id)?.frequencyDays : plan.frequencyDays,
      }));
      const assignedRemoval = removedAssignedPlan(
        studentRecords.map((record) => record.data as unknown as Student),
        currentPlans,
        nextPlans,
      );
      if (assignedRemoval) {
        return Response.json(
          { error: `No podés quitar “${assignedRemoval.plan.name}” porque está asignado a ${assignedRemoval.student.firstName || "un cliente"} ${assignedRemoval.student.lastName || ""}. Cambiá primero su plan.`.trim() },
          { status: 409 },
        );
      }

      const { brandingPlan: _brandingPlan, displayName: _displayName, ...persistedRequested } = requested as CoachSettings & { displayName?: string };
      void _brandingPlan;
      void _displayName;
      const settings: CoachSettings = {
        ...persistedRequested,
        // La preferencia se guarda desde Evaluaciones; no sobrescribirla desde una configuración abierta antes.
        evaluationReminderDays: current?.evaluationReminderDays ?? 0,
        consistencyEnabled: requested.consistencyEnabled ?? current?.consistencyEnabled ?? false,
        accentColor,
        logoMode,
        ...subtitle,
        customLogoUrl: nextLogoUrl,
        systemName,
        plans: nextPlans,
        paymentMethods: requested.paymentMethods.map((method) => method.trim()),
        transferDetails: normalizeTransferDetails(requested.transferDetails),
      };
      const effectiveDate = dateKeyToDatabase(argentinaDateKey());
      const studentUpdates = studentRecords.map(async (record) => {
        const student = record.data as unknown as Student;
        const updated = synchronizedStudentPlan(student, currentPlans, nextPlans);

        const previous = assignedPlan(student, currentPlans);
        const next = previous && assignedPlan(updated, nextPlans);
        if (next?.frequencyDays !== undefined && next.frequencyDays !== (previous?.frequencyDays ?? null)) {
          await recordPlanFrequencyChange(transaction, record.id, previous?.frequencyDays ?? null, next.frequencyDays, effectiveDate);
        }
        if (updated.planId === student.planId && updated.plan === student.plan && updated.monthlyFee === student.monthlyFee) return;
        await transaction.studentRecord.update({
          where: { id: record.id, workspaceId },
          data: { data: { ...(record.data as Prisma.JsonObject), planId: updated.planId ?? "", plan: updated.plan, monthlyFee: updated.monthlyFee } },
        });
      });
      await Promise.all(studentUpdates);
      await transaction.coachSettingsRecord.deleteMany({ where: { workspaceId } });
      await transaction.coachSettingsRecord.create({ data: { id: currentRecord?.id ?? `settings-${workspaceId}`, workspaceId, data: settings as unknown as Prisma.InputJsonObject } });
      return Response.json({ ok: true, settings: { ...settings, brandingPlan } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30_000 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return Response.json({ error: "La configuración cambió mientras guardabas. Volvé a cargar e intentá otra vez." }, { status: 409 });
    }
    throw error;
  }
}
