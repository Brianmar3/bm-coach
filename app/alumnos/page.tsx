"use client";
import { useComboboxNavigation } from "@/componentes/use-combobox-navigation";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";
import { TrainerFilters } from "@/componentes/trainer-filters";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { afterTrainerLayersClose } from "@/lib/trainer-back-layers";
import { lowActivityReturn } from "@/lib/low-activity-navigation";
import { deactivateClient } from "@/lib/client-deactivation";
import { ClientIndicators, ClientFollowupLinks } from "@/componentes/client-indicators";
import { useClientFollowup } from "@/componentes/use-client-followup";
import { clientFocus, clientFocusIds, clientIndicators, type ClientFocus } from "@/lib/client-management";
import visual from "./students-visual.module.css";
import { FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ModuleShell, inputClass } from "@/componentes/module-shell";
import { ErrorState, ListSkeleton } from "@/componentes/async-states";
import { TrainerFloatingActions } from "@/componentes/trainer-floating-actions";
import { StudentInvitations } from "@/componentes/student-invitations";
import { QuickStudentEnrollment } from "@/componentes/quick-student-enrollment";
import { StudentBulkPlan } from "@/componentes/student-bulk-plan";
import { StudentHealthObservations } from "@/componentes/student-health-observations";
import { StudentAccessControls } from "@/componentes/student-access-controls";
import { StudentAccountDeletionRequests } from "@/componentes/student-account-deletion-requests";
import { StudentQuickPanels } from "@/componentes/student-quick-panels";
import { AdminQuickLogSummary } from "@/componentes/admin-quick-log-summary";
import { AdminNutritionSummary } from "@/componentes/admin-nutrition-summary";
import { StudentEvaluations } from "@/componentes/student-evaluations";
import { StudentLatestWeight } from "@/componentes/student-latest-weight";
import { BmProfileIcon, BmClassesIcon, BmMeasurementsIcon, BmTargetIcon, BmWorkoutIcon, BmCalendarIcon, BmEditIcon, BmEyeIcon, BmPaymentIcon, BmPhoneIcon, BmSearchIcon, BmTimerIcon, BmUserIcon } from "@/componentes/icons";
import { STUDENT_SERVICE_OPTIONS, studentServiceLabel } from "@/lib/student-service";
import { buildStudentEnrollmentPayload, canonicalPlanName, normalizePlanName, resolveStudentPlan, selectedStudentPlanFormValue, studentPlanFormValue } from "@/lib/coach-plans";
import { studentMatchesSearch } from "@/lib/student-search";
import { bmiFromCentimeters } from "@/lib/height";
import { STUDENT_TYPES } from "@/types/gestion";
import type { TrainerNotificationSection } from "@/lib/trainer-notification-destination";
import type { Payment, Student, StudentPlanOption, StudentServiceType, StudentStatus, StudentType } from "@/types/gestion";
type StudentNotificationFocus = { section: TrainerNotificationSection; entityId: string | null };
type StudentFormValue = Omit<Student, "id" | "scheduleId" | "scheduleLabel" | "scheduleLabels"> & {
    scheduleId: string;
    scheduleIds: string[];
    flexibleSchedule: string;
    selectionKey: string;
};
type EnrollmentSchedule = {
    id: string;
    label: string;
    active: boolean;
    capacity: number | null;
    assigned: number;
};
type EnrollmentOptions = {
    plans: StudentPlanOption[];
    schedules: EnrollmentSchedule[];
};
function nextMonthlyDate(value: string) { const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value); if (!match)
    return ""; const year = Number(match[1]); const month = Number(match[2]); const day = Number(match[3]); const valid = new Date(Date.UTC(year, month - 1, day)); if (valid.toISOString().slice(0, 10) !== value)
    return ""; const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(); return new Date(Date.UTC(year, month, Math.min(day, lastDay))).toISOString().slice(0, 10); }
function money(value: number) { return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value); }
function showDate(value: string) { return value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-AR") : "Sin definir"; }
function age(birthDate: string) { if (!birthDate)
    return "—"; const now = new Date(); const birth = new Date(`${birthDate}T12:00:00`); return now.getFullYear() - birth.getFullYear() - Number(now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())); }
