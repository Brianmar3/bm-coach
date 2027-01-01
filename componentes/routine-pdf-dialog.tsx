"use client";

import { useEffect, useRef, useState } from "react";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";
import { DEFAULT_ROUTINE_PDF_OPTIONS, printFill, type RoutinePdfOptions, type RoutinePrintPayload } from "@/lib/routine-pdf-model";
import type { RoutinePdfResult } from "@/lib/routine-pdf";
import { performPdfFileAction, type PdfFileAction } from "@/lib/pdf-file-actions";
import styles from "./routine-pdf-dialog.module.css";

async function fetchBytes(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, cache: "no-store", credentials: "same-origin" });
  if (!response.ok) throw new Error("No se pudo cargar un recurso del documento.");
  return new Uint8Array(await response.arrayBuffer());
}

async function pngLogo(bytes: Uint8Array, signal: AbortSignal, monochrome = false) {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
  try {
    if (signal.aborted) throw new Error("Cancelado");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar el logo.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (monochrome) {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let index = 0; index < pixels.data.length; index += 4) {
        const gray = Math.round(pixels.data[index] * .2126 + pixels.data[index + 1] * .7152 + pixels.data[index + 2] * .0722);
        pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = gray;
      }
      context.putImageData(pixels, 0, 0);
    }
    const dataUrl = canvas.toDataURL("image/png");
    return { dataUrl, bytes: new Uint8Array(await (await fetch(dataUrl)).arrayBuffer()), width: canvas.width, height: canvas.height };
  } finally { bitmap.close(); }
}

