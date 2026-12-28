"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ModuleShell } from "@/componentes/module-shell";
import { BmCalendarIcon, BmChevronRightIcon, BmCrownIcon, BmInfoIcon, BmMedalIcon, BmProgressIcon, BmStudentsIcon, BmWalletIcon } from "@/componentes/icons";
import { useEscapeLayer } from "@/componentes/use-trainer-keyboard-interactions";
import { afterTrainerLayersClose } from "@/lib/trainer-back-layers";
import { DASHBOARD_SECTIONS, canonicalDashboardLayout, defaultDashboardLayout, moveDashboardSection, sameDashboardLayout, type DashboardLayoutPreference, type DashboardSectionId } from "@/lib/dashboard-layout";
import { useDashboardLayoutDrag } from "./use-dashboard-layout-drag";
import styles from "./dashboard-layout-editor.module.css";

const returnTo = "/configuracion?seccion=apariencia";
const icons = { attention: BmInfoIcon, agenda: BmCalendarIcon, payments: BmWalletIcon, activity: BmProgressIcon, recent: BmStudentsIcon, consistency: BmProgressIcon, ranking: BmMedalIcon, events: BmCalendarIcon };

export function DashboardLayoutEditor() {
  const router = useRouter();
  const [data, setData] = useState<DashboardLayoutPreference | null>(null);
  const [base, setBase] = useState(defaultDashboardLayout);
  const [draft, setDraft] = useState(defaultDashboardLayout);
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const allowed = data?.canCustomize === true && !loading && !saving;
  const dirty = data?.canCustomize === true && !sameDashboardLayout(base, draft);
  const drag = useDashboardLayoutDrag(list, allowed, (source, target) => {
    setDraft(current => moveDashboardSection(current, source, current.sections.findIndex(section => section.id === target))); setNotice("");
  });
  function leave(destination: string | null = returnTo) {
    if (saving || (dirty && !window.confirm("Tenés cambios sin guardar. ¿Querés salir sin guardarlos?"))) return;
    drag.cancel(); setDraft(base);
    afterTrainerLayersClose(() => destination ? router.push(destination) : router.back());
  }
  useEscapeLayer(dirty, () => leave(null), { priority: 70, back: true });
  useEffect(() => {
    function unload(event: BeforeUnloadEvent) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    function click(event: MouseEvent) {
      if (!dirty || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== location.origin || link.href === location.href) return;
      event.preventDefault(); event.stopPropagation(); leave(link.pathname + link.search + link.hash);
    }
    window.addEventListener("beforeunload", unload); document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", click, true); };
  });
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/dashboard-layout", { cache: "no-store", signal: controller.signal }).then(async response => {
      const result = await response.json(); if (!response.ok) throw Error(result.error || "No se pudo cargar la distribución."); return result as DashboardLayoutPreference;
    }).then(result => {
      if (controller.signal.aborted) return;
      const initial = result.canCustomize ? result.layout ?? defaultDashboardLayout() : defaultDashboardLayout();
      setData(result); setBase(initial); setDraft(initial);
    }).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No se pudo cargar la distribución."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  function reorder(id: DashboardSectionId, index: number) { if (allowed) { setDraft(current => moveDashboardSection(current, id, index)); setNotice(""); } }
  async function save(event: FormEvent) {
    event.preventDefault(); if (!allowed || !dirty || !data) return;
    drag.cancel(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/dashboard-layout", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ layout: canonicalDashboardLayout(draft), revision: data.revision }) });
      const result = await response.json(); if (!response.ok) throw Error(result.error || "No se pudieron guardar los cambios.");
      const preference = result as DashboardLayoutPreference, saved = preference.layout ?? defaultDashboardLayout();
      setData(preference); setBase(saved); setDraft(saved); setNotice("Distribución del inicio guardada correctamente.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudieron guardar los cambios."); }
    finally { setSaving(false); }
  }
  return <ModuleShell title="Personalizar inicio" subtitle="Elegí qué secciones ver y en qué orden. El saludo y los indicadores superiores permanecen fijos." compactHeader action={<span className={styles.badge}><BmCrownIcon size={16}/>Premium</span>}>
    <div className={styles.editor}><Link href={returnTo} className={styles.back}>← Volver a Apariencia y personalización</Link>
      {loading && <p role="status">Cargando distribución…</p>}
      {error && <div role="alert" className={styles.error}>{error}{!data && <button type="button" onClick={() => window.location.reload()}>Reintentar</button>}</div>}
      {notice && <p role="status" className={styles.success}>{notice}</p>}
      {data && <form onSubmit={save}>
        {!data.canCustomize && <p className={styles.locked}><BmCrownIcon size={18}/>Esta función requiere Premium. Mientras no tengas acceso se usa la distribución original; tus preferencias guardadas se conservan.</p>}
        <p id="dashboard-drag-help" className={styles.help}>Arrastrá desde el asa; en celular, mantenela presionada. También podés usar las flechas. Desplazate desde el texto de las tarjetas.</p>
        <div ref={list} className={styles.list} aria-label="Secciones del inicio">{draft.sections.map((section, index) => {
          const label = DASHBOARD_SECTIONS.find(item => item.id === section.id)!.label, Icon = icons[section.id];
          return <div key={section.id} data-dashboard-section={section.id} data-dragging={drag.dragging === section.id || undefined} data-drop={drag.dragging && drag.target === section.id || undefined} className={styles.row}>
            <button type="button" disabled={!allowed} aria-label={`Arrastrar ${label}`} aria-describedby="dashboard-drag-help" onPointerDown={event => drag.start(event, section.id)} onKeyDown={event => { if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); reorder(section.id, index + (event.key === "ArrowUp" ? -1 : 1)); } }} className={styles.grip}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{[5,12,19].map(y => <g key={y}><circle cx="8" cy={y} r="1.5"/><circle cx="16" cy={y} r="1.5"/></g>)}</svg></button>
            <Icon size={18} className={styles.icon}/><span className={styles.label}>{label}</span>
            <div className={styles.arrows}><button type="button" disabled={!allowed || index === 0} onClick={() => reorder(section.id, index - 1)} aria-label={`Subir ${label}`}><BmChevronRightIcon size={16} className="-rotate-90"/></button><button type="button" disabled={!allowed || index === draft.sections.length - 1} onClick={() => reorder(section.id, index + 1)} aria-label={`Bajar ${label}`}><BmChevronRightIcon size={16} className="rotate-90"/></button></div>
            <button type="button" role="switch" aria-checked={section.visible} aria-label={`Mostrar ${label}`} disabled={!allowed} onClick={() => { setDraft(current => ({ ...current, sections: current.sections.map(item => item.id === section.id ? { ...item, visible: !item.visible } : item) })); setNotice(""); }} className={styles.toggle}><span/></button>
          </div>;
        })}</div>
        <p className={styles.help}>Constancia solo aparece si el espacio está autorizado y tiene la función activada. Los cambios se aplican al guardar.</p>
        <div className={styles.footer}><button type="submit" disabled={!allowed || !dirty} className={styles.primary}>{saving ? "Guardando…" : "Guardar cambios"}</button><button type="button" disabled={!allowed} onClick={() => { drag.cancel(); setDraft(defaultDashboardLayout()); setNotice(""); }} className={styles.secondary}>Restablecer distribución original</button><button type="button" disabled={saving} onClick={() => leave()} className={styles.secondary}>Salir sin guardar</button></div>
        <span className="sr-only" role="status">{drag.dragging ? "Arrastre activo. Soltá sobre la sección de destino o pulsá Escape para cancelar." : ""}</span>
      </form>}
    </div>
  </ModuleShell>;
}
