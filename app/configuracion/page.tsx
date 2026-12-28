"use client";
import Link from "next/link";
import { TrainerModuleHeader } from "@/componentes/trainer-module-header";
import headerStyles from "@/componentes/trainer-module-header.module.css";
import { preventImplicitSubmit } from "@/componentes/keyboard-dialog";


import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { BmBellIcon, BmCrownIcon, BmDashboardIcon, BmDeleteIcon, BmPaymentIcon, BmPlusIcon, BmSettingsIcon, BmSlidersIcon } from "@/componentes/icons";
import { ModuleShell, inputClass } from "@/componentes/module-shell";
import { AppearanceSelector } from "@/componentes/appearance-selector";
import { PushDiagnostics } from "@/componentes/push-diagnostics";
import { PushNotificationsCard } from "@/componentes/push-notifications-card";
import { useBrowserStore } from "@/lib/browser-store";
import { planId, planSelectionKey, validateCoachPlans, validatePaymentMethods } from "@/lib/coach-plans";
import { emptyTransferDetails, normalizeTransferDetails, validateTransferDetails } from "@/lib/transfer-payment";
import type { CoachSettings } from "@/types/gestion";
import { publishWorkspaceBranding } from "@/componentes/workspace-branding-provider";
import { WorkspacePersonalization } from "@/componentes/workspace-personalization";
import { BM_DEFAULT_ACCENT, MAX_WORKSPACE_NAME_LENGTH, subtitleSettingsForSave } from "@/lib/workspace-branding";

type Section = "general" | "apariencia" | "personalizacion" | "cobros" | "planes" | "notificaciones" | "avanzado";
const groups: Array<{ label: string; items: Array<{ id: Section | "inicio"; label: string; description: string }> }> = [
  { label: "Cuenta y espacio", items: [{ id: "general", label: "General", description: "Datos del entrenador" }, { id: "personalizacion", label: "Personalización", description: "Nombre, colores y logo" }] },
  { label: "Preferencias", items: [{ id: "apariencia", label: "Apariencia", description: "Tema claro, oscuro o sistema." }, { id: "inicio", label: "Personalizar inicio", description: "Ordená y elegí las secciones de tu inicio." }, { id: "notificaciones", label: "Notificaciones", description: "Avisos del dispositivo" }] },
  { label: "Gestión del negocio", items: [{ id: "cobros", label: "Cobros", description: "Vencimientos y métodos de pago" }, { id: "planes", label: "Planes y precios", description: "Servicios y cuotas" }] },
  { label: "Sistema", items: [{ id: "avanzado", label: "Avanzado", description: "Diagnósticos e información técnica" }] },
];
const sections = groups.flatMap((group) => group.items).filter((item): item is typeof item & { id: Section } => item.id !== "inicio");
function sectionFromUrl(): Section | null { const id = new URLSearchParams(window.location.search).get("seccion"); return sections.find((section) => section.id === id)?.id ?? null; }
function visibleSection(): Section | null { return sectionFromUrl() ?? (window.matchMedia("(min-width: 768px)").matches ? "general" : null); }
const defaults: CoachSettings = { id: "main", systemName: "ArezGES", coachName: "", phone: "", email: "", address: "", currency: "ARS", dueDay: 10, paymentMethods: ["Transferencia", "Efectivo"], transferDetails: emptyTransferDetails, plans: [], primaryColor: "#000000", accentColor: BM_DEFAULT_ACCENT, logoMode: "DEFAULT", customLogoUrl: "", brandingPlan: "STARTER", compactMode: false };