function bmi(weight: number, height: number) { return bmiFromCentimeters(weight, height); }
async function responseError(response: Response, fallback: string) { try {
    return ((await response.json()) as {
        error?: string;
    }).error ?? fallback;
}
catch {
    return fallback;
} }
function blank(options: EnrollmentOptions, previous?: Pick<StudentFormValue, "plan" | "planId" | "joinedAt" | "status" | "studentType" | "serviceType" | "responsibleName" | "responsiblePhone" | "responsibleRelation">): StudentFormValue {
    const joinedAt = previous?.joinedAt ?? "";
    const plan = previous
        ? studentPlanFormValue({ plan: previous.plan, planId: previous.planId, monthlyFee: 0 }, options.plans)
        : selectedStudentPlanFormValue(options.plans[0]?.selectionKey ?? "", options.plans);
    return { firstName: "", lastName: "", phone: "", email: "", birthDate: "", weight: 0, height: 0, goal: "", ...plan, joinedAt, firstDueDate: null, dueDate: "", status: previous?.status ?? "activo", serviceType: previous?.serviceType ?? "CLASSES", notes: "", studentType: previous?.studentType ?? "Adulto", responsibleName: previous?.responsibleName ?? "", responsiblePhone: previous?.responsiblePhone ?? "", responsibleRelation: previous?.responsibleRelation ?? "", scheduleId: "", scheduleIds: [], flexibleSchedule: "" };
}
function editValue(student: Student, options: EnrollmentOptions): StudentFormValue {
    const plan = studentPlanFormValue(student, options.plans);
    return { firstName: student.firstName, lastName: student.lastName, phone: student.phone, email: student.email, birthDate: student.birthDate, weight: student.weight, height: student.height, goal: student.goal, ...plan, joinedAt: student.joinedAt, firstDueDate: student.firstDueDate ?? null, dueDate: student.dueDate, status: student.status, serviceType: student.serviceType, notes: student.notes, studentType: student.studentType ?? "Adulto", responsibleName: student.responsibleName ?? "", responsiblePhone: student.responsiblePhone ?? "", responsibleRelation: student.responsibleRelation ?? "", scheduleId: student.scheduleIds?.[0] ?? student.scheduleId ?? "", scheduleIds: student.scheduleIds ?? (student.scheduleId ? [student.scheduleId] : []), flexibleSchedule: student.flexibleSchedule ?? "" };
}
export default function AlumnosPage() {
    const router = useRouter();
    const returnTo = useRef<string | null>(null);
    function returnToActivity() { if (returnTo.current) { const href = returnTo.current; afterTrainerLayersClose(() => router.replace(href)); } }
    const [items, setItems] = useState<Student[]>([]);
    const [options, setOptions] = useState<EnrollmentOptions>({ plans: [], schedules: [] });
    const [ready, setReady] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [reload, setReload] = useState(0);
    const [query, setQuery] = useState("");
    const [appliedQuery, setAppliedQuery] = useState("");
    const [focus, setFocus] = useState<ClientFocus>("todos");
    const followup = useClientFollowup(items, ready && !loadError);
    const stats = clientIndicators(items, followup.data);
    const focusIds = clientFocusIds(focus, followup.data);
    const [status, setStatus] = useState("todos");
    const [plan, setPlan] = useState("todos");
    const [serviceType, setServiceType] = useState<"todos" | StudentServiceType>("todos");
    const [open, setOpen] = useState(false);
    const [chooseEnrollment, setChooseEnrollment] = useState(false);
    const [inviteOpen, setInviteOpen] = useState(false);
    const [quickOpen, setQuickOpen] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [selectionMode, setSelectionMode] = useState(false);
    const [bulkOpen, setBulkOpen] = useState(false);
    const [bulkNotice, setBulkNotice] = useState("");
    const [editing, setEditing] = useState<Student | null>(null);
    const [viewing, setViewing] = useState<Student | null>(null);
    const [notificationFocus, setNotificationFocus] = useState<StudentNotificationFocus | null>(null);
    const [form, setForm] = useState<StudentFormValue>(() => blank({ plans: [], schedules: [] }));
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    useEffect(() => {
        if (!notice || open) return;
        const timer = window.setTimeout(() => setNotice(""), 3000);
        return () => window.clearTimeout(timer);
    }, [notice, open]);
    const [saving, setSaving] = useState(false);
    const [editSection, setEditSection] = useState<"payment" | null>(null);
    useEffect(() => {
        const controller = new AbortController();
        Promise.all([
            fetch("/api/alumnos", { signal: controller.signal, cache: "no-store" }).then(async (response) => { if (!response.ok)
                throw new Error(await responseError(response, "No se pudieron cargar los clientes.")); return response.json() as Promise<Student[]>; }),
            fetch("/api/alumnos/opciones", { signal: controller.signal, cache: "no-store" }).then(async (response) => { if (!response.ok)
                throw new Error(await responseError(response, "No se pudieron cargar planes y horarios.")); return response.json() as Promise<EnrollmentOptions>; }),
        ]).then(([students, enrollmentOptions]) => {
            setItems(students);
            setOptions(enrollmentOptions);
            setLoadError("");
            const params = new URLSearchParams(window.location.search);
            returnTo.current = lowActivityReturn(params.get("returnTo"));
            if (["activo", "inactivo", "todos"].includes(params.get("estado") ?? ""))
                setStatus(params.get("estado")!);
            setPlan(params.get("plan") ?? "todos");
            setFocus(clientFocus(params.get("seguimiento")));
            const service = params.get("servicio");
            if (service === "CLASSES" || service === "PERSONALIZED" || service === "MIXED") setServiceType(service);
            if (params.get("buscar")) {
                setQuery(params.get("buscar") ?? "");
                setAppliedQuery(params.get("buscar") ?? "");
            }
            if (params.get("studentId")) {
                const selectedStudent = students.find((student) => student.id === params.get("studentId"));
                if (selectedStudent) {
                    if (params.get("editar") === "pago" || params.get("editar") === "datos") {
                        setEditing(selectedStudent);
                        setForm(editValue(selectedStudent, enrollmentOptions));
                        setEditSection(params.get("editar") === "pago" ? "payment" : null);
                        setOpen(true);
                    } else setViewing(selectedStudent);
                    const section = params.get("section");
                    if (section === "achievements" || section === "records" || section === "routines" || section === "attendance")
                        setNotificationFocus({ section, entityId: params.get("entityId") });
                }
            }
            if (params.get("accion") === "nuevo") {
                setChooseEnrollment(true);
            }
        }).catch((value: unknown) => { if (value instanceof Error && value.name !== "AbortError")
            setLoadError("No pudimos cargar los clientes."); }).finally(() => setReady(true));
        return () => controller.abort();
    }, [reload]);
    useEffect(() => {
        const timeout = window.setTimeout(() => setAppliedQuery(query), 400);
        return () => window.clearTimeout(timeout);
    }, [query]);
    // Persist list context for reloads and browser/Android Back.
    useEffect(() => {
        if (!ready || loadError) return;
        const params = new URLSearchParams(window.location.search);
        for (const [key, value] of Object.entries({ buscar: query, estado: status, plan, servicio: serviceType, seguimiento: focus })) {
            if (value && value !== "todos") params.set(key, value); else params.delete(key);
        }
        if (viewing) params.set("studentId", viewing.id);
        else if (open && editing) params.set("studentId", editing.id);
        else { params.delete("studentId"); params.delete("editar"); params.delete("section"); params.delete("entityId"); }
        window.history.replaceState(window.history.state, "", "/alumnos?" + params);
    }, [ready, loadError, query, status, plan, serviceType, focus, viewing, open, editing]);
    useEffect(() => {
        if (!ready) return;
        const restore = () => {
            const params = new URLSearchParams(window.location.search);
            setQuery(params.get("buscar") ?? ""); setAppliedQuery(params.get("buscar") ?? "");
            setStatus(params.get("estado") ?? "todos"); setPlan(params.get("plan") ?? "todos"); setFocus(clientFocus(params.get("seguimiento")));
            const service = params.get("servicio");
            setServiceType(service === "CLASSES" || service === "PERSONALIZED" || service === "MIXED" ? service : "todos");
            setViewing(items.find(item => item.id === params.get("studentId")) ?? null);
            setNotificationFocus(params.get("section") === "attendance" ? { section: "attendance", entityId: null } : null);
        };
        const saveScroll = () => {
            if (viewing) return;
            const url = new URL(window.location.href);
            url.searchParams.set("scroll", String(Math.round(window.scrollY)));
            window.history.replaceState(window.history.state, "", url.pathname + url.search);
        };
        const saved = Number(new URLSearchParams(window.location.search).get("scroll"));
        const frame = requestAnimationFrame(() => { if (Number.isFinite(saved) && saved > 0) window.scrollTo(0, Math.min(saved, document.documentElement.scrollHeight)); });
        window.addEventListener("popstate", restore);
        window.addEventListener("scroll", saveScroll, { passive: true });
        return () => { cancelAnimationFrame(frame); window.removeEventListener("popstate", restore); window.removeEventListener("scroll", saveScroll); };
    }, [ready, items, viewing]);
    const attendanceReturnTo = "/alumnos?" + new URLSearchParams({ buscar: query, estado: status, plan, servicio: serviceType, seguimiento: focus, ...(typeof window !== "undefined" ? { scroll: new URLSearchParams(window.location.search).get("scroll") ?? String(Math.round(window.scrollY)) } : {}) });
    const planIdentity = (item: Student) => {
        const resolution = resolveStudentPlan(item, options.plans);
        return resolution.status === "matched" ? resolution.plan.selectionKey : `legacy:${normalizePlanName(item.plan)}`;
    };
    const contextualItems = items.filter((item) => studentMatchesSearch(item, appliedQuery)
        && (status === "todos" || item.status === status)
        && (serviceType === "todos" || item.serviceType === serviceType)
        && (!focusIds || focusIds.has(item.id)));
    const planChoices = (() => {
        const choices = new Map(options.plans.map((item) => [item.selectionKey, { key: item.selectionKey, name: item.name, count: 0 }]));
        for (const item of items.filter((student) => student.status === "activo")) {
            const key = planIdentity(item);
            const current = choices.get(key) ?? { key, name: canonicalPlanName(item.plan) || "Plan sin nombre", count: 0 };
            current.count += 1;
            choices.set(key, current);
        }
        return [...choices.values()].sort((left, right) => left.name.localeCompare(right.name, "es"));
    })();
    const plans = planChoices.map((item) => `${item.name} (${item.count})`);
    const selectedPlanFilter = planChoices.find((item) => `${item.name} (${item.count})` === plan);
    const visible = contextualItems.filter((item) => plan === "todos" || (selectedPlanFilter && planIdentity(item) === selectedPlanFilter.key));
    const selectedStudents = items.filter((item) => selectedIds.includes(item.id));
    const toggleStudent = (id: string, checked: boolean) => setSelectedIds((current) => checked ? current.includes(id) ? current : [...current, id].slice(0, 50) : current.filter((item) => item !== id));
    const visibleSelection = visible.slice(0, 50).map((item) => item.id);
    const hasAppliedSearch = Boolean(appliedQuery.trim());
    const hasNonSearchFilters = status !== "todos" || plan !== "todos" || serviceType !== "todos" || focus !== "todos";
    function retryLoad() {
        setLoadError("");
        if (!items.length)
            setReady(false);
        setReload((value) => value + 1);
    }
    function clearFilters() {
        setQuery(""); setAppliedQuery(""); setStatus("todos"); setPlan("todos"); setServiceType("todos"); setFocus("todos");
    }
    function selectIndicator(value: "todos" | "activo" | "inactivo" | "nuevos") { clearFilters(); if (value === "nuevos") setFocus("nuevos"); else setStatus(value); }
    function selectFollowup(value: ClientFocus) { clearFilters(); setFocus(value); if (value !== "nuevos" && value !== "todos") setStatus("activo"); }
    async function begin(item?: Student) {
        setError("");
        try {
            const response = await fetch("/api/alumnos/opciones", { cache: "no-store" });
            if (!response.ok)
                throw new Error(await responseError(response, "No se pudieron actualizar los planes."));
            const latestOptions = await response.json() as EnrollmentOptions;
            setOptions(latestOptions);
            setEditing(item ?? null);
            setEditSection(null);
            setForm(item ? editValue(item, latestOptions) : blank(latestOptions));
            setNotice(""); setViewing(null); setNotificationFocus(null); setOpen(true);
        }
        catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "No se pudieron actualizar los planes.");
        }
    }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const addAnother = !editing && submitter?.value === "another";
        if (!form.firstName.trim() || !form.lastName.trim()) {
            setError("Ingresá nombre y apellido.");
            return;
        }
        const phoneDigits = form.phone.replace(/\D/g, "");
        if (form.studentType !== "Kids" && phoneDigits.length < 6) {
            setError("Ingresá un teléfono válido de al menos 6 dígitos.");
            return;
        }
        if (form.studentType === "Kids" && phoneDigits && phoneDigits.length < 6) {
            setError("Ingresá un teléfono válido de al menos 6 dígitos.");
            return;
        }
        if (options.plans.length === 0) {
            setError("No hay planes disponibles. Agregá y guardá un plan en Configuración antes de continuar.");
            return;
        }
        if (!form.serviceType) {
            setError("Seleccioná un tipo de servicio.");
            return;
        }
        if (!form.selectionKey || !form.plan) {
            setError("Seleccioná un plan mensual.");
            return;
        }
        if (!form.joinedAt) {
            setError("Seleccioná una fecha de inicio válida.");
            return;
        }
        setSaving(true);
        setError("");
        setNotice("");
        try {
            const response = await fetch(editing ? `/api/alumnos/${editing.id}` : "/api/alumnos", { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(buildStudentEnrollmentPayload(form)) });
            if (!response.ok)
                throw new Error(await responseError(response, "No se pudo guardar el cliente."));
            const saved = await response.json() as Student;
            setItems((current) => editing ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
            if (editing) {
                setOpen(false);
                setEditing(null);
                setNotice(`${saved.firstName} ${saved.lastName}: cambios guardados.`);
                returnToActivity();
            }
            else if (addAnother) {
                setForm(blank(options, form));
                setNotice(`${saved.firstName} ${saved.lastName} fue guardado. Podés agregar otro cliente.`);
            }
            else
                setOpen(false);
        }
        catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el cliente.");
        }
        finally {
            setSaving(false);
        }
    }
    async function remove(item: Student) {
        setError("");
        try {
            const saved = await deactivateClient(item.id, item.firstName + " " + item.lastName);
            if (!saved) return;
            setItems(current => current.map(student => student.id === item.id ? saved : student));
            if (viewing?.id === item.id)
                setViewing(null);
        }
        catch (deleteError) {
            setError(deleteError instanceof Error ? deleteError.message : "No se pudo dar de baja al cliente.");
        }
    }
    if (!ready)
        return <ModuleShell compactHeader unified title="Clientes" subtitle=""><ListSkeleton rows={6} cardHeight="h-20"/></ModuleShell>;
    if (loadError && items.length === 0)
        return <ModuleShell compactHeader unified title="Clientes" subtitle=""><ErrorState title="No pudimos cargar los clientes." description="Revisá la conexión e intentá nuevamente." retry={retryLoad}/></ModuleShell>;
    return <ModuleShell compactHeader unified title="Clientes" subtitle="">
    {!open && notice && <div role="status" aria-live="polite" className="student-edit-saved-toast"><span className="flex-1">{notice}</span><button type="button" aria-label="Cerrar notificación" onClick={() => setNotice("")} className="min-h-8 min-w-8 rounded-lg text-lg text-[var(--foreground-muted)]">×</button></div>}
    {loadError && items.length > 0 && <div className="mb-5"><ErrorState compact title="No pudimos actualizar la lista de clientes." retry={retryLoad}/></div>}
    {error && !open && <p role="alert" className="mb-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error}</p>}
    {bulkNotice && <p role="status" className="mb-5 rounded-xl border border-[var(--success)]/40 p-4 text-sm text-[var(--success)]">{bulkNotice}</p>}
    <ClientIndicators stats={stats} selected={!query && plan === "todos" && serviceType === "todos" ? focus === "nuevos" ? "nuevos" : focus === "todos" ? status : "" : ""} select={selectIndicator}/>
    <section className={`trainer-student-list bm-surface ${visual.list}`}><TrainerFilters action={{ label: "Selección múltiple", onClick: () => setSelectionMode(true) }} search={<label className="flex min-h-11 items-center gap-2 rounded-xl border border-zinc-700/80 bg-black/45 px-3 text-[var(--foreground-muted)] shadow-inner shadow-black/20 focus-within:border-yellow-400/70 focus-within:ring-2 focus-within:ring-yellow-400/10"><BmSearchIcon size={17} className="shrink-0"/><input data-keyboard-results-search aria-busy={query !== appliedQuery} type="search" aria-label="Buscar clientes" aria-controls="student-results" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") setAppliedQuery(query); }} placeholder="Buscar por nombre, apellido o teléfono" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"/></label>} filters={[
 {label:"Estado",value:status,defaultValue:"todos",options:[["todos","Todos"],["activo","Activos"],["inactivo","Inactivos"]],change:setStatus},
 {label:"Plan",value:plan,defaultValue:"todos",options:[["todos","Todos"],...plans.map(item => [item,item] as const)],change:setPlan},
 {label:"Seguimiento",value:focus,defaultValue:"todos",options:[["todos","Todos"],["nuevos","Nuevos este mes"],["vencimientos","Próximos vencimientos"],["actividad","Baja actividad"]],change:value=>setFocus(clientFocus(value))},
 {label:"Servicio",value:serviceType,defaultValue:"todos",options:[["todos","Todos"],...STUDENT_SERVICE_OPTIONS.map(option => [option.value,option.label] as const)],change:value=>setServiceType(value as "todos" | StudentServiceType)}
 ]}/>
    <ClientFollowupLinks stats={stats} focus={focus} pending={followup.pending} error={followup.error} select={selectFollowup} retry={followup.retry}/>
    {(hasNonSearchFilters || hasAppliedSearch) && <div className={visual.filterSummary}><span>{visible.length} {visible.length === 1 ? "cliente" : "clientes"} · {[status !== "todos" && status, plan !== "todos" && plan, serviceType !== "todos" && studentServiceLabel(serviceType), focus !== "todos" && ({ nuevos: "Nuevos este mes", vencimientos: "Próximos vencimientos", actividad: "Baja actividad" }[focus]), appliedQuery.trim() && `“${appliedQuery.trim()}”`].filter(Boolean).join(" · ")}</span><button type="button" onClick={clearFilters}>Limpiar filtros</button></div>}
    {selectionMode && <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border-soft)] px-3 py-2 text-sm"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={visibleSelection.length > 0 && visibleSelection.every((id) => selectedIds.includes(id))} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, ...visibleSelection])].slice(0, 50) : current.filter((id) => !visibleSelection.includes(id)))}/><span>Seleccionar visibles</span></label><strong>{selectedStudents.length} seleccionados</strong><button type="button" onClick={() => { setSelectedIds([]); setSelectionMode(false); }} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-3">Cancelar</button><span className="text-xs text-[var(--foreground-muted)]">Hasta 50 clientes por operación</span></div>}
    {selectionMode && selectedStudents.length > 0 && <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-soft)] bg-[var(--surface-elevated)] px-3 py-3 text-sm"><strong>{selectedStudents.length} seleccionados</strong><button type="button" onClick={() => setBulkOpen(true)} className="min-h-11 rounded-xl bg-[var(--bm-accent)] px-4 font-bold text-[var(--bm-accent-contrast)]">Asignar plan y activar</button><button type="button" onClick={() => setSelectedIds([])} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4">Limpiar</button></div>}
    <div id="student-results">{focus !== "todos" && followup.pending ? <p role="status" className="p-4 text-sm text-[var(--foreground-muted)]">Actualizando seguimiento…</p> : focus !== "todos" && followup.error ? <p role="status" className="p-4 text-sm text-[var(--foreground-muted)]">No se puede mostrar este filtro hasta actualizar el seguimiento.</p> : visible.length === 0 ? <div role="status" aria-live="polite" className="px-4 py-8 text-center"><p className="text-sm font-semibold text-zinc-300">{hasAppliedSearch ? <>No encontramos clientes para “{appliedQuery.trim()}”.</> : hasNonSearchFilters ? "No encontramos clientes con estos filtros." : "Todavía no tenés clientes."}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">{hasAppliedSearch ? "Podés corregir la búsqueda sin salir de esta pantalla." : hasNonSearchFilters ? "Probá cambiar los filtros activos." : "Agregá el primero para empezar a gestionar su plan y seguimiento."}</p>{hasNonSearchFilters && <button type="button" onClick={clearFilters} className="mt-3 min-h-11 px-4 text-sm font-bold text-[var(--brand-text)]">Limpiar filtros</button>}{!hasAppliedSearch && !hasNonSearchFilters && <button type="button" onClick={() => setChooseEnrollment(true)} className="mt-3 min-h-11 px-4 text-sm font-bold text-[var(--brand-text)]">Agregar cliente</button>}</div> : <><div className="space-y-2 p-2 pb-3 md:hidden">{visible.map((item) => <StudentMobileCard key={item.id} item={item} selectionMode={selectionMode} selected={selectedIds.includes(item.id)} select={(checked) => toggleStudent(item.id, checked)} view={() => setViewing(item)} edit={() => void begin(item)} remove={() => void remove(item)}/>)}</div><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[960px] text-left text-sm"><thead className="trainer-table-heading text-[var(--foreground-muted)]"><tr>{selectionMode && <th className="p-4">Seleccionar</th>}<th className="p-4">Cliente</th><th>Servicio</th><th>Plan</th><th>Horario principal</th><th>Contacto</th><th>Vencimiento</th><th>Estado</th><th aria-label="Acciones"/></tr></thead><tbody>{visible.map((item) => <tr key={item.id} className="border-t border-zinc-800">{selectionMode && <td className="p-4"><input type="checkbox" checked={selectedIds.includes(item.id)} onChange={(event) => toggleStudent(item.id, event.target.checked)} aria-label={`Seleccionar a ${item.firstName} ${item.lastName}`} /></td>}<td className="p-4 font-medium">{item.firstName} {item.lastName}<span className="block text-xs font-normal text-[var(--foreground-muted)]"><StudentSummary item={item}/></span></td><td><ServiceBadge value={item.serviceType}/></td><td>{item.plan}<span className="block text-xs text-[var(--foreground-muted)]">{money(item.monthlyFee)}</span></td><td className="max-w-56 text-xs text-[var(--foreground-muted)]">{item.scheduleLabel ?? "Sin horario principal"}</td><td>{item.studentType === "Kids" ? item.responsiblePhone || item.phone || "Sin teléfono" : item.phone}<span className="block text-xs text-[var(--foreground-muted)]">{item.email || "Sin correo"}</span></td><td>{showDate(item.dueDate)}</td><td><span className={`rounded-full px-2 py-1 text-xs font-bold capitalize ${item.status === "activo" ? "bm-status bm-status-success" : "trainer-neutral-status bm-status bm-status-neutral"}`}>{item.status}</span></td><td className="space-x-3 whitespace-nowrap pr-4 text-[var(--brand-text)]"><button type="button" data-keyboard-result onClick={() => setViewing(item)}>Ver ficha</button><button onClick={() => begin(item)}>Editar</button><button onClick={() => item.status === "activo" ? remove(item) : begin(item)} className={item.status === "activo" ? "text-red-300" : "text-[var(--brand-text)]"}>{item.status === "activo" ? "Dar de baja" : "Reactivar"}</button></td></tr>)}</tbody></table></div></>}</div></section>
    <div className="mt-4 pb-14 md:pb-0">
      <StudentAccountDeletionRequests onViewStudent={(id) => { const selected = items.find((item) => item.id === id); if (selected) setViewing(selected); }} />
    </div>
    <StudentInvitations open={inviteOpen} onClose={() => setInviteOpen(false)} />
    {quickOpen && <QuickStudentEnrollment existing={items} plans={options.plans} close={() => setQuickOpen(false)} created={(students) => { setItems((current) => [...students, ...current]); }} updated={(students) => { const byId = new Map(students.map((student) => [student.id, student])); setItems((current) => current.map((student) => byId.get(student.id) ?? student)); }} />}
    {bulkOpen && <StudentBulkPlan students={selectedStudents} plans={options.plans} close={() => setBulkOpen(false)} applied={(students) => { const byId = new Map(students.map((student) => [student.id, student])); setItems((current) => current.map((student) => byId.get(student.id) ?? student)); setSelectedIds([]); setSelectionMode(false); setBulkOpen(false); setBulkNotice(`${students.length} clientes activados con plan.`); }}/>}
    {chooseEnrollment && <div className="fixed inset-0 z-[120] flex items-end bg-black/85 p-0 sm:grid sm:place-items-center sm:p-4"><KeyboardDialog as="section" onClose={() => setChooseEnrollment(false)} role="dialog" aria-modal="true" aria-label="Nuevo cliente" className="w-full max-w-md rounded-t-2xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[var(--foreground)] sm:rounded-2xl sm:pb-5"><div className="flex items-center justify-between"><h2 className="text-xl font-black">Nuevo cliente</h2><button type="button" onClick={() => setChooseEnrollment(false)} className="p-2 text-[var(--foreground-muted)]">Cerrar</button></div><div className="mt-5 grid gap-3"><button type="button" onClick={() => { setChooseEnrollment(false); setInviteOpen(true); }} className="rounded-xl border border-yellow-400/50 bg-yellow-400/10 p-4 text-left"><strong className="block text-[var(--brand-text)]">Invitar cliente</strong><span className="mt-1 block text-sm text-[var(--foreground-muted)]">El cliente completa sus datos desde un enlace.</span></button><button type="button" onClick={() => { setChooseEnrollment(false); void begin(); }} className="rounded-xl border border-zinc-700 p-4 text-left"><strong className="block">Cargar manualmente</strong><span className="mt-1 block text-sm text-[var(--foreground-muted)]">Completá vos los datos del cliente.</span></button><button type="button" onClick={() => { setChooseEnrollment(false); setQuickOpen(true); }} className="rounded-xl border border-[var(--border-soft)] p-4 text-left"><strong className="block">Carga rápida</strong><span className="mt-1 block text-sm text-[var(--foreground-muted)]">Pegá varios nombres y revisalos antes de guardar.</span></button></div></KeyboardDialog></div>}
    {open && <><StudentForm form={form} setForm={setForm} options={options} error={error} notice={notice} close={() => { if (editing && JSON.stringify(form) !== JSON.stringify(editValue(editing, options)) && !window.confirm("Hay cambios sin guardar. ¿Descartarlos y cerrar?")) return; setOpen(false); returnToActivity(); }} submit={submit} editing={Boolean(editing)} student={editing} initialSection={editSection} saving={saving}/>{!editing && <StudentFormSections form={form} setForm={setForm} schedules={options.schedules}/>}</>}
    {viewing && <StudentDetail item={viewing} onRankingChange={(rankingParticipation) => {
        setItems((current) => current.map((item) => item.id === viewing.id ? { ...item, rankingParticipation } : item));
        setViewing((current) => current?.id === viewing.id ? { ...current, rankingParticipation } : current);
    }} attendanceReturnTo={attendanceReturnTo} focus={notificationFocus} close={() => { setViewing(null); setNotificationFocus(null); returnToActivity(); }} edit={() => begin(viewing)}/>}
    <TrainerFloatingActions mode="direct" enabled={!open && !viewing && !chooseEnrollment && !inviteOpen && !quickOpen} actions={[{ label: "Nuevo cliente", symbol: "+", onSelect: () => setChooseEnrollment(true) }]} />
  </ModuleShell>;
}

