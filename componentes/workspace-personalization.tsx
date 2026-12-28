"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import type { CoachSettings } from "@/types/gestion";
import { AppBrandIdentity } from "./app-brand-identity";
import { inputClass } from "./module-shell";
import { allowedLogoModes, BM_DEFAULT_ACCENT, MAX_WORKSPACE_NAME_LENGTH, MAX_WORKSPACE_SUBTITLE_LENGTH, normalizeAccentColor, resolveWorkspaceBranding, workspaceAccentColor, workspaceBrandingVariables, type WorkspaceLogoMode, type WorkspaceSubtitleMode } from "@/lib/workspace-branding";
import { workspaceLogoMetadataError } from "@/lib/workspace-logo-upload";
import styles from "./workspace-personalization.module.css";
const presets = [["Dorado ArezGES", BM_DEFAULT_ACCENT], ["Azul", "#3B82F6"], ["Verde", "#22C55E"], ["Violeta", "#8B5CF6"], ["Rojo", "#EF4444"], ["Celeste", "#06B6D4"]] as const;
const logos: Record<WorkspaceLogoMode, string> = { DEFAULT: "Logo ArezGES", WHITE: "Blanco", ACCENT: "Color principal", CUSTOM: "Logo propio" };
export function WorkspacePersonalization({ value, onChange, file, onFile, onRemoveLogo, ready, saving, dirty, saved, error }: { value: CoachSettings; onChange: (next: Partial<CoachSettings>) => void; file: File | null; onFile: (file: File) => void; onRemoveLogo: () => void; ready: boolean; saving: boolean; dirty: boolean; saved?: boolean; error?: string }) {
  const root = useRef<HTMLFieldSetElement>(null);
  const [localLogo, setLocalLogo] = useState("");
  const [fileError, setFileError] = useState("");
  useEffect(() => () => { if (localLogo) URL.revokeObjectURL(localLogo); }, [localLogo]);
  useEffect(() => {
    const element = root.current; if (!element) return;
    function measure() { const rect = element!.getBoundingClientRect(); element!.style.setProperty("--personalization-left", `${Math.max(0, rect.left)}px`); element!.style.setProperty("--personalization-width", `${rect.width}px`); }
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); window.addEventListener("resize", measure); window.addEventListener("scroll", measure, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure); };
  }, []);
  const premium = value.brandingPlan === "PREMIUM";
  const branding = resolveWorkspaceBranding(value, value.brandingPlan);
  const preview = file && localLogo && value.logoMode === "CUSTOM" ? { ...branding, logoMode: "CUSTOM" as const, customLogoUrl: "local-draft" } : branding;
  const hasLogo = Boolean(file || value.customLogoUrl);
  const subtitleMode = value.subtitleMode ?? "DEFAULT";
  return <fieldset ref={root} disabled={!ready || saving} className={`workspace-brand ${styles.root}`} style={workspaceBrandingVariables(value.accentColor) as CSSProperties}>
    <aside className={styles.preview} aria-label="Vista previa de personalización">
      <small>Vista previa{dirty ? " · sin guardar" : ""}</small>
      <div className={styles.previewIdentity}><AppBrandIdentity branding={preview} cachedLogo={file ? localLogo : undefined} /><span className={styles.colorSample} style={{ backgroundColor: workspaceAccentColor(value.accentColor), color: workspaceBrandingVariables(value.accentColor)["--bm-accent-contrast"] }}>Aa</span></div>
    </aside>
    <div className={styles.controls}>
      <section><h2>Identidad del espacio</h2><p>Tu marca se muestra en tu cabecera y en el portal de tus clientes.</p>
        <label>Nombre de tu espacio<input className={inputClass} value={value.systemName} placeholder="ArezGES" maxLength={MAX_WORKSPACE_NAME_LENGTH} disabled={!premium} onChange={e => onChange({ systemName: e.target.value })} /></label>
        <small>{premium ? "Máximo 36 caracteres. Si lo dejás vacío, se usará ArezGES." : "Nombre personalizado disponible en PREMIUM."}</small>
        <label>Subtítulo<select className={inputClass} value={premium ? subtitleMode : "DEFAULT"} onChange={e => onChange({ subtitleMode: e.target.value as WorkspaceSubtitleMode })}><option value="DEFAULT">Original de ArezGES</option><option value="CUSTOM" disabled={!premium}>Personalizado · PREMIUM</option><option value="HIDDEN" disabled={!premium}>Sin subtítulo · PREMIUM</option></select></label>
        {premium && subtitleMode === "CUSTOM" && <label>Subtítulo personalizado<input className={inputClass} value={value.customSubtitle ?? ""} maxLength={MAX_WORKSPACE_SUBTITLE_LENGTH} required onChange={e => onChange({ customSubtitle: e.target.value })} aria-describedby="workspace-subtitle-count" /><small id="workspace-subtitle-count">{(value.customSubtitle ?? "").length}/50 caracteres</small></label>}
        {!premium && <small>Personalizar u ocultar el subtítulo requiere PREMIUM. Tu configuración guardada se conserva.</small>}
      </section>
      <section><h2>Color principal</h2><label>Color seleccionado<div className={styles.colorInputs}><input type="color" aria-label="Selector visual de color principal" value={workspaceAccentColor(value.accentColor)} onChange={e => onChange({ accentColor: e.target.value.toUpperCase() })} /><input className={inputClass} aria-label="Color principal en formato HEX" value={value.accentColor} maxLength={7} onChange={e => onChange({ accentColor: e.target.value.toUpperCase() })} aria-invalid={!normalizeAccentColor(value.accentColor)} /></div></label>
        <small>{normalizeAccentColor(value.accentColor) ? "Formato HEX válido. Se aplica a botones, enlaces y estados activos." : "Ingresá un color HEX de 6 dígitos, por ejemplo #3B82F6."}</small>
        <div className={styles.options} aria-label="Colores sugeridos">{presets.map(([label, color]) => <button type="button" key={color} aria-pressed={workspaceAccentColor(value.accentColor) === color} onClick={() => onChange({ accentColor: color })}><i style={{ backgroundColor: color }} />{label}</button>)}</div>
        <button type="button" className={styles.textButton} onClick={() => onChange({ accentColor: BM_DEFAULT_ACCENT })}>Restablecer color ArezGES</button>
      </section>
      <section><h2>Estilo del logo <small>{value.brandingPlan ?? "STARTER"}</small></h2><div className={styles.logoOptions}>{allowedLogoModes(value.brandingPlan ?? "STARTER").map(mode => <button type="button" key={mode} disabled={mode === "CUSTOM" && !hasLogo} aria-pressed={value.logoMode === mode} onClick={() => onChange({ logoMode: mode })}>{logos[mode]}</button>)}</div>
        {premium && <><div className={styles.upload}>
          {hasLogo && (localLogo || value.customLogoUrl) && <Image unoptimized src={file && localLogo ? localLogo : `/api/workspace/logo/image?source=${encodeURIComponent(value.customLogoUrl)}`} alt="Miniatura de tu logo" width={48} height={48} />}
          <label className={styles.fileButton}><input type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" className="sr-only" onChange={e => { const selected = e.target.files?.[0]; if (selected) { const error = workspaceLogoMetadataError(selected); setFileError(error ?? ""); if (!error) { setLocalLogo(URL.createObjectURL(selected)); onFile(selected); } } e.target.value = ""; }} />{hasLogo ? "Reemplazar logo" : "Subir logo propio"}</label>
          {hasLogo && <button type="button" onClick={() => { setFileError(""); onRemoveLogo(); }}>Eliminar logo</button>}
        </div><small>PNG, JPG o WEBP · máximo 3 MB. Se aplica al guardar.</small></>}
        <button type="button" className={styles.textButton} onClick={() => onChange({ logoMode: "DEFAULT" })}>Volver al logo ArezGES</button>
        {fileError && <p role="alert">{fileError}</p>}
      </section>
    </div>
    <div className={styles.saveBar}><span role={error ? "alert" : "status"}>{error ? "No se guardó. Revisá el aviso del formulario." : dirty ? "Cambios sin guardar" : saved ? "Personalización guardada" : "Sin cambios pendientes"}</span><button type="submit" className="bm-accent-button" disabled={!ready || saving || !dirty}>{saving ? "Guardando…" : "Guardar personalización"}</button></div>
  </fieldset>;
}
