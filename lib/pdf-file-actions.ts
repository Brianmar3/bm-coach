"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";

export type PdfFileAction = "save" | "share" | "print";
export type PdfFileOutcome = { status: "saved" | "cancelled" | "opened" | "download-started" | "browser-print" };
type NativePdfRequest = { action: PdfFileAction; filename: string; base64: string };
const ArezPdf = registerPlugin<{ exportPdf(request: NativePdfRequest): Promise<PdfFileOutcome> }>("ArezPdf");
export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const ANDROID_PDF_UPDATE_MESSAGE = "Actualizá la aplicación ArezGES para guardar, compartir e imprimir PDF. Esta versión de Android todavía no incluye esa función.";

export type PdfFilePorts = {
  android: boolean; nativeAvailable: boolean;
  nativeExport(request: NativePdfRequest): Promise<PdfFileOutcome>;
  save(file: File): void; canShare(file: File): boolean; share(file: File): Promise<void>;
};

export function pdfBase64(bytes: Uint8Array) {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 32768) chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 32768)));
  return btoa(chunks.join(""));
}

function browserPorts(): PdfFilePorts {
  return {
    android: Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android",
    nativeAvailable: Capacitor.isPluginAvailable("ArezPdf"),
    nativeExport: request => ArezPdf.exportPdf(request),
    save: file => {
      const url = URL.createObjectURL(file), link = document.createElement("a");
      link.href = url; link.download = file.name; document.body.appendChild(link); link.click(); link.remove();
      // A mobile browser may consume the blob after the click handler returns.
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    canShare: file => typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }),
    share: file => navigator.share({ files: [file], title: "Rutina de entrenamiento" }),
  };
}

/** Files remain local. Native Android never sends a blob URL to DownloadManager. */
export async function performPdfFileAction(action: PdfFileAction, bytes: Uint8Array, filename: string, ports = browserPorts()): Promise<PdfFileOutcome> {
  if (!bytes.length || bytes.length > MAX_PDF_BYTES || String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") throw new Error("El PDF no es válido o supera el límite de 20 MB.");
  if (ports.android) {
    if (!ports.nativeAvailable) throw new Error(ANDROID_PDF_UPDATE_MESSAGE);
    return ports.nativeExport({ action, filename, base64: pdfBase64(bytes) });
  }
  if (action === "print") return { status: "browser-print" };
  const file = new File([new Uint8Array(bytes)], filename, { type: "application/pdf" });
  if (action === "save") { ports.save(file); return { status: "download-started" }; }
  if (!ports.canShare(file)) throw new Error("Este navegador no permite compartir archivos. Descargá el PDF y compartilo desde tu visor o la carpeta de descargas.");
  try { await ports.share(file); return { status: "opened" }; }
  catch (error) { if (error instanceof Error && error.name === "AbortError") return { status: "cancelled" }; throw error; }
}