function StudentSummary({ item }: { item: Student }) {
    const bodyMass = bmi(item.weight, item.height);
    const years = age(item.birthDate);
    return <>{[item.studentType, Number.isFinite(Number(bodyMass)) && bodyMass !== "" ? `IMC ${bodyMass}` : "", typeof years === "number" && Number.isFinite(years) ? `${years} años` : ""].filter(Boolean).join(" · ") || "Sin datos adicionales"}</>;
}

function StudentMobileCard({ item, selectionMode, selected, select, view, edit, remove }: { item: Student; selectionMode: boolean; selected: boolean; select: (checked: boolean) => void; view: () => void; edit: () => void; remove: () => void }) {
    return <article data-status={item.status} className={`${visual.mobileCard} min-w-0 overflow-hidden rounded-xl border border-zinc-800 bg-[var(--surface-elevated)]`}>
      <div className="p-3"><div className="flex items-start justify-between gap-3"><label className="flex min-w-0 flex-1 items-start gap-2">{selectionMode && <input type="checkbox" checked={selected} onChange={(event) => select(event.target.checked)} aria-label={`Seleccionar a ${item.firstName} ${item.lastName}`} className="mt-0.5"/>}<span className="min-w-0"><span className={`${visual.studentName} block break-words text-sm font-bold text-[var(--foreground)]`}>{item.firstName} {item.lastName}</span><span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--foreground-muted)]"><span><StudentSummary item={item}/></span><ServiceBadge value={item.serviceType}/></span></span></label><span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-bold capitalize ${item.status === "activo" ? "bm-status bm-status-success" : "trainer-neutral-status bm-status bm-status-neutral"}`}>{item.status}</span></div>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-zinc-800/80 pt-3"><MobileDatum icon={<BmWorkoutIcon size={14}/>} label="Plan" value={item.plan || "Sin definir"}/><MobileDatum icon={<BmCalendarIcon size={14}/>} label="Vencimiento" value={showDate(item.dueDate)}/></div></div>
      <div className="grid grid-cols-3 border-t border-zinc-800/80"><MobileAction icon={<BmEyeIcon size={15}/>} label="Ver ficha" action={view}/><MobileAction icon={<BmEditIcon size={15}/>} label="Editar" action={edit}/><MobileAction icon={<BmUserIcon size={15}/>} label={item.status === "activo" ? "Dar de baja" : "Reactivar"} action={item.status === "activo" ? remove : edit} danger={item.status === "activo"}/></div>
    </article>;
}

