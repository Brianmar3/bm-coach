"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { availableTourSteps, emptyTourState, PORTAL_TOUR_COOKIE, type TourAction, type TourCapabilities, type TourState, type TourStep } from "@/lib/portal-tour";
import { tourJourney, isTourAccess, tourAccessMatches, type TourStage } from "@/lib/portal-tour-journey";
import { positionTour, type TourRect } from "@/lib/portal-tour-position";
import { commitTourAction, fetchTourSnapshot, TourSyncError } from "@/lib/portal-tour-sync";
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
  if (!active) { document.documentElement.dataset.portalTourPreview = ""; window.dispatchEvent(new Event("arez:tour:target")); }
  document.cookie = `${PORTAL_TOUR_COOKIE}=${active ? "1" : ""}; Path=/; SameSite=Strict; ${active ? "" : "Max-Age=0;"}${location.protocol === "https:" ? "; Secure" : ""}`;
  window.dispatchEvent(new Event("arez:tour:mode"));
}
export function PortalTour() {
  const pathname = usePathname();
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const snapshotRef = useRef<Snapshot | null>(null);
  const state = useRef<TourState>(emptyTourState());
  const [mode, setMode] = useState<Mode>("closed");
  const [repeat, setRepeat] = useState(false);
  const [index, setIndex] = useState(0);
  const [runSteps, setRunSteps] = useState<TourStep[]>([]);
  const [journey, setJourney] = useState<TourStage[]>([]);
  const [stageIndex, setStageIndex] = useState(0);
  const [retry, setRetry] = useState(0);
  const [missing, setMissing] = useState(false);
  const [target, setTarget] = useState<TourRect | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [returningHome, setReturningHome] = useState(false);
  const homeToken = useRef(0);
  const pendingSaves = useRef(0);
  const failedSaves = useRef<Omit<TourAction, "revision">[]>([]);
  const recoveryLock = useRef(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [viewport, setViewport] = useState<TourRect>({ left: 0, top: 0, width: 360, height: 640 });
  const [height, setHeight] = useState(260);
  const heightRef = useRef(height);
  useEffect(() => { heightRef.current = height; }, [height]);
  const [insets, setInsets] = useState({ top: 12, bottom: 12 });
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const mounted = useRef(true);
  const ownsReadOnly = useRef(false);
  const actionLock = useRef(false);
  const accessElement = useRef<HTMLElement | null>(null);
  const steps = runSteps;
  const step = steps[index];
  const stage = journey[stageIndex];
  const access = Boolean(stage && isTourAccess(stage) && !unavailable);
  const finishHome = useCallback(async () => {
    const token = ++homeToken.current;
    setReturningHome(true); setError("");
    const navigate = () => { router.push("/portal", { scroll: true }); window.dispatchEvent(new Event("arez:tour:retry")); };
    const online = () => { navigate(); router.refresh(); };
    window.addEventListener("online", online); navigate();
    await new Promise<void>(resolve => {
      const slow = window.setTimeout(() => { if (mounted.current && token === homeToken.current) setError("Inicio está tardando en cargar. Conservamos tu avance; podés reintentar sin repetir el recorrido."); }, 5000);
      const timer = window.setInterval(() => {
        const arrived = window.location.pathname === "/portal" && document.querySelector('[data-portal-tour="home"]');
        if (!mounted.current || token !== homeToken.current || arrived) {
          window.clearInterval(timer); window.clearTimeout(slow); window.removeEventListener("online", online);
          if (mounted.current && token === homeToken.current && arrived) { setMode("closed"); ownsReadOnly.current = false; setReadOnly(false); }
          resolve();
        }
      }, 50);
    });
    if (mounted.current) setReturningHome(false);
  }, [router]);

  const save = useCallback((input: Omit<TourAction, "revision">): Promise<Snapshot> => {
    pendingSaves.current++; setSyncing(true);
    const request = queue.current.catch(() => {}).then(async () => {
      if (failedSaves.current.length) { failedSaves.current.push(input); throw new Error("Tu avance sigue pendiente de conexión. Podés reintentar sin empezar de nuevo."); }
      try {
        if (!snapshotRef.current) throw new Error("No se pudo cargar el tutorial.");
        const body = await commitTourAction({ ...snapshotRef.current, state: state.current }, input, { read: () => fetchTourSnapshot(), write: action => fetchTourSnapshot(action) });
        state.current = body.state; snapshotRef.current = body; if (mounted.current) setSnapshot(body);
        return body;
      } catch (reason) {
        if (!(reason instanceof TourSyncError) || reason.retryable) failedSaves.current.push(input);
        if (reason instanceof TourSyncError && reason.snapshot) { state.current = reason.snapshot.state; snapshotRef.current = reason.snapshot; if (mounted.current) setSnapshot(reason.snapshot); }
        throw reason;
      }
    }).finally(() => { pendingSaves.current--; if (mounted.current && pendingSaves.current === 0) setSyncing(false); });
    queue.current = request;
    return request;
  }, []);
  const recover = useCallback(async () => {
    if (recoveryLock.current) return;
    if (!failedSaves.current.length) { window.dispatchEvent(new Event("arez:tour:repeat")); return; }
    recoveryLock.current = true; setRecovering(true);
    // Let already queued actions join the failed batch before replaying it in order.
    await queue.current.catch(() => {});
    const pending = failedSaves.current.splice(0);
    for (let i = 0; i < pending.length; i++) {
      try { await save(pending[i]); }
      catch { failedSaves.current.push(...pending.slice(i + 1)); setError("La conexión sigue interrumpida. Tu avance queda pendiente; podés reintentar o pausar."); recoveryLock.current = false; setRecovering(false); return; }
    }
    setError(""); setRepeat(false); recoveryLock.current = false; setRecovering(false);
    window.dispatchEvent(new Event("arez:tour:retry"));
    if (ownsReadOnly.current && pending.some(action => action.action === "complete") && state.current.status === "completed") await finishHome();
  }, [save, finishHome]);
  useEffect(() => {
    const online = () => { if (failedSaves.current.length) void recover(); else if (!snapshotRef.current) window.dispatchEvent(new Event("arez:tour:repeat")); };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [recover]);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    async function load(manual = false) {
      try {
        await queue.current.catch(() => {});
        if (failedSaves.current.length) { setError("Hay avance pendiente de guardar. Recuperá la conexión para continuar en el mismo lugar."); setMode("invitation"); return; }
        const body = await fetchTourSnapshot();
        state.current = body.state;
        snapshotRef.current = body;
        if (controller.signal.aborted) return;
        if (body.state.status !== "running" && document.documentElement.dataset.portalTour !== "active") setReadOnly(false);
        setSnapshot(body);
        const fresh = availableTourSteps(body.capabilities).some(item => !body.state.offered.includes(item.id));
        if (manual || fresh || body.state.status === "running") {
          if (!manual && fresh) await save({ action: "offer" });
          setRepeat(manual && body.state.status !== "running"); setError(""); setMode("invitation");
        }
      } catch (reason) { if (manual || failedSaves.current.length) { setError(reason instanceof Error ? reason.message : "No se pudo cargar el tutorial."); setMode("invitation"); } }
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
        const style = getComputedStyle(card.current);
        const spacing = ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"].reduce((sum, key) => sum + (Number.parseFloat(style.getPropertyValue(key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase()))) || 0), 0) + (Number.parseFloat(style.rowGap) || 12) * 2;
        setHeight((copy?.scrollHeight ?? 120) + (heading?.getBoundingClientRect().height ?? 48) + (controls?.getBoundingClientRect().height ?? 44) + spacing + 2);
      }
      const headerBottom = tourHeaderBottom();
      const safe = panelSafeInsets(dialog.current);
      const nav = tourBottomRect();
      setInsets({ top: Math.max(12, safe.top + 12, headerBottom - (v?.offsetTop ?? 0) + 8), bottom: nav && nav.height > 0 ? Math.max(12, safe.bottom + 12, (v?.offsetTop ?? 0) + (v?.height ?? window.innerHeight) - nav.top + 8) : safe.bottom + 12 });
    };
    const observer = new ResizeObserver(measure);
    if (card.current) { observer.observe(card.current); for (const child of card.current.querySelectorAll('[data-tour-copy], [data-tour-heading], [data-tour-controls]')) observer.observe(child); }
    window.addEventListener("resize", measure); window.visualViewport?.addEventListener("resize", measure); window.visualViewport?.addEventListener("scroll", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); window.visualViewport?.removeEventListener("resize", measure); window.visualViewport?.removeEventListener("scroll", measure); };
  }, [open, mode, step?.id, stageIndex, missing, error]);
  useEffect(() => {
    if (mode !== "running" || !step || !stage) return;
    document.documentElement.dataset.portalTourStep = step.id;
    document.documentElement.dataset.portalTourPreview = stage.preview ?? "";
    window.dispatchEvent(new Event("arez:tour:target"));
    let stopped = false;
    let displayed = false;
    let scrolled: HTMLElement | null = null;
    let aligned = false;
    const started = Date.now();
    const margins = new Map<HTMLElement, string>();
    const disclosures = new Map<HTMLDetailsElement, boolean>();
    const locate = () => {
      if (stopped) return;
      if (window.location.pathname === stage.path) {
        if (stage.preview === "schedules") {
          const details = document.querySelector('[data-portal-tour="schedules"]')?.closest("details");
          if (details) { if (!disclosures.has(details)) disclosures.set(details, details.open); details.open = true; }
        }
        const selectors = stage.target.startsWith("nav:") ? [`[data-portal-tour="navigation"] a[href="${stage.target.slice(4)}"]`, `a[data-portal-tour="home-access"][href="${stage.target.slice(4)}"]`] : [`[data-portal-tour="${stage.target}"]`];
        const visible = (item: HTMLElement) => !item.closest('[hidden], [aria-hidden="true"]') && item.getBoundingClientRect().width > 0 && item.getBoundingClientRect().height > 0;
        const primary = selectors.flatMap(selector => [...document.querySelectorAll<HTMLElement>(selector)]).find(visible);
        // A fallback must be a real, loaded unavailability state; absence alone never learns a step.
        const fallback = !primary && stage.unavailable ? [...document.querySelectorAll<HTMLElement>(`[data-portal-tour="${stage.unavailable.target}"]`)].find(visible) : undefined;
        const container = primary ?? fallback;
        if (container && (fallback || !isTourAccess(stage) || tourAccessMatches(stage, container, location.origin))) {
          setUnavailable(Boolean(fallback));
          accessElement.current = container;
          const element = container.getBoundingClientRect().height > window.innerHeight * .4
            && (!isTourAccess(stage) || fallback) ? container.querySelector<HTMLElement>("h1,h2,h3,article") ?? container : container;
          const inHeader = Boolean(container.closest(".portal-header"));
          const inNav = Boolean(container.closest('[data-portal-tour="navigation"]'));
          if (!margins.has(element)) {
            margins.set(element, element.style.scrollMarginTop);
            const headerBottom = tourHeaderBottom();
            element.style.scrollMarginTop = String(headerBottom + 16) + "px";
          }
          const box = element.getBoundingClientRect();
          const v = window.visualViewport;
          const viewTop = v?.offsetTop ?? 0;
          const viewHeight = Math.min(v?.height ?? window.innerHeight, window.innerHeight);
          const fixedHeader = tourHeaderBottom();
          const nav = tourBottomRect();
          const safe = panelSafeInsets(dialog.current);
          const nextInsets = { top: Math.max(12, safe.top + 12, fixedHeader - viewTop + 8), bottom: nav ? Math.max(12, safe.bottom + 12, viewTop + viewHeight - nav.top + 8) : safe.bottom + 12 };
          setInsets(current => current.top === nextInsets.top && current.bottom === nextInsets.bottom ? current : nextInsets);
          const left = Math.max((v?.offsetLeft ?? 0) + 6, box.left - 5);
          const right = Math.min((v?.offsetLeft ?? 0) + (v?.width ?? window.innerWidth) - 6, box.right + 5);
          const top = Math.max(box.top - 5, viewTop + 8, inHeader || step.target === "notifications" ? viewTop + 8 : fixedHeader + 6);
          const bottom = Math.min(box.bottom + 4, viewTop + viewHeight - safe.bottom - 6, !inNav && nav && nav.height > 0 ? nav.top - 8 : Infinity);
          const rect = { left, top, width: right - left, height: bottom - top };
          const placement = positionTour(rect, { left: v?.offsetLeft ?? 0, top: viewTop, width: v?.width ?? window.innerWidth, height: viewHeight }, heightRef.current, nextInsets.top, nextInsets.bottom);
          const clipped = box.top < viewTop + nextInsets.top || box.bottom > viewTop + viewHeight - nextInsets.bottom;
          if (clipped && scrolled !== element && !inHeader && !inNav) {
            // "nearest" aligns to the physical viewport bottom, behind Android's fixed navigation.
            // Only move clipped targets, and align below the header using scroll-margin-top.
            element.scrollIntoView({ block: "start", inline: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); scrolled = element;
          } else if (placement.overlapsTarget && !aligned && !inHeader && !inNav) { element.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" }); aligned = true; }
          if (rect.width > 12 && rect.height > 12 && !placement.overlapsTarget) {
            setTarget(rect); setWaiting(false); setMissing(false); actionLock.current = false;
            if ((fallback || !isTourAccess(stage) && stageIndex === journey.length - 1) && !displayed) { displayed = true; void save({ action: "visit", stepId: step.id }).catch(reason => setError(reason.message)); }
            return;
          }
        }
      }
      accessElement.current = null; setTarget(null); setWaiting(true);
      if (Date.now() - started > 5000) setMissing(true);
    };
    const initial = window.setTimeout(() => { setTarget(null); setWaiting(true); locate(); }, 0);
    const timer = window.setInterval(locate, 120);
    return () => {
      stopped = true; accessElement.current = null;
      for (const [element, margin] of margins) element.style.scrollMarginTop = margin;
      for (const [element, wasOpen] of disclosures) element.open = wasOpen;
      window.clearTimeout(initial); window.clearInterval(timer);
    };
  }, [mode, step, stage, pathname, save, retry, stageIndex, journey.length]);
  useEffect(() => { if (open) card.current?.focus({ preventScroll: true }); }, [open, mode, step?.id, stageIndex]);

  function selectStep(nextIndex: number, nextSteps = steps, capabilities = snapshot?.capabilities) {
    const next = nextSteps[nextIndex];
    setTarget(null); setUnavailable(false); setWaiting(true); setMissing(false); setError(""); actionLock.current = true;
    if (!next || !capabilities) { setWaiting(false); setMode("finished"); return; }
    setMode("running"); setIndex(nextIndex); setStageIndex(0);
    setJourney(tourJourney(next, capabilities, window.location.pathname));
    void save({ action: "move", stepId: next.id }).catch(reason => setError(reason.message));
  }
  function advance() {
    if (actionLock.current || waiting || busy || pendingSaves.current || failedSaves.current.length || recovering || error || !step || !stage) return;
    if (unavailable) { selectStep(index + 1); }
    else if (isTourAccess(stage)) {
      const element = accessElement.current;
      if (!element || !tourAccessMatches(stage, element, location.origin)) { setMissing(true); setWaiting(true); return; }
      if (stage.to) router.push(stage.to, { scroll: false });
      setTarget(null); setWaiting(true); setMissing(false); actionLock.current = true; setStageIndex(value => value + 1);
    } else if (stageIndex < journey.length - 1) { setTarget(null); setWaiting(true); setMissing(false); actionLock.current = true; setStageIndex(value => value + 1); }
    else selectStep(index + 1);
  }
  function previous() {
    if (busy || pendingSaves.current || recovering || error) return;
    if (stageIndex > 0) {
      const previousStage = journey[stageIndex - 1];
      if (window.location.pathname !== previousStage.path) router.push(previousStage.path, { scroll: false });
      setTarget(null); setUnavailable(false); setWaiting(true); setMissing(false); setError(""); actionLock.current = true; setStageIndex(value => value - 1);
    } else if (index > 0) selectStep(index - 1);
  }
  function pause() {
    homeToken.current++;
    setMode("closed"); ownsReadOnly.current = false; setReadOnly(false);
    document.documentElement.dataset.portalTourPreview = ""; window.dispatchEvent(new Event("arez:tour:target"));
  }
  async function defer() {
    if (!step || busy) return;
    setBusy(true);
    try { await save({ action: "defer", stepId: step.id }); selectStep(index + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo guardar el paso pendiente."); }
    finally { setBusy(false); }
  }

  async function begin(full = repeat) {
    setBusy(true); setError("");
    try {
      const body = await save({ action: "start", repeat: full });
      const nextSteps = availableTourSteps(body.capabilities).filter(item => body.state.pending.includes(item.id));
      setRunSteps(nextSteps); selectStep(Math.max(0, nextSteps.findIndex(item => item.id === body.state.current)), nextSteps, body.capabilities);
      ownsReadOnly.current = true; setReadOnly(true); setMode("running");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo iniciar."); }
    finally { setBusy(false); }
  }
  async function close(complete = false) {
    setBusy(true); setError("");
    try {
      const body = await save({ action: complete ? "complete" : "skip" });
      if (complete && body.state.status !== "completed") { setError("Quedaron herramientas pendientes. Retomá el recorrido para completarlas."); return; }
      if (complete) await finishHome();
      setMode("closed");
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo guardar. Podés pausar y continuar después."); }
    finally { if (state.current.status !== "running") { ownsReadOnly.current = false; setReadOnly(false); } setBusy(false); }

  }
  if (!open) return null;
  const position = positionTour(mode === "running" ? target : null, viewport, height, insets.top, insets.bottom);
  const spotlight = mode === "running" && target && !position.overlapsTarget ? target : null;
  const newTools = !repeat && snapshot?.state.status !== "running" && Boolean(snapshot && snapshot.state.pending.length > 0 && snapshot.state.pending.length < availableTourSteps(snapshot.capabilities).length);
  const arrowX = target ? Math.max(position.left + 18, Math.min(position.left + position.width - 18, target.left + target.width / 2)) - viewport.left : 0;
  const arrowY = position.top - viewport.top + (position.arrow === "down" ? Math.min(height, position.maxHeight) : 0);
  const remaining = snapshot ? steps.filter(item => !snapshot.state.covered.includes(item.id)) : [];
  const coveredCount = steps.filter(item => snapshot?.state.covered.includes(item.id)).length;
  const description = unavailable ? stage?.unavailable?.description : access ? "Tocá el acceso resaltado o usá Siguiente." : step?.id === "assistant" && !snapshot?.capabilities.assistant
    ? "Acá encontrás orientación y las opciones disponibles. Las consultas personalizadas dependen de la habilitación y de tu consentimiento."
    : stage?.description ?? step?.description;
  return <dialog ref={dialog} className={styles.dialog} style={{ left: viewport.left, top: viewport.top, width: viewport.width, height: viewport.height }} aria-labelledby="portal-tour-title" aria-describedby="portal-tour-description" onKeyDown={event => {
      if (event.key !== "Tab") return;
      const controls = [...dialog.current!.querySelectorAll<HTMLElement>("button:not(:disabled)")];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === card.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }} onCancel={event => { event.preventDefault(); void close(); }}>
    <svg className={styles.shade} aria-hidden="true" width="100%" height="100%"><defs><mask id="portal-tour-mask"><rect width="100%" height="100%" fill="white" />{spotlight && <rect {...{ x: spotlight.left - viewport.left, y: spotlight.top - viewport.top, width: spotlight.width, height: spotlight.height }} rx="16" fill="black" />}</mask></defs><rect width="100%" height="100%" fill="rgba(0,0,0,.66)" mask="url(#portal-tour-mask)" />{spotlight && <rect x={spotlight.left - viewport.left} y={spotlight.top - viewport.top} width={spotlight.width} height={spotlight.height} rx="16" fill="none" stroke="var(--brand-text)" strokeWidth="1" />}{spotlight && position.arrow && <polygon points={`${arrowX - 6},${arrowY} ${arrowX},${arrowY + (position.arrow === "up" ? -6 : 6)} ${arrowX + 6},${arrowY}`} fill="var(--surface,var(--background,#111))" stroke="var(--border-soft,#8885)" strokeWidth="1" />}</svg>
    {spotlight && access && !waiting && <button type="button" data-tour-access aria-label={`Tocar ${stage?.label}`} className={styles.access} style={{ left: spotlight.left - viewport.left, top: spotlight.top - viewport.top, width: spotlight.width, height: spotlight.height }} onClick={advance}><span className="sr-only">Tocar {stage?.label}</span></button>}
    <section ref={card} tabIndex={-1} aria-labelledby="portal-tour-title" aria-describedby="portal-tour-description" className={styles.card} style={{ left: position.left - viewport.left, top: position.top - viewport.top, width: position.width, height: Math.min(height, position.maxHeight), maxHeight: position.maxHeight }}>
      <div data-tour-heading className={styles.heading}>
        <p className={styles.progress} aria-live="polite">{mode === "running" ? `${step?.group} · ${index + 1} de ${steps.length}` : mode === "finished" ? remaining.length ? "Revisión pendiente" : "Recorrido finalizado" : "Tutorial de la app"}</p>
        {(mode === "running" || returningHome) && <button type="button" className={styles.pause} onClick={pause} aria-label="Pausar y continuar después">Pausar</button>}
        <h2 id="portal-tour-title">{mode === "invitation" ? repeat ? "¿Repetimos el recorrido?" : snapshot?.state.status === "running" ? "Continuá tu recorrido" : newTools ? "Tenés herramientas nuevas" : "Conocé tu app" : mode === "finished" ? remaining.length ? "Quedaron herramientas pendientes" : "¡Ya estás listo!" : access ? `Abrí ${stage?.label}` : step?.title}</h2>
        {mode === "running" && <div className={styles.track} role="progressbar" aria-label="Avance del tutorial" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={coveredCount}><span style={{ width: `${coveredCount / Math.max(1, steps.length) * 100}%` }} /></div>}
      </div>
      <div className={styles.copy}><div data-tour-copy>
        <p id="portal-tour-description">{mode === "invitation" ? newTools ? "Te mostramos sólo lo que se agregó a tu servicio. También podés elegir el recorrido completo." : "Tocá los accesos resaltados o usá Siguiente. Podés pausar y continuar cuando quieras." : mode === "finished" ? remaining.length ? "Podés retomarlas ahora o pausar y continuar después." : "Podés repetirlo desde Perfil → Ajustes → Ayuda. Volvamos a Inicio." : description}</p>
        {waiting && <p role="status" className={styles.progress}>{missing ? "Este elemento todavía no está disponible. No se omite automáticamente." : "Esperando esta herramienta…"}</p>}
        {missing && <button type="button" onClick={() => { setMissing(false); setRetry(value => value + 1); router.refresh(); window.dispatchEvent(new Event("arez:tour:retry")); }}>Reintentar</button>}
        {mode === "finished" && remaining.length > 0 && <ul>{remaining.map(item => <li key={item.id}>{item.title}</li>)}</ul>}
        {(syncing || recovering || returningHome) && <p role="status" className={styles.progress}>{returningHome ? "Volviendo a Inicio…" : "Guardando tu avance…"}</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {error && (returningHome ? <button type="button" onClick={() => { router.push("/portal", { scroll: true }); router.refresh(); window.dispatchEvent(new Event("arez:tour:retry")); }}>Reintentar Inicio</button> : <button type="button" disabled={syncing || recovering} onClick={() => void recover()}>Recuperar conexión</button>)}
        {error && mode === "invitation" && <button type="button" onClick={pause}>Cerrar por ahora</button>}
      </div></div>
      <div data-tour-controls className={styles.controls}>
        {mode === "invitation" ? <><button data-primary disabled={busy || syncing || recovering || Boolean(error) || !snapshot} onClick={() => void begin(newTools || repeat)}>{newTools ? "Ver recorrido completo" : snapshot?.state.status === "running" && !repeat ? "Continuar recorrido" : "Comenzar recorrido"}</button><button disabled={busy} onClick={() => void close()}>Ahora no</button>{newTools ? <button disabled={busy || syncing || recovering || Boolean(error)} onClick={() => void begin(false)}>Ver novedades</button> : snapshot?.state.status === "running" && <button disabled={busy || syncing || recovering || Boolean(error)} onClick={() => void begin(true)}>Ver recorrido completo</button>}</> : mode === "finished" ? remaining.length ? <><button data-primary disabled={busy} onClick={() => selectStep(steps.findIndex(item => item.id === remaining[0].id))}>Retomar pendientes</button><button onClick={pause}>Continuar después</button></> : <button data-primary disabled={busy || returningHome} onClick={() => void close(true)}>Volver a Inicio</button> : <><button disabled={busy || syncing || recovering || Boolean(error) || index === 0 && stageIndex === 0} onClick={previous}>Anterior</button><button data-primary disabled={busy || syncing || recovering || waiting || Boolean(error)} onClick={advance}>{!access && index >= steps.length - 1 ? "Finalizar" : "Siguiente"}</button>{missing ? <button className={styles.skip} disabled={busy} onClick={() => void defer()}>Dejar pendiente</button> : <button className={styles.skip} disabled={busy} onClick={() => void close()}>Omitir</button>}</>}
      </div>
    </section>
  </dialog>;
}
