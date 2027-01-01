"use client";

import { useEffect, useRef, useState } from "react";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";
import type { RoutinePrintPayload } from "@/lib/routine-pdf-model";
import type { RoutinePdfResult } from "@/lib/routine-pdf";
import styles from "./routine-pdf-dialog.module.css";

async function fetchBytes(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, cache: "no-store", credentials: "same-origin" });
  if (!response.ok) throw new Error("No se pudo cargar un recurso del documento.");
  return new Uint8Array(await response.arrayBuffer());
}

async function pngLogo(bytes: Uint8Array, signal: AbortSignal) {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
  try {
    if (signal.aborted) throw new Error("Cancelado");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar el logo.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    return { dataUrl, bytes: new Uint8Array(await (await fetch(dataUrl)).arrayBuffer()), width: canvas.width, height: canvas.height };
  } finally { bitmap.close(); }
}

export function RoutinePdfDialog({ routineId, close }: { routineId: string; close: () => void }) {
  const [payload, setPayload] = useState<RoutinePrintPayload | null>(null);
  const [studentId, setStudentId] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<(RoutinePdfResult & { url: string; logoData?: string; logoWidth?: number; logoHeight?: number }) | null>(null);
  const [error, setError] = useState("");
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
    if (!payload) return;
    const controller = new AbortController();
    let url = "";
    async function generate() {
      const [generator, font] = await Promise.all([import("@/lib/routine-pdf"), fetchBytes("/fonts/routine-pdf/NotoSans-Regular.ttf", controller.signal)]);
      let logo: Awaited<ReturnType<typeof pngLogo>> | undefined;
      try { logo = await pngLogo(await fetchBytes(payload!.brand.logo, controller.signal), controller.signal); } catch { /* Export remains available with the brand name. */ }
      const generated = await generator.createRoutinePdf(payload!, payload!.students.find(student => student.id === studentId)?.name ?? "", font, logo?.bytes);
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(new Blob([new Uint8Array(generated.bytes)], { type: "application/pdf" }));
      setResult({ ...generated, url, logoData: logo?.dataUrl, logoWidth: logo?.width, logoHeight: logo?.height,
        warning: [generated.warning, !logo && "No se pudo cargar el logo. El documento conserva el nombre del entrenador."].filter(Boolean).join(" ") });
      setLoading(false);
    }
    void generate().catch(() => { if (!controller.signal.aborted) { setError("No se pudo generar el PDF. Revisá tu conexión y volvé a intentarlo."); setLoading(false); } });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [payload, studentId]);

  async function print() {
    if (!result || !pagesRef.current) return;
    setError(""); printFrame.current?.remove();
    const frame = document.createElement("iframe"); printFrame.current = frame;
    frame.title = "Documento para imprimir"; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-10000px;border:0";
    // XMLSerializer escapes all routine/student text; no user HTML is interpolated.
    const pages = Array.from(pagesRef.current.querySelectorAll("svg")).map(svg => `<section>${new XMLSerializer().serializeToString(svg)}</section>`).join("");
    frame.srcdoc = `<!doctype html><html lang="es"><head><title>Rutina ArezGES</title><style>@font-face{font-family:RoutinePrint;src:url('${location.origin}/fonts/routine-pdf/NotoSans-Regular.ttf')}@page{size:A4 portrait;margin:0}html,body{margin:0;background:white}section{width:210mm;height:297mm;break-after:page;page-break-after:always;overflow:hidden}section:last-child{break-after:auto;page-break-after:auto}svg{display:block;width:210mm;height:297mm}</style></head><body>${pages}</body></html>`;
    frame.onload = async () => {
      try { await frame.contentDocument?.fonts.ready; frame.contentWindow?.focus(); frame.contentWindow?.print(); }
      catch { setError("La impresión no está disponible en este navegador. Descargá el PDF y abrilo para imprimir."); }
    };
    document.body.appendChild(frame);
  }
  const filename = `${payload?.routine.name || "Rutina"}`.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").slice(0, 100) + ".pdf";
  return <div className={styles.backdrop}>
    <KeyboardDialog as="section" className={styles.dialog} onClose={close} priority={120} aria-labelledby="routine-pdf-title">
      <header className={styles.toolbar}><div><h2 id="routine-pdf-title">Exportar PDF</h2><p>Última versión guardada · A4 vertical</p></div><button type="button" onClick={close}>Cerrar</button></header>
      <div className={styles.controls}>
        {payload && <label>Alumno<select value={studentId} onChange={event => { setStudentId(event.target.value); setLoading(true); setResult(null); setError(""); }}><option value="">Rutina genérica, sin alumno</option>{payload.students.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>}
        {result && !loading && <><a href={result.url} download={filename}>Descargar PDF</a><button type="button" onClick={() => void print()}>Imprimir</button></>}
      </div>
      {loading && <p className={styles.message} role="status">Preparando documento…</p>}
      {error && <div className={styles.message} role="alert">{error} <button type="button" onClick={() => { setPayload(null); setResult(null); setLoading(true); setError(""); setRevision(value => value + 1); }}>Reintentar</button></div>}
      {result?.warning && <p className={styles.message} role="status">{result.warning}</p>}
      {result && !loading && <div ref={pagesRef} className={styles.pages} aria-label="Vista previa del PDF">
        {result.pages.map((page, index) => <svg key={index} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595.28 841.89" role="img" aria-label={`Página ${index + 1} de ${result.pages.length}`}>
          <rect width="595.28" height="841.89" fill="white" />
          <line x1="36" y1="70" x2="559.28" y2="70" stroke={result.color} />
          {result.logoData && <image href={result.logoData} x="36" y={61 - Math.min(36, 42 * result.logoHeight! / result.logoWidth!)} width={Math.min(42, 36 * result.logoWidth! / result.logoHeight!)} height={Math.min(36, 42 * result.logoHeight! / result.logoWidth!)} />}
          {page.lines.map((line, row) => <text key={row} x={line.x} y={line.y + line.size} fontSize={line.size} fontFamily="RoutinePrint" fill={line.accent ? result.color : "#1f1f1f"}>{line.text}</text>)}
        </svg>)}
      </div>}
    </KeyboardDialog>
  </div>;
}