export function RoutinePdfDialog({ routineId, close }: { routineId: string; close: () => void }) {
  const [payload, setPayload] = useState<RoutinePrintPayload | null>(null);
  const [studentId, setStudentId] = useState("");
  const [options, setOptions] = useState<RoutinePdfOptions>(DEFAULT_ROUTINE_PDF_OPTIONS);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<(RoutinePdfResult & { logoData?: string; logoWidth?: number; logoHeight?: number }) | null>(null);
  const [error, setError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const actionInFlight = useRef(false);
  const [loading, setLoading] = useState(true);
  const pagesRef = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement | null>(null);
  useEffect(() => () => { printFrame.current?.remove(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/rutinas/${encodeURIComponent(routineId)}/export`, { signal: controller.signal, cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo cargar la rutina."); return data as RoutinePrintPayload; })
      .then(data => { if (!controller.signal.aborted) { setPayload(data); setStudentId(""); } })
      .catch(reason => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : "No se pudo cargar la rutina."); setLoading(false); } });
    return () => controller.abort();
  }, [routineId, revision]);
  useEffect(() => {
    if (!payload || options.dayIds?.length === 0) return;
    const controller = new AbortController();

    async function generate() {
      const [generator, font, boldFont] = await Promise.all([import("@/lib/routine-pdf"), fetchBytes("/fonts/routine-pdf/NotoSans-Regular.ttf", controller.signal), options.format === "sheet" ? fetchBytes("/fonts/routine-pdf/NotoSans-Bold.ttf", controller.signal) : undefined]);
      let logo: Awaited<ReturnType<typeof pngLogo>> | undefined;
      try { logo = await pngLogo(await fetchBytes(payload!.brand.logo, controller.signal), controller.signal, options.color === "monochrome"); } catch { /* Export remains available with the brand name. */ }
      const generated = await generator.createRoutinePdf(payload!, payload!.students.find(student => student.id === studentId)?.name ?? "", font, logo?.bytes, options, boldFont);
      if (controller.signal.aborted) return;

      setResult({ ...generated, logoData: logo?.dataUrl, logoWidth: logo?.width, logoHeight: logo?.height,
        warning: [generated.warning, !logo && "No se pudo cargar el logo. El documento conserva el nombre del entrenador."].filter(Boolean).join(" ") });
      setLoading(false);
    }
    void generate().catch(() => { if (!controller.signal.aborted) { setError("No se pudo generar el PDF. Revisá tu conexión y volvé a intentarlo."); setLoading(false); } });
    return () => controller.abort();
  }, [payload, studentId, options]);

  function configure(patch: Partial<RoutinePdfOptions>) {
    const next = { ...options, ...patch };
    setOptions(next); setResult(null); setError(""); setActionMessage(""); setLoading(next.dayIds?.length !== 0);
  }

  async function printBrowser() {
    if (!result || !pagesRef.current) return;
    setError(""); printFrame.current?.remove();
    const frame = document.createElement("iframe"); printFrame.current = frame;
    frame.title = "Documento para imprimir"; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-10000px;border:0";
    // XMLSerializer escapes all routine/student text; no user HTML is interpolated.
    const pages = Array.from(pagesRef.current.querySelectorAll("svg")).map(svg => `<section>${new XMLSerializer().serializeToString(svg)}</section>`).join("");
    const landscape = result.width > result.height;
    const paperWidth = landscape ? 297 : 210, paperHeight = landscape ? 210 : 297;
    frame.srcdoc = `<!doctype html><html lang="es"><head><title>Rutina ArezGES</title><style>@font-face{font-family:RoutinePrint;src:url('${location.origin}/fonts/routine-pdf/NotoSans-Regular.ttf')}@font-face{font-family:RoutinePrint;src:url('${location.origin}/fonts/routine-pdf/NotoSans-Bold.ttf');font-weight:700}@page{size:A4 ${landscape ? "landscape" : "portrait"};margin:0}html,body{margin:0;background:white}section{width:${paperWidth}mm;height:${paperHeight}mm;break-after:page;page-break-after:always;overflow:hidden}section:last-child{break-after:auto;page-break-after:auto}svg{display:block;width:${paperWidth}mm;height:${paperHeight}mm}</style></head><body>${pages}</body></html>`;
    frame.onload = async () => {
      try { await frame.contentDocument?.fonts.ready; frame.contentWindow?.focus(); frame.contentWindow?.print(); }
      catch { setError("La impresión no está disponible en este navegador. Descargá el PDF y abrilo para imprimir."); }
    };
    document.body.appendChild(frame);
  }
  async function fileAction(action: PdfFileAction) {
    if (!result || actionInFlight.current) return;
    actionInFlight.current = true; setActionBusy(true); setError(""); setActionMessage("");
    try {
      const outcome = await performPdfFileAction(action, result.bytes, filename);
      if (outcome.status === "browser-print") await printBrowser();
      else setActionMessage(outcome.status === "saved" ? "PDF guardado." : outcome.status === "download-started" ? "Descarga iniciada." : outcome.status === "cancelled" ? "Operación cancelada." : action === "share" ? "Elegí la aplicación para compartir el PDF." : "Impresión abierta.");
    } catch (error) { setError(error instanceof Error ? error.message : "No se pudo completar la acción del PDF."); }
    finally { actionInFlight.current = false; setActionBusy(false); }
  }
  const filename = `${payload?.routine.name || "Rutina"}`.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").slice(0, 100) + (options.format === "sheet" ? "-planilla.pdf" : "-detallado.pdf");
  return <div className={styles.backdrop}>
    <KeyboardDialog as="section" className={styles.dialog} onClose={close} priority={120} aria-labelledby="routine-pdf-title">
      <header className={styles.toolbar}><div><h2 id="routine-pdf-title">Exportar PDF</h2><p>Última versión guardada · A4 {options.orientation === "landscape" ? "horizontal" : "vertical"}</p></div><button type="button" onClick={close}>Cerrar</button></header>
      <div className={styles.controls}>
        <label>Formato<select value={options.format} onChange={event => configure({ format: event.target.value as RoutinePdfOptions["format"] })}><option value="sheet">Planilla imprimible</option><option value="detailed">PDF detallado</option></select></label>
        {payload && <label>Alumno<select value={studentId} onChange={event => { setStudentId(event.target.value); setLoading(true); setResult(null); setError(""); }}><option value="">Rutina genérica, sin alumno</option>{payload.students.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>}
      </div>
      <details className={styles.settings}><summary>Opciones de impresión</summary><div className={styles.controls}>
        <label>Color<select value={options.color} onChange={event => configure({ color: event.target.value as RoutinePdfOptions["color"] })}><option value="brand">Colores del gimnasio</option><option value="monochrome">Blanco y negro</option></select></label>
        <label>Orientación<select value={options.orientation} onChange={event => configure({ orientation: event.target.value as RoutinePdfOptions["orientation"] })}><option value="portrait">Vertical</option><option value="landscape">Horizontal</option></select></label>
        {payload && <label>Días<select value={options.dayIds ? "selected" : "all"} onChange={event => configure({ dayIds: event.target.value === "all" ? undefined : payload.routine.days.map(day => day.id) })}><option value="all">Todos los días</option><option value="selected">Días seleccionados</option></select></label>}
        {payload && options.dayIds && <fieldset className={styles.days}><legend>Días a exportar</legend>{payload.routine.days.map(day => <label key={day.id}><input type="checkbox" checked={options.dayIds!.includes(day.id)} onChange={event => configure({ dayIds: event.target.checked ? [...options.dayIds!, day.id] : options.dayIds!.filter(id => id !== day.id) })} />Día {day.dayNumber} · {day.name}</label>)}</fieldset>}
      </div></details>
      {options.format === "sheet" && payload?.routine.durationWeeks != null && payload.routine.durationWeeks > (options.orientation === "landscape" ? 8 : 6) && <p className={styles.message}>El seguimiento continúa en grupos de semanas para mantener casilleros legibles.</p>}
      <div className={styles.actions}>
        {result && !loading && <><button type="button" className={styles.download} disabled={actionBusy} onClick={() => void fileAction("save")}>Descargar PDF</button><button type="button" disabled={actionBusy} onClick={() => void fileAction("share")}>Compartir PDF</button><button type="button" disabled={actionBusy} onClick={() => void fileAction("print")}>Imprimir</button></>}
      </div>
      {options.dayIds?.length === 0 && <p role="status" className={styles.message}>Seleccioná al menos un día.</p>}
      {actionMessage && <p role="status" className={styles.message}>{actionMessage}</p>}
      {actionBusy && <p role="status" className={styles.message}>Abriendo opciones del PDF…</p>}
      {loading && <p className={styles.message} role="status">Preparando documento…</p>}
      {error && <div className={styles.message} role="alert">{error} <button type="button" onClick={() => { setPayload(null); setResult(null); setLoading(true); setError(""); setRevision(value => value + 1); }}>Reintentar</button></div>}
      {result?.warning && <p className={styles.message} role="status">{result.warning}</p>}
      {result && !loading && <div ref={pagesRef} className={styles.pages} aria-label="Vista previa del PDF">
        {result.pages.map((page, index) => <svg key={index} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${result.width} ${result.height}`} role="img" aria-label={`Página ${index + 1} de ${result.pages.length}`}>
          <rect width={result.width} height={result.height} fill="white" />
          <line x1="36" y1="70" x2={result.width - 36} y2="70" stroke={result.color} />
          {result.logoData && result.logoBox && <image href={result.logoData} {...result.logoBox} />}
          {page.shades?.map((box, index) => <rect key={"shade-" + index} x={box.x} y={box.y} width={box.width} height={box.height} fill={printFill(box.fill, result.decorColor)} />)}
          {page.rules?.map((rule, index) => <line key={"rule-" + index} x1={rule.x1} y1={rule.y1} x2={rule.x2} y2={rule.y2} stroke="#8c8c8c" strokeWidth="0.4" />)}
          {page.lines.map((line, row) => <text key={row} x={line.x} y={line.y + line.size} fontSize={line.size} fontFamily="RoutinePrint" fontWeight={line.bold ? 700 : 400} fill={line.tone === "white" ? "#ffffff" : line.accent ? result.color : "#1f1f1f"}>{line.text}</text>)}
        </svg>)}
      </div>}
    </KeyboardDialog>
  </div>;
}