function MobileDatum({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return <div className="flex min-w-0 items-start gap-2"><span className="mt-0.5 shrink-0 text-[var(--brand-text)]/70">{icon}</span><span className="min-w-0"><span className="block text-[11px] uppercase tracking-wide text-[var(--foreground-muted)]">{label}</span><span title={value} className="block break-words text-[11px] text-[var(--foreground)]">{value}</span></span></div>;
}

function MobileAction({ icon, label, action, danger = false }: { icon: React.ReactNode; label: string; action: () => void; danger?: boolean }) {
    return <button type="button" data-keyboard-result={label === "Ver ficha" || undefined} onClick={action} className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border-r border-zinc-800/80 px-1 text-[11px] font-bold last:border-r-0 ${danger ? "text-red-300" : "text-[var(--brand-text)]"}`}>{icon}<span className="whitespace-normal leading-tight">{label}</span></button>;
}

function StudentFormSections({ form, setForm, schedules }: { form: StudentFormValue; setForm: (form: StudentFormValue) => void; schedules: EnrollmentSchedule[] }) {
    const [target, setTarget] = useState<Element | null>(null);
    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            const formElement = document.querySelector<HTMLFormElement>(".fixed.inset-0 form.max-w-3xl");
            setTarget(formElement?.children.item(1) ?? null);
        });
        return () => cancelAnimationFrame(frame);
    }, []);
    if (!target)
        return null;
    return createPortal(<section className="mt-5 border-t border-zinc-800 pt-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--foreground-muted)]">Secciones de la ficha</p><div className="grid grid-cols-2 gap-2 sm:flex"><EnrollmentDatesEditor form={form} setForm={setForm}/><StudentStatusEditor form={form} setForm={setForm}/><ScheduleMultiPicker form={form} setForm={setForm} schedules={schedules}/></div></section>, target);
}

function StudentStatusEditor({ form, setForm }: { form: StudentFormValue; setForm: (form: StudentFormValue) => void }) {
    return <label className="text-xs text-[var(--foreground-muted)]">Estado histórico<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as StudentStatus })} className={`${inputClass} mt-1`}><option value="activo">Activo</option><option value="suspendido">Suspendido</option><option value="inactivo">Baja</option></select></label>;
}

function EnrollmentDatesEditor({ form, setForm }: { form: StudentFormValue; setForm: (form: StudentFormValue) => void }) {
    const [open, setOpen] = useState(false);
    return <>
      <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold sm:w-auto ${open ? "border-yellow-400 bg-yellow-400 text-zinc-950" : "border-zinc-700 bg-zinc-950 text-zinc-300"}`}>Fechas</button>
      {open && <div role="presentation" onPointerDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }} className="fixed inset-0 z-[70] flex items-end bg-black/75 sm:items-center sm:justify-center sm:p-4">
        <KeyboardDialog as="section" onClose={() => setOpen(false)} priority={85} role="dialog" aria-modal="true" aria-labelledby="student-dates-title" className="w-full rounded-t-3xl border border-zinc-700 bg-zinc-900 p-4 text-white sm:max-w-md sm:rounded-2xl">
          <div className="flex items-start justify-between gap-3"><div><h3 id="student-dates-title" className="font-bold">Ingreso y vencimiento</h3><p className="mt-1 text-xs text-[var(--foreground-muted)]">Son datos independientes.</p></div><button type="button" onClick={() => setOpen(false)} className="text-sm text-[var(--foreground-muted)]">Cerrar</button></div>
          <div className="mt-4 space-y-4">
            <label className="block text-sm">Fecha de ingreso<input required type="date" value={form.joinedAt} onChange={(event) => setForm({ ...form, joinedAt: event.target.value })} className={`${inputClass} mt-1`}/><span className="mt-1 block text-xs text-[var(--foreground-muted)]">Se conserva como fecha histórica del cliente.</span></label>
            <label className="block text-sm">Próximo vencimiento<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} className={`${inputClass} mt-1`}/><span className="mt-1 block text-xs text-[var(--foreground-muted)]">Se actualiza con los pagos, sin modificar el ingreso.</span></label>
            <button type="button" disabled={!form.joinedAt} onClick={() => setForm({ ...form, dueDate: nextMonthlyDate(form.joinedAt) })} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-[var(--brand-text)] disabled:opacity-40">Calcular un mes después</button>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="mt-5 w-full rounded-xl bg-yellow-400 px-4 py-3 font-bold text-zinc-950">Confirmar fechas</button>
        </KeyboardDialog>
      </div>}
    </>;
}

