"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { availableTourSteps, tourStepPath, emptyTourState, PORTAL_TOUR_COOKIE, type TourAction, type TourCapabilities, type TourState } from "@/lib/portal-tour";
import { positionTour, type TourRect } from "@/lib/portal-tour-position";
import styles from "./portal-tour.module.css";

type Snapshot = { state: TourState; capabilities: TourCapabilities };
type Mode = "closed" | "invitation" | "running" | "finished";
export function TutorialButton() {
  return <button type="button" onClick={() => window.dispatchEvent(new Event("arez:tour:repeat"))} className="min-h-12 w-full rounded-2xl border border-yellow-400/25 bg-yellow-400/[.04] px-4 py-3 text-left text-sm font-semibold text-[var(--brand-text)]">Tutorial de la app <span aria-hidden="true">›</span></button>;
}
function tourHeaderBottom() {
  return Math.max(0, ...[...document.querySelectorAll(".portal-header, .workout-focus-heading")].map(item => item.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0).map(rect => rect.bottom));
}
function tourBottomRect() {
  return [...document.querySelectorAll('.workout-focus-controls, [aria-label="Navegación móvil del portal"]')].map(item => item.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0).sort((a, b) => a.top - b.top)[0];
}
function panelSafeInsets(panel: HTMLElement | null) {
  const style = panel ? getComputedStyle(panel) : null;
  return { top: Number.parseFloat(style?.getPropertyValue("--tour-safe-top") ?? "0") || 0, bottom: Number.parseFloat(style?.getPropertyValue("--tour-safe-bottom") ?? "0") || 0 };
}
function setReadOnly(active: boolean) {
  document.documentElement.dataset.portalTour = active ? "active" : "";
  document.cookie = `${PORTAL_TOUR_COOKIE}=${active ? "1" : ""}; Path=/; SameSite=Strict; ${active ? "" : "Max-Age=0;"}${location.protocol === "https:" ? "; Secure" : ""}`;
  window.dispatchEvent(new Event("arez:tour:mode"));
}
export function PortalTour() {
  const pathname = usePathname();
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const state = useRef<TourState>(emptyTourState());
  const [mode, setMode] = useState<Mode>("closed");
  const [repeat, setRepeat] = useState(false);
  const [index, setIndex] = useState(0);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [target, setTarget] = useState<TourRect | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [viewport, setViewport] = useState<TourRect>({ left: 0, top: 0, width: 360, height: 640 });
  const [height, setHeight] = useState(230);
  const [insets, setInsets] = useState({ top: 12, bottom: 12 });
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const mounted = useRef(true);
  const ownsReadOnly = useRef(false);
  const steps = snapshot ? availableTourSteps(snapshot.capabilities).filter(step => snapshot.state.pending.includes(step.id) && !unavailable.includes(step.id)) : [];
  const step = steps[index];
  const destination = step && snapshot ? tourStepPath(step, snapshot.capabilities) : "";

  const save = useCallback((input: Omit<TourAction, "revision">): Promise<Snapshot> => {
    const request = queue.current.catch(() => {}).then(async () => {
      const response = await fetch("/api/portal/tutorial", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, revision: state.current.revision }) });
      const body = await response.json() as Snapshot & { error?: string };
      if (body.state) { state.current = body.state; if (mounted.current) setSnapshot(body); }
      if (!response.ok) throw new Error(body.error ?? "El recorrido cambió en otro dispositivo. Volvé a intentarlo.");
      return body;
    });
    queue.current = request;
    return request;
  }, []);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    async function load(manual = false) {
      try {
        const response = await fetch("/api/portal/tutorial", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("No se pudo cargar el tutorial. Intentá nuevamente con conexión.");
        const body = await response.json() as Snapshot;
        state.current = body.state;
        if (controller.signal.aborted) return;
        if (body.state.status !== "running" && document.documentElement.dataset.portalTour !== "active") setReadOnly(false);
        setSnapshot(body);
        const fresh = availableTourSteps(body.capabilities).some(item => !body.state.offered.includes(item.id));
        if (manual || fresh || body.state.status === "running") {
          if (!manual && fresh) await save({ action: "offer" });
          setRepeat(manual && body.state.status !== "running"); setError(""); setUnavailable([]); setMode("invitation");
        }
      } catch (reason) { if (manual) { setError(reason instanceof Error ? reason.message : "No se pudo cargar el tutorial."); setMode("invitation"); } }
    }
    const timer = window.setTimeout(() => void load(), 350);
    const open = () => void load(true);
    window.addEventListener("arez:tour:repeat", open);
    return () => { mounted.current = false; controller.abort(); window.clearTimeout(timer); window.removeEventListener("arez:tour:repeat", open); if (ownsReadOnly.current) setReadOnly(false); };
  }, [save]);
  const open = mode !== "closed";
  useEffect(() => {
    if (!open) return;
    restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = dialog.current;
    panel?.showModal();
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { panel?.close(); document.body.style.overflow = originalOverflow; if (restoreFocus.current?.isConnected) restoreFocus.current.focus({ preventScroll: true }); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const v = window.visualViewport;
      setViewport({ left: v?.offsetLeft ?? 0, top: v?.offsetTop ?? 0, width: v?.width ?? window.innerWidth, height: Math.min(v?.height ?? window.innerHeight, window.innerHeight) });
      if (card.current) {
        const copy = card.current.querySelector<HTMLElement>("[data-tour-copy]");
        const heading = card.current.querySelector("[data-tour-heading]");
        const controls = card.current.querySelector("[data-tour-controls]");
        setHeight(Math.min(340, (copy?.scrollHeight ?? 120) + (heading?.getBoundingClientRect().height ?? 48) + (controls?.getBoundingClientRect().height ?? 44) + 48));
      }
      const headerBottom = tourHeaderBottom();
      const safe = panelSafeInsets(dialog.current);
      const nav = tourBottomRect();
      setInsets({ top: Math.max(12, safe.top + 12, headerBottom - (v?.offsetTop ?? 0) + 8), bottom: nav && nav.height > 0 ? Math.max(12, safe.bottom + 12, (v?.offsetTop ?? 0) + (v?.height ?? window.innerHeight) - nav.top + 8) : safe.bottom + 12 });
    };
    const observer = new ResizeObserver(measure);
    if (card.current) { observer.observe(card.current); const copy = card.current.querySelector("[data-tour-copy]"); if (copy) observer.observe(copy); }
    window.addEventListener("resize", measure); window.visualViewport?.addEventListener("resize", measure); window.visualViewport?.addEventListener("scroll", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); window.visualViewport?.removeEventListener("resize", measure); window.visualViewport?.removeEventListener("scroll", measure); };
  }, [open, mode, step?.id]);
  useEffect(() => {
    if (mode !== "running" || !step) return;
    document.documentElement.dataset.portalTourStep = step.id;
    window.dispatchEvent(new Event("arez:tour:target"));
    let stopped = false;
    let displayed = false;
    let scrolled = false;
    let restoreMargin = () => {};
    let missingSince = Date.now();
    if (pathname !== destination) router.push(destination, { scroll: false });
    const locate = () => {
      if (stopped) return;
      if (window.location.pathname === destination) {
        const container = [...document.querySelectorAll<HTMLElement>(`[data-portal-tour="${step.target}"]`)].find(item => item.getBoundingClientRect().width > 0 && item.getBoundingClientRect().height > 0);
        if (container) {
          const element = container.getBoundingClientRect().height > window.innerHeight * .4
            ? container.querySelector<HTMLElement>("h1,h2,h3,button,article") ?? container : container;
          if (!scrolled) {
            const previousMargin = element.style.scrollMarginTop;
            const headerBottom = tourHeaderBottom();
            element.style.scrollMarginTop = String(headerBottom + 16) + "px";
            restoreMargin = () => { element.style.scrollMarginTop = previousMargin; };
            const large = element.getBoundingClientRect().height > (window.visualViewport?.height ?? window.innerHeight) * .45;
            element.scrollIntoView({ block: large ? "start" : "center", inline: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); scrolled = true;
          }
          const box = element.getBoundingClientRect();
          const v = window.visualViewport;
          const viewTop = v?.offsetTop ?? 0;
          const viewHeight = v?.height ?? window.innerHeight;
          const fixedHeader = tourHeaderBottom();
          const nav = tourBottomRect();
          const safe = panelSafeInsets(dialog.current);
          const targetsNavigation = step.target === "navigation" || Boolean(container.closest('[aria-label="Navegación móvil del portal"]'));
          const nextInsets = { top: Math.max(12, safe.top + 12, fixedHeader - viewTop + 8), bottom: nav ? Math.max(12, safe.bottom + 12, viewTop + viewHeight - nav.top + 8) : safe.bottom + 12 };
          setInsets(current => current.top === nextInsets.top && current.bottom === nextInsets.bottom ? current : nextInsets);
          const left = Math.max((v?.offsetLeft ?? 0) + 6, box.left - 5);
          const right = Math.min((v?.offsetLeft ?? 0) + (v?.width ?? window.innerWidth) - 6, box.right + 5);
          const top = Math.max(box.top - 5, viewTop + 8, step.target === "notifications" ? 8 : fixedHeader + 6);
          const bottom = Math.min(box.bottom + 4, viewTop + viewHeight - safe.bottom - 6, !targetsNavigation && nav && nav.height > 0 ? nav.top - 8 : Infinity);
          if (bottom > top + 12) {
            missingSince = Date.now();
            setTarget({ left, top, width: Math.max(0, right - left), height: bottom - top }); setWaiting(false);
            if (!displayed) { displayed = true; void save({ action: "visit", stepId: step.id }).catch(reason => setError(reason.message)); }
            return;
          }
        }
      }
      setTarget(null); setWaiting(true);
      if (Date.now() - missingSince > 5000) { setUnavailable(items => [...items, step.id]); setWaiting(false); }
    };
    const initial = window.setTimeout(() => { setTarget(null); setWaiting(true); locate(); }, 0);
    const timer = window.setInterval(locate, 120);
    return () => { stopped = true; restoreMargin(); window.clearTimeout(initial); window.clearInterval(timer); };
  }, [mode, step, destination, pathname, router, save]);
  useEffect(() => {
    if (mode !== "running" || !snapshot || step || busy) return;
    const frame = window.requestAnimationFrame(() => setMode("finished"));
    return () => window.cancelAnimationFrame(frame);
  }, [mode, snapshot, step, busy]);
  useEffect(() => { if (open) card.current?.focus({ preventScroll: true }); }, [open, mode, step?.id]);

  async function begin(full = repeat) {
    setBusy(true); setError("");
    try {
      const body = await save({ action: "start", repeat: full });
      const nextSteps = availableTourSteps(body.capabilities).filter(item => body.state.pending.includes(item.id));
      setIndex(Math.max(0, nextSteps.findIndex(item => item.id === body.state.current))); setUnavailable([]);
      ownsReadOnly.current = true; setReadOnly(true); setMode("running");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo iniciar."); }
    finally { setBusy(false); }
  }
  async function close(complete = false) {
    setBusy(true); setError("");
    try {
      await save({ action: complete ? "complete" : "skip" });
      if (complete) {
        router.push("/portal", { scroll: true });
        // Keep the read-only lease until the home payload has rendered, including its normal GET loaders.
        await new Promise<void>(resolve => {
          const started = Date.now();
          const timer = window.setInterval(() => {
            if ((window.location.pathname === "/portal" && document.querySelector('[data-portal-tour="home"]')) || Date.now() - started > 5000) { window.clearInterval(timer); resolve(); }
          }, 50);
        });
      }
      setMode("closed");
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo guardar. Podés salir y continuar después."); setMode("closed"); }
    finally { ownsReadOnly.current = false; setReadOnly(false); setBusy(false); }

  }
  if (!open) return null;
  const position = positionTour(mode === "running" ? target : null, viewport, height, insets.top, insets.bottom);
  const spotlight = mode === "running" && target && !position.overlapsTarget ? target : null;
  const newTools = !repeat && snapshot?.state.status !== "running" && Boolean(snapshot && snapshot.state.pending.length > 0 && snapshot.state.pending.length < availableTourSteps(snapshot.capabilities).length);
  const arrowX = target ? Math.max(position.left + 18, Math.min(position.left + position.width - 18, target.left + target.width / 2)) - viewport.left : 0;
  const arrowY = position.top - viewport.top + (position.arrow === "down" ? Math.min(height, position.maxHeight) : 0);
  const description = step?.id === "assistant" && !snapshot?.capabilities.assistant
    ? "Acá encontrás orientación y las opciones disponibles. Las consultas personalizadas dependen de la habilitación y de tu consentimiento."
    : step?.description;
  return <dialog ref={dialog} className={styles.dialog} style={{ left: viewport.left, top: viewport.top, width: viewport.width, height: viewport.height }} aria-labelledby="portal-tour-title" aria-describedby="portal-tour-description" onCancel={event => { event.preventDefault(); void close(); }}>
    <svg className={styles.shade} aria-hidden="true" width="100%" height="100%"><defs><mask id="portal-tour-mask"><rect width="100%" height="100%" fill="white" />{spotlight && <rect {...{ x: spotlight.left - viewport.left, y: spotlight.top - viewport.top, width: spotlight.width, height: spotlight.height }} rx="16" fill="black" />}</mask></defs><rect width="100%" height="100%" fill="rgba(0,0,0,.76)" mask="url(#portal-tour-mask)" />{spotlight && <rect x={spotlight.left - viewport.left} y={spotlight.top - viewport.top} width={spotlight.width} height={spotlight.height} rx="16" fill="none" stroke="var(--brand-text)" strokeWidth="1" />}{spotlight && position.arrow && <polygon points={`${arrowX - 6},${arrowY} ${arrowX},${arrowY + (position.arrow === "up" ? -6 : 6)} ${arrowX + 6},${arrowY}`} fill="var(--surface,var(--background,#111))" stroke="var(--border-soft,#8885)" strokeWidth="1" />}</svg>
    <section ref={card} tabIndex={-1} aria-labelledby="portal-tour-title" aria-describedby="portal-tour-description" className={styles.card} style={{ left: position.left - viewport.left, top: position.top - viewport.top, width: position.width, height: Math.min(height, position.maxHeight), maxHeight: position.maxHeight }} onKeyDown={event => {
      if (event.key !== "Tab") return;
      const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === card.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
      <div data-tour-heading className={styles.heading}>
        <p className={styles.progress} aria-live="polite">{mode === "running" ? `${step?.group} · ${index + 1} de ${steps.length}` : mode === "finished" ? "Recorrido finalizado" : "Tutorial de la app"}</p>
        {mode === "running" && <button type="button" className={styles.pause} onClick={() => { setMode("closed"); ownsReadOnly.current = false; setReadOnly(false); }} aria-label="Pausar y continuar después">Pausar</button>}
        <h2 id="portal-tour-title">{mode === "invitation" ? repeat ? "¿Repetimos el recorrido?" : snapshot?.state.status === "running" ? "Continuá tu recorrido" : newTools ? "Tenés herramientas nuevas" : "Conocé tu app" : mode === "finished" ? "¡Ya estás listo!" : step?.title}</h2>
        {mode === "running" && <div className={styles.track} role="progressbar" aria-label="Avance del tutorial" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index + 1}><span style={{ width: `${(index + 1) / Math.max(1, steps.length) * 100}%` }} /></div>}
      </div>
      <div className={styles.copy}><div data-tour-copy>
        <p id="portal-tour-description">{mode === "invitation" ? newTools ? "Te mostramos sólo lo que se agregó a tu servicio. También podés elegir el recorrido completo." : "Un recorrido por tus herramientas, organizado en bloques. Podés pausarlo y continuar cuando quieras." : mode === "finished" ? "Podés volver a consultarlo desde Perfil o Ajustes → Ayuda. Volvamos a Inicio." : description}</p>
        {waiting && <p role="status" className={styles.progress}>Buscando esta herramienta…</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div></div>
      <div data-tour-controls className={styles.controls}>
        {mode === "invitation" ? <><button data-primary disabled={busy || !snapshot} onClick={() => void begin()}>{snapshot?.state.status === "running" && !repeat ? "Continuar recorrido" : "Comenzar recorrido"}</button><button disabled={busy} onClick={() => void close()}>Ahora no</button>{(newTools || snapshot?.state.status === "running") && <button disabled={busy} onClick={() => void begin(true)}>Ver recorrido completo</button>}</> : mode === "finished" ? <button data-primary disabled={busy} onClick={() => void close(true)}>Volver a Inicio</button> : <><button disabled={busy || index === 0} onClick={() => setIndex(value => value - 1)}>Anterior</button><button data-primary disabled={busy || waiting} onClick={() => { setError(""); if (index >= steps.length - 1) setMode("finished"); else setIndex(value => value + 1); }}>{index >= steps.length - 1 ? "Finalizar" : "Siguiente"}</button><button className={styles.skip} disabled={busy} onClick={() => void close()}>Omitir</button></>}
      </div>
    </section>
  </dialog>;
}
