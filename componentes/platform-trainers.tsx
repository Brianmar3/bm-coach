"use client";
import { KeyboardTabs } from "@/componentes/keyboard-tabs";

import { KeyboardDialog } from "@/componentes/keyboard-dialog";


import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { inputClass } from "@/componentes/module-shell";
import { PlatformInvitations } from "@/componentes/platform-invitations";
import { Subscription, subscriptionBadge, subscriptionLabel, TrainerMembershipManager } from "@/componentes/trainer-membership-manager";

type TrainerCapacity = { plan: "FREE" | "STARTER" | "PRO" | "PREMIUM"; used: number; limit: number | null; reached: boolean; nearLimit: boolean };
type Trainer = { id: string; name: string; email: string; status: "ACTIVE" | "SUSPENDED"; createdAt: string; effectiveSubscriptionStatus: keyof typeof subscriptionLabel | null; commercialPhase: "TRIAL" | "GRACE" | "PAYMENT_PENDING" | "ACTIVE" | "SUSPENDED" | "CANCELLED" | null; trainerSubscription: Subscription | null; memberships: Array<{ workspace: { id: string; name: string; status: string; _count: { students: number }; studentCounts?: { total: number; active: number; inactive: number }; capacity: TrainerCapacity } }> };
type Invitation = { id: string; firstName: string; lastName: string; email: string; expiresAt: string; createdAt: string };
type Filter = "ALL" | keyof typeof subscriptionLabel | "EXPIRING";
const filters: Array<[Filter, string]> = [["ALL", "Todos"], ["ACTIVE", "Al día"], ["EXPIRING", "Próximos a vencer"], ["PAST_DUE", "Vencidos"], ["SUSPENDED", "Suspendidos"]];

function showDate(value: string | null | undefined) { return value ? new Date(value).toLocaleDateString("es-AR") : "—"; }
const commercialLabels = { TRIAL: "Prueba gratuita", GRACE: "En gracia", PAYMENT_PENDING: "Pago pendiente · suspender manualmente", ACTIVE: "Al día", SUSPENDED: "Suspendido", CANCELLED: "Cancelado" } as const;
function expiringSoon(trainer: Trainer) { const due = trainer.trainerSubscription?.nextDueAt; if (!due || trainer.effectiveSubscriptionStatus !== "ACTIVE") return false; const time = new Date(due).getTime(); return time >= Date.now() && time <= Date.now() + 7 * 86400000; }