function ScheduleMultiPicker({ form, setForm, schedules }: { form: StudentFormValue; setForm: (form: StudentFormValue) => void; schedules: EnrollmentSchedule[] }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    useEffect(() => {
        if (form.scheduleId && !form.scheduleIds.includes(form.scheduleId))
            setForm({ ...form, scheduleIds: [...form.scheduleIds, form.scheduleId] });
    }, [form, setForm]);
    const visible = schedules.filter((schedule) => schedule.label.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")) && (schedule.active || form.scheduleIds.includes(schedule.id)));
    function toggle(id: string) {
        if (form.scheduleIds.includes(id) && !window.confirm("¿Quitar este horario? Dejará de aplicarse a futuro y se conservarán las asistencias anteriores."))
            return;
        const scheduleIds = form.scheduleIds.includes(id) ? form.scheduleIds.filter((item) => item !== id) : [...form.scheduleIds, id];
        setForm({ ...form, scheduleIds, scheduleId: scheduleIds[0] ?? "" });
    }
    const { attachRoot, attachList, attachInput, ...navigation } = useComboboxNavigation({ items: visible, itemKey: schedule => schedule.id, queryKey: query, onSelect: schedule => toggle(schedule.id), isDisabled: schedule => !schedule.active && !form.scheduleIds.includes(schedule.id), initialOpen: true, closeOnSelect: false });
    return <div className="min-w-0">
      <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={`min-h-11 w-full rounded-lg border px-3 py-2 text-sm font-semibold sm:w-auto ${open ? "border-[var(--bm-accent)] bg-[var(--bm-accent)] text-[var(--bm-accent-contrast)]" : "border-[var(--border-soft)] bg-[var(--surface)] text-[var(--foreground)]"}`}>Horarios ({form.scheduleIds.length})</button>
      {open && <div className="fixed inset-0 z-[70] flex items-end bg-black/75 sm:items-center sm:justify-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget)
                setOpen(false); }}>
        <KeyboardDialog as="section" onClose={() => setOpen(false)} priority={85} aria-label="Horarios semanales" className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[var(--foreground)] sm:max-w-lg sm:rounded-2xl">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">Horarios semanales</h3><p className="mt-1 text-xs text-[var(--foreground-muted)]">Seleccioná ninguno, uno o varios horarios.</p></div><button type="button" onClick={() => setOpen(false)} className="text-sm text-[var(--foreground-muted)]">Cerrar</button></div>
          <input ref={attachInput} {...navigation.inputProps} type="search" value={query} onChange={(event) => { setQuery(event.target.value); navigation.changed(); }} placeholder="Buscar por día, hora o clase" className={`${inputClass} mt-4`}/>
          <div ref={attachRoot} {...navigation.rootProps}>{navigation.open && <div ref={attachList} {...navigation.listProps} aria-label="Horarios disponibles" aria-multiselectable="true" className="mt-3 max-h-72 space-y-2 overflow-y-auto">{visible.map((schedule) => <button type="button" key={schedule.id} {...navigation.optionProps(schedule)} role="option" aria-selected={form.scheduleIds.includes(schedule.id)} className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left ${form.scheduleIds.includes(schedule.id) ? "border-[var(--bm-accent)] bg-[color-mix(in_srgb,var(--bm-accent)_8%,var(--surface))]" : "border-[var(--border-soft)] bg-[var(--surface)]"}`}><span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded border border-[var(--border-soft)] text-[var(--brand-text)]">{form.scheduleIds.includes(schedule.id) ? "✓" : ""}</span><span className="min-w-0 flex-1 text-sm">{schedule.label}<span className="block text-xs text-[var(--foreground-muted)]">{schedule.capacity === null ? "Sin cupo máximo" : `${schedule.assigned}/${schedule.capacity} asignados`}</span></span></button>)}</div>}</div>
          {!visible.length && <p className="mt-3 rounded-xl bg-zinc-950 p-4 text-center text-sm text-[var(--foreground-muted)]">No se encontraron horarios.</p>}
          <label className="mt-4 block text-sm">Horario flexible <span className="text-xs text-[var(--foreground-muted)]">(solo informativo)</span><input value={form.flexibleSchedule} onChange={(event) => setForm({ ...form, flexibleSchedule: event.target.value })} placeholder="Ej. Turno tarde o 18:00" className={`${inputClass} mt-1`}/><span className="mt-1 block text-xs text-[var(--foreground-muted)]">No genera clases ni asistencias automáticamente.</span></label>
          <button type="button" onClick={() => setOpen(false)} className="mt-4 w-full rounded-xl bg-[var(--bm-accent)] px-4 py-3 font-bold text-[var(--bm-accent-contrast)]">Confirmar horarios</button>
        </KeyboardDialog>
      </div>}
    </div>;
}

function StudentForm({ form, setForm, options, error, notice, close, submit, editing, student, initialSection, saving }: {
    form: StudentFormValue;
    setForm: (form: StudentFormValue) => void;
    options: EnrollmentOptions;
    error: string;
    notice: string;
    close: () => void;
    submit: (event: FormEvent<HTMLFormElement>) => void;
    editing: boolean;
    student: Student | null;
    initialSection: "payment" | null;
    saving: boolean;
}) {
    if (editing && student) return <StudentEditForm form={form} setForm={setForm} options={options} student={student} initialSection={initialSection} error={error} close={close} submit={submit} saving={saving}/>;
    function set<K extends keyof StudentFormValue>(key: K, value: StudentFormValue[K]) { setForm({ ...form, [key]: value }); }
    function choosePlan(value: string) { setForm({ ...form, ...selectedStudentPlanFormValue(value, options.plans) }); }
    function chooseStart(value: string) { setForm({ ...form, joinedAt: value }); }
    const selectedPlan = options.plans.find((plan) => plan.selectionKey === form.selectionKey);
    return <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-2 sm:p-4"><KeyboardDialog as="form" onClose={close} dismissible={!saving} aria-label={editing ? "Editar cliente" : "Nuevo cliente"} onSubmit={submit} className="mx-auto my-2 w-full max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900 text-white shadow-2xl sm:my-8"><div className="flex items-start justify-between border-b border-zinc-800 p-4 sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--brand-text)]">{editing ? "Ficha completa" : "Alta rápida"}</p><h2 className="mt-1 text-xl font-bold">{editing ? "Editar cliente" : "Nuevo cliente"}</h2><p className="mt-1 text-xs text-[var(--foreground-muted)]">{editing ? "Actualizá los datos personales y deportivos." : "Solo los datos esenciales. El resto se completa después."}</p></div><button type="button" onClick={close} disabled={saving} className="rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-zinc-800">Cerrar</button></div><div className="p-4 sm:p-6">{error && <p role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}{notice && <p className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">{notice}</p>}<ServiceTypeSelector value={form.serviceType} setValue={(value) => set("serviceType", value)} /><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-sm">Nombre *<input autoFocus required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} className={`${inputClass} mt-1`}/></label><label className="text-sm">Apellido *<input required value={form.lastName} onChange={(event) => set("lastName", event.target.value)} className={`${inputClass} mt-1`}/></label><label className="text-sm">Tipo de cliente<select value={form.studentType} onChange={(event) => set("studentType", event.target.value as StudentType)} className={`${inputClass} mt-1`}>{STUDENT_TYPES.map((studentType) => <option key={studentType} value={studentType}>{studentType}</option>)}</select></label><label className="text-sm">Teléfono{form.studentType !== "Kids" ? " *" : ""}<input required={form.studentType !== "Kids"} type="tel" inputMode="tel" value={form.phone} onChange={(event) => set("phone", event.target.value)} placeholder={form.studentType === "Kids" ? "Opcional para Kids" : "Ej. 11 5555-1234"} className={`${inputClass} mt-1`}/></label><label className="text-sm">Altura (cm)<input type="number" inputMode="numeric" min="50" max="300" step="1" value={form.height || ""} onChange={(event) => set("height", Number(event.target.value))} className={`${inputClass} mt-1`} placeholder="Ej. 166"/></label>{form.studentType === "Kids" && <div className="sm:col-span-2 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3"><p className="text-sm font-semibold text-[var(--brand-text)]">Contacto responsable</p><div className="mt-3 grid gap-3 sm:grid-cols-3"><label className="text-sm">Nombre<input value={form.responsibleName ?? ""} onChange={(event) => set("responsibleName", event.target.value)} className={`${inputClass} mt-1`} placeholder="Ej. Ana Pérez"/></label><label className="text-sm">Teléfono<input value={form.responsiblePhone ?? ""} onChange={(event) => set("responsiblePhone", event.target.value)} className={`${inputClass} mt-1`} placeholder="Ej. 11 5555-1234"/></label><label className="text-sm">Vínculo<select value={form.responsibleRelation ?? ""} onChange={(event) => set("responsibleRelation", event.target.value)} className={`${inputClass} mt-1`}><option value="">Seleccioná</option><option value="Madre">Madre</option><option value="Padre">Padre</option><option value="Tutor">Tutor</option><option value="Otro">Otro</option></select></label></div></div>}<label className="text-sm">Plan mensual *<select required value={form.selectionKey} onChange={(event) => choosePlan(event.target.value)} className={`${inputClass} mt-1`}><option value="">Seleccioná un plan mensual</option>{options.plans.map((plan) => <option key={plan.selectionKey} value={plan.selectionKey}>{plan.name} · {money(plan.price)}</option>)}</select>{selectedPlan && !selectedPlan.configured && <span className="mt-1 block text-xs text-[var(--brand-text)]">Precio todavía en $0. Configuralo en Configuración.</span>}</label><label className="text-sm">Estado *<select value={form.status} onChange={(event) => set("status", event.target.value as StudentStatus)} className={`${inputClass} mt-1`}><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label><label className="text-sm">Fecha de inicio *<input required type="date" value={form.joinedAt} onChange={(event) => chooseStart(event.target.value)} className={`${inputClass} mt-1`}/></label><label className="text-sm">Horario o grupo <span className="text-xs text-[var(--foreground-muted)]">(opcional)</span><select value={form.scheduleId} onChange={(event) => set("scheduleId", event.target.value)} className={`${inputClass} mt-1`}>{options.schedules.map((schedule) => <option key={schedule.id} value={schedule.id}>{schedule.label}</option>)}</select></label><div className="rounded-xl bg-zinc-950 p-3"><p className="text-xs text-[var(--foreground-muted)]">Importe automático</p><p className="mt-1 font-bold text-[var(--brand-text)]">{money(form.monthlyFee)}</p></div>{editing ? <><div className="rounded-xl bg-zinc-950 p-3"><p className="text-xs text-[var(--foreground-muted)]">Primer vencimiento</p><p className="mt-1 font-bold">{form.firstDueDate ? showDate(form.firstDueDate) : "Sin definir"}</p></div><div className="rounded-xl bg-zinc-950 p-3"><p className="text-xs text-[var(--foreground-muted)]">Próximo vencimiento</p><p className="mt-1 font-bold">{form.dueDate ? showDate(form.dueDate) : "Sin definir"}</p></div></> : <label className="text-sm">Primer vencimiento <span className="text-xs text-[var(--foreground-muted)]">(opcional)</span><input type="date" value={form.dueDate} onChange={(event) => set("dueDate", event.target.value)} className={`${inputClass} mt-1`}/><span className="mt-1 block text-xs text-[var(--foreground-muted)]">Fecha inicial del plan. Si no la configurás, queda sin definir.</span></label>}</div>
        {editing && <section className="mt-6 border-t border-zinc-800 pt-5"><h3 className="font-semibold">Datos complementarios</h3><p className="mt-1 text-xs text-[var(--foreground-muted)]">Todos estos campos son opcionales.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><label className="text-sm">Correo<input type="email" value={form.email} onChange={(event) => set("email", event.target.value)} className={`${inputClass} mt-1`}/></label><label className="text-sm">Fecha de nacimiento<input type="date" value={form.birthDate} onChange={(event) => set("birthDate", event.target.value)} className={`${inputClass} mt-1`}/></label><label className="text-sm">Objetivo<input value={form.goal} onChange={(event) => set("goal", event.target.value)} placeholder="Ej. Ganar fuerza" className={`${inputClass} mt-1`}/></label><label className="text-sm">Peso (kg)<input type="number" min="0" max="500" step="0.1" value={form.weight || ""} onChange={(event) => set("weight", Number(event.target.value))} className={`${inputClass} mt-1`}/></label><div><p className="text-sm">IMC automático</p><div className={`${inputClass} mt-1 border-yellow-400/50 text-[var(--brand-text)]`}>{bmi(form.weight, form.height)}</div></div></div><label className="mt-4 block text-sm">Observaciones<textarea value={form.notes} onChange={(event) => set("notes", event.target.value)} rows={3} className={`${inputClass} mt-1`}/></label></section>}
      </div><div className="flex flex-col-reverse gap-3 bg-zinc-900 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 sm:sticky sm:bottom-0 sm:flex-row sm:justify-end sm:gap-2 sm:border-t sm:border-zinc-800 sm:p-5"><button type="button" onClick={close} disabled={saving} className="bm-button bm-button-secondary rounded-xl border border-zinc-700 px-5 py-3 font-semibold text-zinc-300">Cancelar</button>{!editing && <button type="submit" name="saveAction" value="another" disabled={saving} className="bm-button bm-button-secondary rounded-xl border border-yellow-400/50 px-5 py-3 font-bold text-[var(--brand-text)] disabled:opacity-50">Guardar y agregar otro</button>}<button type="submit" name="saveAction" value="close" disabled={saving} className="bm-button bm-button-primary rounded-xl bg-yellow-400 px-5 py-3 font-bold text-zinc-950 disabled:opacity-50">{saving ? "Guardando…" : "Guardar"}</button></div></KeyboardDialog></div>;
}

type EditSectionKey = "personal" | "service" | "payment" | "physical" | "record";

function EditSection({ id, title, description, icon, active, toggle, children }: { id: EditSectionKey; title: string; description: string; icon: ReactNode; active: boolean; toggle: (id: EditSectionKey) => void; children: ReactNode }) {
    return <section className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] shadow-sm">
      <button type="button" aria-expanded={active} aria-controls={`edit-student-${id}`} onClick={() => toggle(id)} className="flex min-h-20 w-full items-center gap-4 p-4 text-left sm:p-5"><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center text-[var(--brand-text)]">{icon}</span><span className="min-w-0 flex-1"><strong className="block text-base font-bold text-[var(--foreground)] sm:text-lg">{title}</strong><span className="mt-0.5 block text-xs leading-snug text-[var(--foreground-muted)] sm:text-sm">{description}</span></span><span aria-hidden="true" className={`shrink-0 text-2xl leading-none text-[var(--brand-text)] transition-transform ${active ? "rotate-180" : ""}`}>⌄</span></button>
      {active && <div id={`edit-student-${id}`} className="grid gap-4 border-t border-[var(--border-soft)] p-4 sm:grid-cols-2 sm:p-5">{children}</div>}
    </section>;
}

function StudentEditForm({ form, setForm, options, student, initialSection, error, close, submit, saving }: { form: StudentFormValue; setForm: (form: StudentFormValue) => void; options: EnrollmentOptions; student: Student; initialSection: "payment" | null; error: string; close: () => void; submit: (event: FormEvent<HTMLFormElement>) => void; saving: boolean }) {
    const [activeSection, setActiveSection] = useState<EditSectionKey | null>(initialSection);
    const [lastPayment, setLastPayment] = useState<Payment | null | undefined>(undefined);
    const [keyboardInset, setKeyboardInset] = useState(0);
    const dirty = JSON.stringify(form) !== JSON.stringify(editValue(student, options));
    const selectedPlan = options.plans.find((item) => item.selectionKey === form.selectionKey);
    const name = `${form.firstName} ${form.lastName}`.trim();
    const initials = `${form.firstName.charAt(0)}${form.lastName.charAt(0)}`.toLocaleUpperCase("es") || "?";
    function set<K extends keyof StudentFormValue>(key: K, value: StudentFormValue[K]) { setForm({ ...form, [key]: value }); }
    useEffect(() => {
        const controller = new AbortController();
        fetch(`/api/pagos?studentId=${encodeURIComponent(student.id)}`, { cache: "no-store", signal: controller.signal })
            .then(async (response) => response.ok ? response.json() as Promise<Payment[]> : Promise.reject(new Error("payments")))
            .then((payments) => setLastPayment(payments.find((item) => item.status === "pagado" && !item.voidedAt) ?? null))
            .catch(() => { if (!controller.signal.aborted) setLastPayment(null); });
        return () => controller.abort();
    }, [student.id]);
    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;
        const update = () => { const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop); setKeyboardInset(inset > 120 ? inset : 0); };
        update(); viewport.addEventListener("resize", update); viewport.addEventListener("scroll", update);
        return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
    }, []);
    useEffect(() => {
        if (!dirty) return;
        const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);
    useEffect(() => {
        const guardNavigation = (event: MouseEvent) => {
            if (!(event.target instanceof Element) || !event.target.closest("[data-trainer-bottom-nav] a")) return;
            if (saving || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos y salir?"))) {
                event.preventDefault(); event.stopPropagation();
            }
        };
        document.addEventListener("click", guardNavigation, true);
        return () => document.removeEventListener("click", guardNavigation, true);
    }, [dirty, saving]);
    useEffect(() => {
        if (!error) return;
        if (/nombre|apellido|teléfono|correo/i.test(error)) setActiveSection("personal");
        else if (/plan|servicio|horario/i.test(error)) setActiveSection("service");
        else if (/fecha|vencimiento|pago|importe/i.test(error)) setActiveSection("payment");
    }, [error]);
    return <div className="student-edit-overlay fixed inset-x-0 top-0 z-[90] bg-black/85 p-0 sm:p-4" style={keyboardInset ? { bottom: keyboardInset } : undefined}><KeyboardDialog as="form" onClose={close} dismissible={!saving} aria-label="Editar cliente" onSubmit={submit} className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)] shadow-2xl sm:rounded-3xl sm:border sm:border-[var(--border-soft)]">
      <header className="flex shrink-0 items-center gap-3 border-b border-[var(--border-soft)] px-4 py-3 sm:px-6"><button type="button" onClick={close} disabled={saving} aria-label="Volver" className="grid size-10 shrink-0 place-items-center rounded-xl text-2xl hover:bg-[var(--surface-elevated)]">←</button><div className="min-w-0"><h2 className="text-xl font-black sm:text-2xl">Editar cliente</h2><p className="text-xs text-[var(--foreground-muted)] sm:text-sm">Actualizá los datos personales y deportivos.</p></div></header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
        <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-4 sm:p-5"><div className="flex min-w-0 items-center gap-3"><div className="grid size-16 shrink-0 place-items-center rounded-full border border-[var(--border-soft)] bg-[var(--surface)] text-xl font-black text-[var(--brand-text)]">{initials}</div><div className="min-w-0 flex-1"><h3 className="truncate text-lg font-black sm:text-xl">{name || "Cliente"}</h3><p className="mt-1 text-xs text-[var(--foreground-muted)]">{studentServiceLabel(form.serviceType)} · {selectedPlan?.frequencyDays ? `${selectedPlan.frequencyDays} días por semana` : form.plan || "Sin plan"}</p></div><span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${form.status === "activo" ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-500" : "border-[var(--border-soft)] text-[var(--foreground-muted)]"}`}>{form.status === "activo" ? "Activo" : form.status === "inactivo" ? "Inactivo" : "Suspendido"}</span></div><div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border-soft)] pt-4"><EditSummary icon={<BmCalendarIcon size={18}/>} label="Próximo vencimiento" value={showDate(form.dueDate)}/><EditSummary icon={<BmPaymentIcon size={18}/>} label="Último pago" value={lastPayment === undefined ? "Consultando…" : lastPayment ? showDate(lastPayment.paidDate) : "Sin pagos"}/><EditSummary icon={<BmWorkoutIcon size={18}/>} label="Plan / Importe" value={`${form.plan || "Sin plan"} · ${money(form.monthlyFee)}`}/></div></section>
        {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-500">{error}</p>}
        <EditSection id="personal" title="Datos personales" description="Nombre, apellido, contacto y fecha de nacimiento." icon={<BmUserIcon size={27}/>} active={activeSection === "personal"} toggle={(id) => setActiveSection(activeSection === id ? null : id)}>
          <EditField label="Nombre *"><input required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} className={inputClass}/></EditField><EditField label="Apellido *"><input required value={form.lastName} onChange={(event) => set("lastName", event.target.value)} className={inputClass}/></EditField><EditField label="Tipo de cliente"><select value={form.studentType} onChange={(event) => set("studentType", event.target.value as StudentType)} className={inputClass}>{STUDENT_TYPES.map((value) => <option key={value} value={value}>{value}</option>)}</select></EditField><EditField label={`Teléfono${form.studentType === "Kids" ? "" : " *"}`}><input type="tel" required={form.studentType !== "Kids"} value={form.phone} onChange={(event) => set("phone", event.target.value)} className={inputClass}/></EditField><EditField label="Correo"><input type="email" value={form.email} onChange={(event) => set("email", event.target.value)} className={inputClass}/></EditField><EditField label="Fecha de nacimiento"><input type="date" value={form.birthDate} onChange={(event) => set("birthDate", event.target.value)} className={inputClass}/></EditField>{form.studentType === "Kids" && <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3"><EditField label="Responsable"><input value={form.responsibleName ?? ""} onChange={(event) => set("responsibleName", event.target.value)} className={inputClass}/></EditField><EditField label="Teléfono responsable"><input type="tel" value={form.responsiblePhone ?? ""} onChange={(event) => set("responsiblePhone", event.target.value)} className={inputClass}/></EditField><EditField label="Vínculo"><select value={form.responsibleRelation ?? ""} onChange={(event) => set("responsibleRelation", event.target.value)} className={inputClass}><option value="">Seleccioná</option>{["Madre", "Padre", "Tutor", "Otro"].map((value) => <option key={value}>{value}</option>)}</select></EditField></div>}
        </EditSection>
        <EditSection id="service" title="Servicio y plan" description="Tipo de servicio, plan mensual, estado y horario." icon={<BmWorkoutIcon size={27}/>} active={activeSection === "service"} toggle={(id) => setActiveSection(activeSection === id ? null : id)}>
          <div className="sm:col-span-2"><ServiceTypeSelector value={form.serviceType} setValue={(value) => set("serviceType", value)}/></div><EditField label="Plan mensual *"><select required value={form.selectionKey} onChange={(event) => setForm({ ...form, ...selectedStudentPlanFormValue(event.target.value, options.plans) })} className={inputClass}><option value="">Seleccioná un plan</option>{options.plans.map((item) => <option key={item.selectionKey} value={item.selectionKey}>{item.name} · {money(item.price)}</option>)}</select></EditField><EditField label="Estado"><select value={form.status} onChange={(event) => set("status", event.target.value as StudentStatus)} className={inputClass}><option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="suspendido">Suspendido (histórico)</option></select></EditField><div className="sm:col-span-2"><ScheduleMultiPicker form={form} setForm={setForm} schedules={options.schedules}/></div>{form.scheduleIds.length > 1 && <EditField label="Horario principal"><select value={form.scheduleId} onChange={(event) => { const id = event.target.value; setForm({ ...form, scheduleId: id, scheduleIds: [id, ...form.scheduleIds.filter((item) => item !== id)] }); }} className={inputClass}>{form.scheduleIds.map((id) => <option key={id} value={id}>{options.schedules.find((schedule) => schedule.id === id)?.label ?? id}</option>)}</select></EditField>}
        </EditSection>
        <EditSection id="payment" title="Pago y vencimientos" description="Importe, fechas y gestión de pagos." icon={<BmPaymentIcon size={27}/>} active={activeSection === "payment"} toggle={(id) => setActiveSection(activeSection === id ? null : id)}>
          <EditField label="Importe del plan"><div className={`${inputClass} font-bold text-[var(--brand-text)]`}>{money(form.monthlyFee)}</div></EditField><EditField label="Fecha de ingreso *"><input required type="date" value={form.joinedAt} onChange={(event) => set("joinedAt", event.target.value)} className={inputClass}/></EditField><EditField label="Primer vencimiento"><div className={inputClass}>{showDate(form.firstDueDate ?? "")}</div></EditField><EditField label="Próximo vencimiento"><input type="date" value={form.dueDate} onChange={(event) => set("dueDate", event.target.value)} className={inputClass}/></EditField><button type="button" disabled={!form.joinedAt} onClick={() => set("dueDate", nextMonthlyDate(form.joinedAt))} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-3 text-sm font-semibold text-[var(--brand-text)] disabled:opacity-50">Calcular un mes después</button><div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-soft)] p-3 text-sm"><span>Último pago: {lastPayment === undefined ? "Consultando…" : lastPayment ? `${showDate(lastPayment.paidDate)} · ${money(lastPayment.amount)}` : "Sin pagos"}</span></div><Link href={`/pagos?accion=nuevo&studentId=${encodeURIComponent(student.id)}`} onClick={(event) => { if (dirty && !window.confirm("Hay cambios sin guardar. ¿Salir para registrar un pago?")) event.preventDefault(); }} className="flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-soft)] px-4 text-sm font-bold text-[var(--brand-text)] sm:col-span-2">Registrar pago →</Link>
        </EditSection>
        <EditSection id="physical" title="Datos físicos y objetivo" description="Altura, peso, IMC, objetivo y observaciones." icon={<BmMeasurementsIcon size={27}/>} active={activeSection === "physical"} toggle={(id) => setActiveSection(activeSection === id ? null : id)}>
          <EditField label="Altura (cm)"><input type="number" inputMode="numeric" min="50" max="300" step="1" value={form.height || ""} onChange={(event) => set("height", Number(event.target.value))} className={inputClass}/></EditField><EditField label="Peso (kg)"><input type="number" inputMode="decimal" min="0" max="500" step="0.1" value={form.weight || ""} onChange={(event) => set("weight", Number(event.target.value))} className={inputClass}/></EditField><EditField label="IMC automático"><div className={`${inputClass} font-bold text-[var(--brand-text)]`}>{bmi(form.weight, form.height)}</div></EditField><EditField label="Objetivo"><input value={form.goal} onChange={(event) => set("goal", event.target.value)} className={inputClass}/></EditField><EditField label="Observaciones" wide><textarea rows={4} value={form.notes} onChange={(event) => set("notes", event.target.value)} className={inputClass}/></EditField>
        </EditSection>
        <EditSection id="record" title="Secciones de la ficha" description="Fechas, horarios y estado histórico." icon={<BmClassesIcon size={27}/>} active={activeSection === "record"} toggle={(id) => setActiveSection(activeSection === id ? null : id)}>
          <p className="text-sm text-[var(--foreground-muted)] sm:col-span-2">Ingreso original: {showDate(student.joinedAt)} · Estado actual: {form.status}. Las asistencias y pagos anteriores se conservan.</p><button type="button" onClick={() => setActiveSection("payment")} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-3 text-left text-sm text-[var(--brand-text)]">Editar fechas y vencimientos →</button><button type="button" onClick={() => setActiveSection("service")} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-3 text-left text-sm text-[var(--brand-text)]">Editar horarios y estado →</button>
        </EditSection>
      </div>
      <footer className="shrink-0 border-t border-[var(--border-soft)] bg-[var(--background)] px-4 pb-3 pt-3 sm:px-6"><button type="submit" disabled={saving || !dirty} className="min-h-12 w-full rounded-xl bg-[var(--bm-accent)] px-5 text-base font-black text-[var(--bm-accent-contrast)] disabled:opacity-50">{saving ? "Guardando…" : "Guardar cambios"}</button></footer>
    </KeyboardDialog></div>;
}

function EditField({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
    return <label className={`min-w-0 text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}><span className="mb-1.5 block">{label}</span>{children}</label>;
}

function EditSummary({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
    return <div className="min-w-0"><div className="mb-1 text-[var(--brand-text)]">{icon}</div><p className="text-[10px] leading-tight text-[var(--foreground-muted)] sm:text-xs">{label}</p><p className="mt-1 break-words text-xs font-bold leading-tight sm:text-sm">{value}</p></div>;
}
function ServiceTypeSelector({ value, setValue }: { value: StudentServiceType; setValue: (value: StudentServiceType) => void }) {
    return <fieldset><legend className="text-sm font-semibold">Tipo de servicio *</legend><div className="mt-2 grid gap-2 sm:grid-cols-3">{STUDENT_SERVICE_OPTIONS.map((option) => <label key={option.value} className={`cursor-pointer rounded-xl border p-3 transition ${value === option.value ? "border-[var(--bm-accent)] bg-[color-mix(in_srgb,var(--bm-accent)_8%,var(--surface))]" : "border-[var(--border-soft)] bg-[var(--surface)]"}`}><span className="flex items-center gap-2"><input required type="radio" name="serviceType" value={option.value} checked={value === option.value} onChange={() => setValue(option.value)} className="accent-[var(--bm-accent)]"/><span className="font-bold text-[var(--foreground)]">{option.label}</span></span><span className="mt-2 block text-xs leading-relaxed text-[var(--foreground-muted)]">{option.description}</span></label>)}</div></fieldset>;
}

function ServiceBadge({ value }: { value: StudentServiceType }) {
    const styles = value === "PERSONALIZED"
        ? "border-violet-400/25 bg-violet-400/10 text-violet-200"
        : value === "MIXED"
          ? "border-yellow-300/30 bg-yellow-400/10 text-[var(--brand-text)]"
          : "border-zinc-600 bg-zinc-800 text-zinc-300";
    return <span data-service={value} className={`${visual.serviceBadge} inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${styles}`}>{studentServiceLabel(value)}</span>;
}

function RankingParticipation({ student, onChange }: { student: Student; onChange: (participating: boolean) => void }) {
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    async function save(rankingParticipation: boolean) {
        setSaving(true);
        setMessage("");
        try {
            const response = await fetch(`/api/alumnos/${encodeURIComponent(student.id)}/ranking-participation`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rankingParticipation }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            onChange(result.rankingParticipation);
            setMessage("Preferencia guardada.");
        } catch {
            setMessage("No se pudo guardar la preferencia. Volvé a intentarlo.");
        } finally {
            setSaving(false);
        }
    }
    return <div className="mt-5 space-y-1 text-sm">
        <label className="inline-flex min-h-11 items-center gap-2">
            <input type="checkbox" className="accent-yellow-400" checked={student.rankingParticipation !== false} disabled={saving} onChange={(event) => void save(event.target.checked)} />
            Participa en el ranking
        </label>
        <p className="text-[var(--foreground-muted)]">Sus puntos y logros se conservan aunque no participe.</p>
        <p role="status">{saving ? "Guardando…" : message}</p>
    </div>;
}

function StudentDetail({ item, attendanceReturnTo, focus, close, edit, onRankingChange }: {
    attendanceReturnTo: string;
    item: Student;
    focus: StudentNotificationFocus | null;
    close: () => void;
    edit: () => void;
    onRankingChange: (participating: boolean) => void;
}) {
    const [weightRevision, setWeightRevision] = useState(0);
    useEffect(() => {
        if (!focus || focus.section === "records" || focus.section === "routines")
            return;
        const timer = window.setTimeout(() => document.getElementById(`student-section-${focus.section}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
        return () => window.clearTimeout(timer);
    }, [focus]);
    return <div className={visual.profileOverlay}>
        <KeyboardDialog as="section" onClose={close} aria-label={`Ficha de ${item.firstName} ${item.lastName}`} className={visual.profile}>
            <div className={visual.profileHeading}>
                <div className={visual.identity}>
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold">{item.firstName} {item.lastName}</h2>
                        <ServiceBadge value={item.serviceType}/>
                    </div>
                    <p className="mt-1 text-sm text-[var(--foreground-muted)]">{item.plan} · {item.status}</p>
                </div>
                <button onClick={close} className="text-[var(--foreground-muted)]">Cerrar</button>
            </div>
            <div id="student-section-attendance"><StudentQuickPanels student={item} attendanceReturnTo={attendanceReturnTo} initialPanel={focus?.section === "attendance" ? "attendance" : null}/></div>
            <dl className={visual.details}>
                <Detail label="Tipo de cliente" value={item.studentType}/>
                <Detail label="Servicio" value={studentServiceLabel(item.serviceType)}/>
                <Detail label="Último peso" value={<StudentLatestWeight studentId={item.id} profileWeight={item.weight} revision={weightRevision}/>}/>
                <Detail label="Objetivo" value={item.goal || "No definido"}/>
                <Detail label="Cuota" value={money(item.monthlyFee)}/>
                <Detail label="Contacto" value={item.studentType === "Kids" ? item.responsiblePhone || item.phone || "Sin teléfono" : item.phone || "Sin teléfono"}/>
                {item.studentType === "Kids" && <Detail label="Responsable" value={[item.responsibleName, item.responsibleRelation].filter(Boolean).join(" · ") || "No definido"}/>}
                <Detail label="Vencimiento" value={showDate(item.dueDate)}/>
                <Detail label="Fecha de inicio" value={showDate(item.joinedAt)}/>
                <Detail label="Horario principal" value={item.scheduleLabel ?? "Sin horario principal"} wide/>
            </dl>
            <RankingParticipation key={item.id} student={item} onChange={onRankingChange} />
            <StudentHealthObservations student={item}/>
            {item.serviceType !== "CLASSES" && <StudentEvaluations student={item} onMeasurementsChange={() => setWeightRevision(value => value + 1)}/>}
            {focus?.section === "achievements" && <section id="student-section-achievements" className="mt-5 scroll-mt-24 rounded-xl border border-yellow-300/50 bg-yellow-400/10 p-4 shadow-[0_0_24px_rgba(250,204,21,.08)]"><p className="text-xs font-bold uppercase tracking-wide text-[var(--brand-text)]">Logros</p><h3 className="mt-1 font-bold">Logro relacionado con la notificación</h3><p className="mt-1 text-sm text-zinc-300">La ficha corresponde a {item.firstName} {item.lastName}. {focus.entityId ? "El logro relacionado fue localizado desde su identificador histórico." : "La notificación no conserva un identificador de logro específico."}</p></section>}

            <AdminQuickLogSummary studentId={item.id} focusSection={focus?.section === "records" || focus?.section === "routines" ? focus.section : null} focusEntityId={focus?.entityId ?? null}/>
            <AdminNutritionSummary studentId={item.id}/>
            <StudentAccessControls studentId={item.id}/>
            <div className={visual.profileActions}>
                <button onClick={edit} className="bm-button bm-button-primary rounded-lg bg-yellow-400 px-3 py-2 text-sm font-bold text-zinc-950">Completar o editar ficha</button>
                {item.serviceType !== "CLASSES" && <Link href="/evaluaciones" className="bm-button bm-button-secondary rounded-lg border border-zinc-700 px-3 py-2 text-sm text-[var(--brand-text)]">Ver evaluaciones anteriores</Link>}
            </div>
        </KeyboardDialog>
    </div>;
}
const detailIcons = { "Tipo de cliente": BmProfileIcon, Servicio: BmClassesIcon, "Último peso": BmMeasurementsIcon, Objetivo: BmTargetIcon, Cuota: BmPaymentIcon, Contacto: BmPhoneIcon, Responsable: BmUserIcon, Vencimiento: BmCalendarIcon, "Fecha de inicio": BmCalendarIcon, "Horario principal": BmTimerIcon };
function Detail({ label, value, wide = false }: {
    label: string;
    value: React.ReactNode;
    wide?: boolean;
}) { const Icon = detailIcons[label as keyof typeof detailIcons]; return <div className={wide ? "sm:col-span-2" : ""}><dt className="flex items-center gap-2 text-[var(--foreground-muted)]">{Icon && <Icon size={16} className="text-[var(--brand-text)]" />}{label}</dt><dd className="mt-1">{value}</dd></div>; }
