import test from "node:test";
import assert from "node:assert/strict";
import { ANDROID_PDF_UPDATE_MESSAGE, MAX_PDF_BYTES, pdfBase64, performPdfFileAction, type PdfFilePorts, type PdfFileAction } from "../lib/pdf-file-actions.ts";

const pdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n%%EOF");
function fixture(android = false, available = false) {
  const calls: { kind: string; value?: unknown }[] = [];
  const ports: PdfFilePorts = {
    android, nativeAvailable: available,
    nativeExport: async request => { calls.push({ kind: "native", value: request }); return { status: request.action === "save" ? "saved" : "opened" }; },
    save: file => { calls.push({ kind: "browser-save", value: file }); },
    canShare: () => true,
    share: async file => { calls.push({ kind: "browser-share", value: file }); },
  };
  return { ports, calls };
}
test("Android guarda, comparte e imprime los bytes del PDF sin usar DownloadManager ni URLs blob", async () => {
  for (const action of ["save", "share", "print"] as PdfFileAction[]) {
    const { ports, calls } = fixture(true, true);
    await performPdfFileAction(action, pdf, "Rutina Ágil.pdf", ports);
    assert.deepEqual(calls, [{ kind: "native", value: { action, filename: "Rutina Ágil.pdf", base64: pdfBase64(pdf) } }]);
  }
});
test("app antigua necesita actualización para las tres acciones y no intenta una descarga rota", async () => {
  const { ports, calls } = fixture(true, false);
  for (const action of ["save", "share", "print"] as PdfFileAction[]) await assert.rejects(performPdfFileAction(action, pdf, "Rutina.pdf", ports), { message: ANDROID_PDF_UPDATE_MESSAGE });
  assert.deepEqual(calls, []);
});
test("navegadores guardan y comparten un archivo PDF real, con nombre y contenido intactos", async () => {
  const { ports, calls } = fixture();
  assert.equal((await performPdfFileAction("save", pdf, "Planilla.pdf", ports)).status, "download-started");
  await performPdfFileAction("share", pdf, "Planilla.pdf", ports);
  assert.deepEqual(calls.map(call => call.kind), ["browser-save", "browser-share"]);
  for (const call of calls) {
    const file = call.value as File;
    assert.equal(file.name, "Planilla.pdf"); assert.equal(file.type, "application/pdf");
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()), pdf);
  }
  assert.equal((await performPdfFileAction("print", pdf, "Planilla.pdf", ports)).status, "browser-print");
});
test("compartir no disponible informa la alternativa y cancelar no informa un envío", async () => {
  const { ports, calls } = fixture();
  ports.canShare = () => false;
  await assert.rejects(performPdfFileAction("share", pdf, "Planilla.pdf", ports), /Descargá el PDF/);
  assert.deepEqual(calls, []);
  ports.canShare = () => true; ports.share = async () => { throw new DOMException("Cancelado", "AbortError"); };
  assert.equal((await performPdfFileAction("share", pdf, "Planilla.pdf", ports)).status, "cancelled");
  ports.android = true; ports.nativeAvailable = true; ports.nativeExport = async () => ({ status: "cancelled" });
  assert.equal((await performPdfFileAction("save", pdf, "Planilla.pdf", ports)).status, "cancelled");
});
test("archivos inválidos o excesivos no llegan a la plataforma; base64 conserva datos binarios", async () => {
  const { ports, calls } = fixture(true, true);
  for (const bytes of [new Uint8Array(), new TextEncoder().encode("<html>"), new Uint8Array(MAX_PDF_BYTES + 1)]) await assert.rejects(performPdfFileAction("save", bytes, "fake.pdf", ports), /PDF no es válido/);
  assert.deepEqual(calls, []);
  const bytes = Uint8Array.from({ length: 100000 }, (_, index) => index % 256);
  assert.deepEqual(Uint8Array.from(atob(pdfBase64(bytes)), character => character.charCodeAt(0)), bytes);
});