export function PlatformTrainers({ initialInviteOpen = false, initialView = "accounts", initialFilter }: { initialInviteOpen?: boolean; initialView?: "accounts" | "invitations"; initialFilter?: string }) {
  const [data, setData] = useState<{ trainers: Trainer[]; invitations: Invitation[] }>({ trainers: [], invitations: [] });
  const [view, setView] = useState(initialView);
  const [invitationsVersion, setInvitationsVersion] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(initialInviteOpen);
  const [managing, setManaging] = useState<Trainer | null>(null);
  const [filter, setFilter] = useState<Filter>(initialFilter && [...filters.map(([value]) => value), "CANCELLED"].includes(initialFilter as Filter) ? initialFilter as Filter : "ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [membershipNotice, setMembershipNotice] = useState("");

  const requestVersion = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const version = ++requestVersion.current;
    const response = await fetch("/api/platform/trainers", { cache: "no-store", signal });
    if (!response.ok) throw new Error("No se pudo cargar entrenadores.");
    const result = await response.json() as { trainers: Trainer[]; invitations: Invitation[] };
    if (signal?.aborted || version !== requestVersion.current) return;
    setData(result);
    setManaging(current => current ? result.trainers.find(trainer => trainer.id === current.id) ?? null : null);
    setError("");
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const runRefresh = () => {
      void load(controller.signal).catch(cause => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No se pudo actualizar.");
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    };
    const refresh = () => {
      if (document.visibilityState !== "hidden" && !document.querySelector("[role=dialog]")) runRefresh();
    };
    runRefresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const interval = window.setInterval(refresh, 60_000);
    return () => { controller.abort(); window.clearInterval(interval); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [load]);

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es");
    return data.trainers.filter((trainer) => {
      const matchesFilter = filter === "ALL" || (filter === "EXPIRING" ? trainer.status === "ACTIVE" && expiringSoon(trainer) : filter === "SUSPENDED" ? trainer.status === "SUSPENDED" || trainer.effectiveSubscriptionStatus === "SUSPENDED" : trainer.status === "ACTIVE" && trainer.effectiveSubscriptionStatus === filter);
      const workspace = trainer.memberships[0]?.workspace;
      const matchesQuery = !term || [trainer.name, trainer.email, workspace?.name, trainer.trainerSubscription?.plan].some((value) => value?.toLocaleLowerCase("es").includes(term));
      return matchesFilter && matchesQuery;
    });
  }, [data.trainers, filter, query]);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (saving) return; setSaving(true); setError(""); setLink("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(["firstName", "lastName", "email", "phone", "brandName"].map((key) => [key, String(form.get(key) ?? "")]));
    try { const response = await fetch("/api/platform/trainers/invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const result = await response.json() as { error?: string; invitationUrl?: string }; if (!response.ok) throw new Error(result.error || "No se pudo crear la invitación."); setLink(result.invitationUrl || ""); setView("invitations"); setInvitationsVersion((value) => value + 1); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo crear la invitación."); }
    finally { setSaving(false); }
  }

  return <>
    <div className="mb-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-yellow-400">Administración de plataforma</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">Entrenadores</h1><p className="mt-1 hidden text-sm text-zinc-400 sm:block">Cuentas profesionales e invitaciones.</p></div>{view === "accounts" && <button onClick={() => { setInviteOpen(true); setLink(""); setError(""); }} className="min-h-11 shrink-0 rounded-lg bg-yellow-400 px-3 py-2 text-xs font-black text-zinc-950 sm:px-4 sm:text-sm">+ Invitar entrenador</button>}</div>
    <KeyboardTabs  role="tablist" aria-label="Secciones de entrenadores" className="mb-4 flex gap-2 border-b border-zinc-800"><button role="tab" id="master-accounts-tab" aria-controls="master-accounts-panel" aria-selected={view === "accounts"} tabIndex={view === "accounts" ? 0 : -1} type="button" onClick={() => setView("accounts")} className={`border-b-2 px-3 py-2 text-sm font-bold ${view === "accounts" ? "border-yellow-400 text-yellow-400" : "border-transparent text-zinc-400"}`}>Cuentas</button><button role="tab" id="master-invitations-tab" aria-controls="master-invitations-panel" aria-selected={view === "invitations"} tabIndex={view === "invitations" ? 0 : -1} type="button" onClick={() => setView("invitations")} className={`border-b-2 px-3 py-2 text-sm font-bold ${view === "invitations" ? "border-yellow-400 text-yellow-400" : "border-transparent text-zinc-400"}`}>Invitaciones</button></KeyboardTabs>
    {view === "accounts" && <div className="mb-4 space-y-2"><button type="button" onClick={() => void load().catch(() => setError("No se pudo actualizar entrenadores."))} className="min-h-11 rounded-lg border border-zinc-700 px-3 text-xs text-zinc-300">Actualizar datos</button><label className="flex min-h-10 max-w-xl items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-3 focus-within:border-yellow-400"><span aria-hidden="true" className="text-zinc-500">⌕</span><input data-keyboard-results-search aria-label="Buscar entrenador" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nombre, email, workspace o plan" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-600" /></label><div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"><div className="flex w-max gap-1.5" aria-label="Filtrar por membresía">{filters.map(([value, label]) => <button key={value} type="button" onClick={() => setFilter(value)} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ${filter === value ? "bg-yellow-400 text-zinc-950" : "bg-zinc-900 text-zinc-400"}`}>{label}</button>)}</div></div></div>}
    {error && <p role="alert" className="mb-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
    {membershipNotice && <p role="status" className="fixed bottom-5 left-4 right-4 z-[90] rounded-xl border border-emerald-400/30 bg-zinc-900 p-3 text-center text-sm text-emerald-200 shadow-xl sm:left-auto sm:right-5">{membershipNotice}</p>}
    {view === "accounts" && <><section role="tabpanel" id="master-accounts-panel" aria-labelledby="master-accounts-tab" className="space-y-2">{loading ? <p className="text-zinc-500">Cargando…</p> : visible.map((trainer) => { const workspace = trainer.memberships[0]?.workspace; const membership = trainer.trainerSubscription; const effective = trainer.effectiveSubscriptionStatus; const capacity = workspace?.capacity; return <article key={trainer.id} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 md:grid md:grid-cols-[minmax(180px,1.3fr)_minmax(130px,1fr)_95px_115px_85px_auto] md:items-center md:gap-3"><div className="min-w-0"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate font-bold">{trainer.name}</h2><p className="truncate text-xs text-zinc-500">{trainer.email}</p></div>{trainer.status === "SUSPENDED" && <span className="shrink-0 rounded-full bg-zinc-700 px-2 py-1 text-[9px] font-bold text-zinc-300 md:hidden">SUSPENDIDO</span>}</div><p className="mt-1 truncate text-xs text-zinc-300 md:hidden">{workspace?.name || "—"}</p></div><dl className="hidden md:block"><dt className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Marca</dt><dd className="mt-1 truncate text-sm">{workspace?.name || "—"}</dd></dl><div className="mt-3 grid grid-cols-2 gap-2 md:mt-0 md:block"><div><p className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Plan</p><p className="mt-1 text-xs font-semibold">{capacity?.plan ?? membership?.plan ?? "—"}</p></div><div className="md:mt-1"><p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-zinc-600 md:hidden">Estado</p>{effective ? <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${subscriptionBadge[effective]}`}>{trainer.status === "SUSPENDED" ? commercialLabels.SUSPENDED : trainer.commercialPhase ? commercialLabels[trainer.commercialPhase] : subscriptionLabel[effective]}</span> : <span className="text-[10px] text-zinc-500">Sin membresía</span>}</div><div className="md:hidden"><p className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Vencimiento</p><p className="mt-1 text-xs">{showDate(membership?.nextDueAt)}</p></div><div className="md:hidden"><p className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Clientes activos</p><p className={`mt-1 text-xs font-bold ${capacity?.nearLimit ? "text-orange-300" : ""}`}>{capacity ? `${capacity.used} / ${capacity.limit ?? "∞"}` : "—"}</p></div></div><dl className="hidden md:block"><dt className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Vencimiento</dt><dd className="mt-1 text-xs">{showDate(membership?.nextDueAt)}</dd></dl><dl className="hidden md:block"><dt className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Clientes activos</dt><dd className={`mt-1 text-sm font-bold ${capacity?.nearLimit ? "text-orange-300" : ""}`}>{capacity ? `${capacity.used} / ${capacity.limit ?? "∞"}` : "—"}</dd>{capacity?.reached && <dd className="text-[9px] font-bold text-red-300">LÍMITE</dd>}</dl><div className="mt-3 flex gap-2 md:mt-0 md:justify-end"><Link data-keyboard-result prefetch={false} href={`/platform/trainers/${trainer.id}`} aria-label={`Ver administración de ${trainer.name}`} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-bold hover:border-yellow-400">Ver</Link><button type="button" onClick={() => setManaging(trainer)} className="rounded-lg bg-yellow-400/10 px-3 py-2 text-xs font-bold text-yellow-300">Gestionar</button></div></article>; })}</section>
    {!loading && visible.length === 0 && <p className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">No hay entrenadores para este filtro.</p>}</>}
    {view === "invitations" && <div role="tabpanel" id="master-invitations-panel" aria-labelledby="master-invitations-tab"><PlatformInvitations key={invitationsVersion} onNewInvitation={() => { setInviteOpen(true); setLink(""); setError(""); }} /></div>}
    {managing && <TrainerMembershipManager trainer={managing} subscription={managing.trainerSubscription} onClose={() => setManaging(null)} onSaved={async (message) => { await load(); setManaging(null); setMembershipNotice(message); }} />}
    {inviteOpen && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-4"><KeyboardDialog as="form" onClose={() => setInviteOpen(false)} dismissible={!saving} aria-label="Invitar entrenador" onSubmit={invite} className="w-full max-w-xl rounded-3xl border border-yellow-400/20 bg-zinc-900 p-6"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-400">Nueva invitación</p><h2 className="mt-1 text-2xl font-black">Invitar entrenador</h2></div><button type="button" onClick={() => setInviteOpen(false)} className="rounded-lg p-2 text-zinc-400">Cerrar</button></div>{link ? <div className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-400/[.06] p-4"><strong className="text-emerald-300">Invitación creada</strong><p className="mt-2 break-all text-xs text-zinc-300">{link}</p><button type="button" onClick={() => navigator.clipboard.writeText(link)} className="mt-4 min-h-11 rounded-xl bg-yellow-400 px-4 font-black text-zinc-950">Copiar enlace</button></div> : <><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-sm">Nombre *<input name="firstName" required maxLength={80} className={`${inputClass} mt-1`} /></label><label className="text-sm">Apellido *<input name="lastName" required maxLength={80} className={`${inputClass} mt-1`} /></label><label className="text-sm sm:col-span-2">Email *<input name="email" type="email" required maxLength={254} className={`${inputClass} mt-1`} /></label><label className="text-sm">Teléfono<input name="phone" maxLength={40} className={`${inputClass} mt-1`} /></label><label className="text-sm">Marca / gimnasio<input name="brandName" maxLength={120} className={`${inputClass} mt-1`} /></label></div><button disabled={saving} className="mt-6 min-h-12 w-full rounded-xl bg-yellow-400 font-black text-zinc-950 disabled:opacity-60">{saving ? "Creando…" : "Crear invitación"}</button></>}</KeyboardDialog></div>}
  </>;
}
