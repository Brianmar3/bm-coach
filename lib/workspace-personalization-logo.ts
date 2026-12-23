import "server-only";
import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { loadWorkspaceBrandingPlan } from "@/lib/workspace-branding-server";
import { normalizeCustomLogoUrl } from "@/lib/workspace-branding";
import { validateWorkspaceLogoBytes, workspaceLogoMetadataError } from "@/lib/workspace-logo-upload";

export type WorkspaceLogoChange = { url: string; previousUrl?: string };
/** Upload only on Save. The settings transaction commits the reference; failure retires only the new file. */
export async function saveWorkspaceLogoDraft(workspaceId: string, file: File | null, remove: boolean, save: (change: WorkspaceLogoChange) => Promise<Response>) {
  if (await loadWorkspaceBrandingPlan(workspaceId) !== "PREMIUM") return Response.json({ error: "El logo propio requiere PREMIUM." }, { status: 403 });
  let url = "";
  if (file) {
    const metadataError = workspaceLogoMetadataError(file);
    if (metadataError) return Response.json({ error: metadataError }, { status: 400 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = validateWorkspaceLogoBytes(bytes, file.type);
    if (!type) return Response.json({ error: "El archivo no contiene una imagen PNG, JPG o WEBP válida." }, { status: 415 });
    if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: "El almacenamiento de imágenes no está configurado." }, { status: 503 });
    try { url = (await put(`workspace-branding/${workspaceId}/${randomUUID()}.${type.extension}`, Buffer.from(bytes), { access: "private", contentType: type.mime, addRandomSuffix: false })).url; }
    catch { return Response.json({ error: "No se pudo subir el logo. Tus cambios no se guardaron." }, { status: 503 }); }
  } else if (!remove) return Response.json({ error: "Seleccioná un logo válido." }, { status: 400 });
  const change: WorkspaceLogoChange = { url };
  async function retire(value?: string) { const safe = normalizeCustomLogoUrl(value); if (safe) await del(safe).catch(() => {}); }
  try {
    const response = await save(change);
    if (response.ok) await retire(change.previousUrl);
    else await retire(url);
    return response;
  } catch (error) { await retire(url); throw error; }
}