export default function ConfiguracionPage() {
  const { items, save, ready } = useBrowserStore<CoachSettings>("bm-coach-settings", []);
  const [active, setActive] = useState<Section | null>(null);
  const [navigated, setNavigated] = useState(false);
  const [dirty, setDirty] = useState(false);
  const activeRef = useRef<Section | null>(null);
  const dirtyRef = useRef(false);
  const [settings, setSettings] = useState<CoachSettings | null>(null);
  const [savedSection, setSavedSection] = useState<Section | null>(null);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [error, setError] = useState("");
  const [methodKeys, setMethodKeys] = useState(() => Array.from({ length: 64 }, () => crypto.randomUUID()));
  const stored = items[0];
  const hydratedPlans = useMemo(() => stored?.plans.map((plan) => ({ ...plan, id: planId(plan) || crypto.randomUUID() })) ?? [], [stored]);
  const value = settings ?? (stored ? { ...defaults, ...stored, id: stored.id ?? "main", plans: hydratedPlans, transferDetails: normalizeTransferDetails(stored.transferDetails) } : defaults);
  useEffect(() => { const frame = window.requestAnimationFrame(() => { const initial = visibleSection(); activeRef.current = initial; setActive(initial); setNavigated(true); }); return () => window.cancelAnimationFrame(frame); }, []);
  useEffect(() => { activeRef.current = active; dirtyRef.current = dirty; }, [active, dirty]);
  useEffect(() => {
    function onPopState() {
      const next = visibleSection();
      if (dirtyRef.current && next !== activeRef.current && !window.confirm("Tenés cambios sin guardar. ¿Querés salir sin guardarlos?")) {
        const url = new URL(window.location.href);
        if (activeRef.current) url.searchParams.set("seccion", activeRef.current); else url.searchParams.delete("seccion");
        window.history.pushState(null, "", url);
        return;
      }
      if (next !== activeRef.current) { dirtyRef.current = false; setDirty(false); setSettings(null); setLogoFile(null); setRemoveLogo(false); setError(""); setSavedSection(null); }
      activeRef.current = next;
      setActive(next);
    }
    function onBeforeUnload(event: BeforeUnloadEvent) { if (dirtyRef.current) { event.preventDefault(); event.returnValue = ""; } }
    function onLinkClick(event: MouseEvent) {
      if (!dirtyRef.current || event.defaultPrevented) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.hasAttribute("download") || link.href === window.location.href) return;
      if (!window.confirm("Tenés cambios sin guardar. ¿Querés salir sin guardarlos?")) { event.preventDefault(); event.stopPropagation(); }
    }
    document.addEventListener("click", onLinkClick, true);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => { document.removeEventListener("click", onLinkClick, true); window.removeEventListener("popstate", onPopState); window.removeEventListener("beforeunload", onBeforeUnload); };
  }, []);
  function navigate(next: Section | null) {
    if (next === active || !navigated) return;
    if (dirty && !window.confirm("Tenés cambios sin guardar. ¿Querés salir sin guardarlos?")) return;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("seccion", next); else url.searchParams.delete("seccion");
    window.history.pushState(null, "", url);
    setSettings(null); dirtyRef.current = false; setDirty(false); activeRef.current = next; setActive(next); setError(""); setSavedSection(null);
  }
  function update<K extends keyof CoachSettings>(key: K, next: CoachSettings[K]) { setSettings({ ...value, [key]: next }); dirtyRef.current = true; setDirty(true); setSavedSection(null); setError(""); }
  function updateBranding(next: Partial<CoachSettings>) {
    setSettings({ ...value, ...next });
    dirtyRef.current = true;
    setDirty(true);
    setSavedSection(null);
    setError("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    const validationError = (value.systemName.trim().length > MAX_WORKSPACE_NAME_LENGTH ? "El nombre admite hasta 36 caracteres." : null) ?? validateCoachPlans(value.plans) ?? validatePaymentMethods(value.paymentMethods) ?? validateTransferDetails(value.transferDetails);
    if (validationError) { setError(validationError); setSavedSection(null); return; }
    const subtitle = subtitleSettingsForSave(value, stored, value.brandingPlan === "PREMIUM");
    if ("error" in subtitle) { setError(subtitle.error); return; }
    setSaving(true); setError("");
    try {
      const result = await save([value], { file: logoFile, remove: removeLogo });
      if (!result.ok || !result.settings) throw new Error("No se pudo confirmar el guardado de la configuración.");
      setSettings(result.settings);
      setLogoFile(null); setRemoveLogo(false);
      dirtyRef.current = false;
      setDirty(false);
      publishWorkspaceBranding({ settings: result.settings });
      setSavedSection(active);
    }
    catch (saveError) { setError(saveError instanceof Error ? saveError.message : "No se pudieron guardar los cambios."); setSavedSection(null); }
    finally { setSaving(false); }
  }
  function addPlan() { update("plans", [...value.plans, { id: crypto.randomUUID(), name: "Nuevo plan", price: 0, frequencyDays: null }]); }
  function addMethod() { setMethodKeys((current) => current.map((key, index) => index === value.paymentMethods.length ? crypto.randomUUID() : key)); update("paymentMethods", [...value.paymentMethods, "Nuevo método"]); }
  const currency = (amount: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: value.currency || "ARS", maximumFractionDigits: 2 }).format(amount);

  return <ModuleShell compactHeader title="Configuración" subtitle="" className={headerStyles.settingsPage} headerClassName={headerStyles.settingsMainHeader}>
    <div className="settings-layout">
    <nav aria-label="Secciones de configuración" className={`settings-menu ${active ? "settings-menu-mobile-hidden" : ""}`}>

      {groups.map((group) => <div key={group.label} className="settings-menu-group"><h2>{group.label}</h2><div className="settings-menu-items">{group.items.map((section) => {
        const content = <><span className="settings-menu-icon">{section.id === "inicio" ? <BmDashboardIcon className="size-5" /> : section.id === "notificaciones" ? <BmBellIcon className="size-5" /> : section.id === "cobros" ? <BmPaymentIcon className="size-5" /> : section.id === "general" ? <BmSettingsIcon className="size-5" /> : <BmSlidersIcon className="size-5" />}</span><span className="settings-menu-copy"><strong>{section.label}</strong><small>{section.description}</small>{section.id === "inicio" && <span className="mt-1 inline-flex items-center gap-1 justify-self-start rounded-full border border-[var(--bm-accent)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-text)]"><BmCrownIcon size={12} />Premium</span>}</span><span aria-hidden="true" className="settings-menu-chevron">›</span></>;
        return section.id === "inicio" ? <Link key={section.id} href="/configuracion/inicio" className="settings-menu-item">{content}</Link> : <button key={section.id} type="button" onClick={() => navigate(section.id as Section)} aria-current={active === section.id ? "page" : undefined} className="settings-menu-item">{content}</button>;
      })}</div></div>)}
    </nav>
    {active && <div className="settings-detail"><TrainerModuleHeader title={sections.find((item) => item.id === active)?.label ?? "Configuración"} level={2} className={headerStyles.settingsSubheader} leading={<button type="button" onClick={() => navigate(null)} aria-label="Volver a Configuración">←</button>} />
    <form onKeyDown={preventImplicitSubmit} id="settings-form" onSubmit={submit} className="min-w-0 space-y-4">
      {savedSection === active && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">Cambios de {sections.find((item) => item.id === active)?.label} guardados correctamente.</p>}
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error}</p>}
      {active === "general" && <Panel title="General" description="Información principal que identifica a tu espacio." icon={<BmSettingsIcon className="size-5" />}><div className="grid gap-4 md:grid-cols-2">
        <Field label="Nombre del entrenador"><input value={value.coachName} onChange={(e) => update("coachName", e.target.value)} className={inputClass} /></Field><Field label="Teléfono"><input type="tel" value={value.phone} onChange={(e) => update("phone", e.target.value)} className={inputClass} /></Field><Field label="Correo"><input type="email" value={value.email} onChange={(e) => update("email", e.target.value)} className={inputClass} /></Field><Field label="Dirección"><input value={value.address} onChange={(e) => update("address", e.target.value)} className={inputClass} /></Field><Field label="Moneda"><select value={value.currency} onChange={(e) => update("currency", e.target.value)} className={inputClass}><option value="ARS">Peso argentino (ARS)</option><option value="USD">Dólar estadounidense (USD)</option><option value="EUR">Euro (EUR)</option></select></Field>
      </div><SaveButton saving={saving} label="Guardar General" /></Panel>}
      {active === "apariencia" && <Panel title="Apariencia" description="Tema claro, oscuro o sistema." icon={<BmSlidersIcon className="size-5" />}><AppearanceSelector /></Panel>}
      {active === "personalizacion" && <WorkspacePersonalization value={value} onChange={updateBranding} file={logoFile} onFile={file => { setLogoFile(file); setRemoveLogo(false); updateBranding({ logoMode: "CUSTOM" }); }} onRemoveLogo={() => { setLogoFile(null); setRemoveLogo(true); updateBranding({ customLogoUrl: "", logoMode: "DEFAULT" }); }} ready={ready} saving={saving} dirty={dirty} saved={savedSection === "personalizacion"} error={error} />}
      {active === "cobros" && <Panel title="Cobros" description="Definí vencimientos y las formas disponibles para pagar." icon={<BmPaymentIcon className="size-5" />}><div className="grid gap-5 md:grid-cols-2"><Field label="Día habitual de vencimiento"><input type="number" min="1" max="31" value={value.dueDay} onChange={(e) => update("dueDay", Number(e.target.value))} className={inputClass} /></Field><div><p className="text-sm">Métodos de pago</p><div className="mt-2 space-y-2">{value.paymentMethods.map((method, index) => <div key={methodKeys[index] ?? `pending-method-${index}`} className="flex min-w-0 gap-2"><input value={method} onChange={(e) => update("paymentMethods", value.paymentMethods.map((item, i) => i === index ? e.target.value : item))} className={inputClass} /><IconButton label="Quitar método" onClick={() => { setMethodKeys((current) => current.filter((_, i) => i !== index)); update("paymentMethods", value.paymentMethods.filter((_, i) => i !== index)); }} /></div>)}<AddButton onClick={addMethod}>Agregar método</AddButton></div></div></div>
        <div className="mt-6 border-t border-zinc-800 pt-5"><h3 className="font-semibold">Datos de transferencia</h3><p className="mt-1 text-xs text-zinc-500">Se muestran al cliente de forma informativa. Configurá al menos alias o CBU/CVU.</p><div className="mt-4 grid gap-4 md:grid-cols-2"><Field label="Titular"><input value={value.transferDetails?.holder ?? ""} onChange={(e) => update("transferDetails", { ...normalizeTransferDetails(value.transferDetails), holder: e.target.value })} className={inputClass} /></Field><Field label="Banco o billetera"><input value={value.transferDetails?.institution ?? ""} onChange={(e) => update("transferDetails", { ...normalizeTransferDetails(value.transferDetails), institution: e.target.value })} className={inputClass} /></Field><Field label="Alias"><input value={value.transferDetails?.alias ?? ""} onChange={(e) => update("transferDetails", { ...normalizeTransferDetails(value.transferDetails), alias: e.target.value })} className={inputClass} /></Field><Field label="CBU o CVU"><input inputMode="numeric" value={value.transferDetails?.accountNumber ?? ""} onChange={(e) => update("transferDetails", { ...normalizeTransferDetails(value.transferDetails), accountNumber: e.target.value })} className={inputClass} /></Field></div></div><SaveButton saving={saving} label="Guardar Cobros" /></Panel>}
      {active === "planes" && <Panel title="Planes y precios" description="Planes reales disponibles al cargar o editar clientes." icon={<BmSlidersIcon className="size-5" />}><div className="space-y-3">{value.plans.length === 0 && <p className="rounded-xl bg-zinc-950 p-4 text-sm text-zinc-400">Todavía no hay planes configurados.</p>}{value.plans.map((plan, index) => <div key={`${planSelectionKey(plan)}:${index}`} className="grid min-w-0 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(7rem,130px)_minmax(8rem,150px)_auto] sm:items-end"><Field label="Nombre"><input value={plan.name} onChange={(e) => update("plans", value.plans.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} className={inputClass} /></Field><Field label={`Precio · ${currency(plan.price)}`}><input type="number" min="0" step="0.01" value={plan.price} onChange={(e) => update("plans", value.plans.map((item, i) => i === index ? { ...item, price: Number(e.target.value) } : item))} className={inputClass} /></Field><Field label="Frecuencia semanal"><select className={inputClass} value={plan.frequencyDays === undefined ? "" : plan.frequencyDays ?? "flexible"} onChange={(event) => {
  const frequency = event.target.value;
  update("plans", value.plans.map((item, i) => i === index ? { ...item, frequencyDays: frequency === "flexible" ? null : Number(frequency) as 2 | 3 | 4 | 5 } : item));
}}>{plan.frequencyDays === undefined && <option value="" disabled>Sin definir</option>}<option value="flexible">Flexible</option>{[2, 3, 4, 5].map(days => <option key={days} value={days}>{days} días</option>)}</select></Field><button type="button" onClick={() => update("plans", value.plans.filter((_, i) => i !== index))} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-400/20 px-3 text-sm text-red-300"><BmDeleteIcon className="size-4" />Eliminar</button></div>)}<AddButton onClick={addPlan}>Agregar plan</AddButton></div><SaveButton saving={saving} label="Guardar Planes y precios" /></Panel>}
      {active === "notificaciones" && <div className="space-y-4"><SectionTitle icon={<BmBellIcon className="size-5" />} title="Notificaciones" text="Activá o desactivá los avisos de asistencia en este dispositivo." /><PushNotificationsCard audience="trainer" /><label className="bm-surface block p-4"><span className="flex items-center gap-3"><input type="checkbox" checked={value.consistencyEnabled === true} onChange={event => update("consistencyEnabled", event.target.checked)} />Seguimiento de constancia</span><small className="mt-2 block text-[var(--foreground-muted)]">Analiza semanas completas y envía como máximo un aviso semanal por cliente. Guardá los cambios para aplicar esta opción.</small></label><SaveButton saving={saving} label="Guardar cambios" /></div>}
      {active === "avanzado" && <div className="space-y-4"><SectionTitle icon={<BmSlidersIcon className="size-5" />} title="Avanzado" text="Información técnica para revisar entregas de notificaciones." /><PushDiagnostics /></div>}
      {!ready && <p className="text-sm text-zinc-500">Cargando configuración…</p>}
    </form></div>}
    </div>
  </ModuleShell>;
}

function Panel({ title, description, icon, children }: { title: string; description: string; icon: React.ReactNode; children: React.ReactNode }) { return <section className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-6"><header className="mb-5 flex items-start gap-3"><span className="mt-0.5 text-yellow-400">{icon}</span><div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm text-zinc-500">{description}</p></div></header>{children}</section>; }
function SectionTitle({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) { return <div className="flex items-center gap-2 px-1 text-yellow-400">{icon}<div><h2 className="font-semibold text-white">{title}</h2><p className="text-sm text-zinc-500">{text}</p></div></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block min-w-0 text-sm">{label}<div className="mt-1">{children}</div></label>; }
function SaveButton({ saving, label }: { saving: boolean; label: string }) { return <div className="mt-6 flex justify-end"><button disabled={saving} className="min-h-11 w-full rounded-xl bg-yellow-400 px-4 py-2.5 font-bold text-zinc-950 disabled:opacity-50 sm:w-auto">{saving ? "Guardando…" : label}</button></div>; }
function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) { return <button type="button" onClick={onClick} className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-yellow-400"><BmPlusIcon className="size-4" />{children}</button>; }
function IconButton({ label, onClick }: { label: string; onClick: () => void }) { return <button type="button" aria-label={label} onClick={onClick} className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-xl border border-red-400/20 text-red-300"><BmDeleteIcon className="size-4" /></button>; }
