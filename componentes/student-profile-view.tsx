"use client";
import { TutorialButton } from "@/componentes/portal-tour";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";

import { logoutOfflineTraining } from "@/lib/offline-training-client";
import { PortalProfileFrame, PortalProfileAvatar } from "@/componentes/portal-visuals";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { StudentPhotoEditor } from "@/componentes/student-photo-editor";
import { announceProfilePhoto, readAvatarResponse } from "@/lib/student-profile-photo-client";
import photoStyles from "./student-avatar-page.module.css";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { DEFAULT_PROFILE_AVATAR } from "@/lib/profile-avatars";
import { studentServiceLabel } from "@/lib/student-service";
import type { PortalProfile } from "@/types/portal";
import { PushNotificationsCard } from "@/componentes/push-notifications-card";
import { SettingsIcon, type SettingsIconName } from "@/componentes/settings-icons";
import {
  BmBirthdayIcon,
  BmCalendarIcon,
  BmChevronRightIcon,
  BmClassesIcon,
  BmCloseIcon,
  BmEditIcon,
  BmMailIcon,
  BmPaymentIcon,
  BmSettingsIcon,
  BmShieldCheckIcon,
  BmTargetIcon,
  BmMeasurementsIcon,
  BmRoutineIcon,
  BmLevelIcon,
  BmDiscomfortIcon,
  BmCameraIcon,
  BmUserIcon,
  BmPhoneIcon,
  type BmIconProps,
} from "@/componentes/icons";
import { EXPERIENCE_LEVELS, ONBOARDING_GOALS, TRAINING_EXPERIENCE } from "@/lib/student-onboarding";

const showDate = (value: string) => value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-AR") : "Sin definir";
const infoIcons: Record<string, ComponentType<BmIconProps>> = {
  phone: BmPhoneIcon,
  email: BmMailIcon,
  birth: BmBirthdayIcon,
  goal: BmTargetIcon,
  service: BmClassesIcon,
  plan: BmPaymentIcon,
  joined: BmCalendarIcon,
  status: BmShieldCheckIcon,
};

export function StudentProfileView({ profile: initialProfile }: { profile: PortalProfile }) {
  const [profile, setProfile] = useState(initialProfile);
  const photoChoices = useRef<HTMLDialogElement>(null);
  const [photoDraft, setPhotoDraft] = useState<File | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const photoTrigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  function closePhotoEditor() {
    setPhotoDraft(null);
    requestAnimationFrame(() => photoTrigger.current?.focus({ preventScroll: true }));
  }

  async function uploadProfilePhoto(file: File) {
    const form = new FormData();
    form.set("photo", file);
    const response = await fetch("/api/portal/profile-photo", { method: "POST", body: form });
    const body = await readAvatarResponse(response);
    const photoUrl = body.photoUrl ?? body.url;
    if (!response.ok || body.success === false || !photoUrl) throw new Error(body.error ?? "No se pudo guardar la foto.");
    setProfile(current => ({ ...current, profileImageUrl: photoUrl, avatarPresetId: "", hasProfilePhoto: true }));
    announceProfilePhoto(photoUrl);
    closePhotoEditor();
    router.refresh();
  }

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ phone: profile.phone, email: profile.email, birthDate: profile.birthDate, goal: profile.goal, height: profile.height, weight: profile.weight, experienceLevel: profile.experienceLevel, trainingExperience: profile.trainingExperience, trainingCurrently: profile.trainingCurrently, hasLimitations: profile.hasLimitations, limitations: profile.limitations });
  const settingsRef = useRef<HTMLDivElement>(null);
  const tourSettings = useRef(false);
  useEffect(() => {
    const preview = () => {
      if (document.documentElement.dataset.portalTour === "active" && document.documentElement.dataset.portalTourPreview === "settings-menu") { tourSettings.current = true; setSettingsOpen(true); }
      else if (tourSettings.current) { tourSettings.current = false; setSettingsOpen(false); }
    };
    preview(); window.addEventListener("arez:tour:target", preview);
    return () => window.removeEventListener("arez:tour:target", preview);
  }, []);
  const shown = profile.profileImageUrl || DEFAULT_PROFILE_AVATAR.src;
  const active = profile.status.toLocaleLowerCase("es").includes("activo") && !profile.status.toLocaleLowerCase("es").includes("inactivo");

  useEffect(() => {
    if (!settingsOpen) return;
    const outside = (event: PointerEvent) => { if (document.documentElement.dataset.portalTour !== "active" && !settingsRef.current?.contains(event.target as Node)) setSettingsOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("pointerdown", outside); };
  }, [settingsOpen]);

  async function save() {
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/portal/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const body = await response.json() as { profile?: Pick<PortalProfile, "phone" | "email" | "birthDate" | "goal" | "height" | "weight" | "experienceLevel" | "trainingExperience" | "trainingCurrently" | "hasLimitations" | "limitations">; error?: string };
      if (!response.ok || !body.profile) throw new Error(body.error || "No se pudieron guardar los cambios.");
      setProfile((value) => ({ ...value, ...body.profile }));
      setEditing(false); setMessage("Datos actualizados.");
      window.dispatchEvent(new Event("bm:portal-data-refresh"));
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudieron guardar los cambios."); }
    finally { setSaving(false); }
  }

  return <div  className="mx-auto max-w-4xl space-y-4 pb-3">
    <TutorialButton />
    <PortalProfileFrame>
      <div className="flex items-center gap-4 sm:gap-7">
        <div data-portal-tour="profile" className={photoStyles.profilePhoto}>
          <PortalProfileAvatar src={shown} name={`${profile.firstName} ${profile.lastName}`} />
          <button ref={photoTrigger} type="button" aria-label="Cambiar foto de perfil" aria-haspopup="dialog" aria-controls="profile-photo-choices" className={photoStyles.profileCamera} onClick={() => photoChoices.current?.showModal()}>
            <span><BmCameraIcon size={17} aria-hidden="true" /></span>
          </button>
        </div>
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-black leading-tight sm:text-4xl">{profile.firstName} {profile.lastName}</h1><p className="mt-3 flex items-center gap-2 text-sm text-zinc-400 sm:text-base"><BmCalendarIcon size={18} className="shrink-0 text-yellow-400" />{profile.plan || "Plan sin definir"}</p><p className={`mt-2 text-sm sm:text-base ${active ? "text-emerald-300" : "text-zinc-400"}`}><span className={`mr-2 inline-block size-2.5 rounded-full ${active ? "bg-emerald-400" : "bg-zinc-500"}`} />Cliente {profile.status}</p></div>
        <div ref={settingsRef} className="relative self-start">
          <button data-portal-tour="settings-access" type="button" aria-label="Abrir ajustes" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((value) => !value)} className="grid size-12 place-items-center rounded-2xl border border-yellow-400/45 bg-black/35 text-zinc-100 transition hover:bg-yellow-400/[.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 sm:size-16"><BmSettingsIcon size={28} /></button>
          {settingsOpen && <SettingsMenu onClose={() => setSettingsOpen(false)} />}
        </div>
      </div>
    </PortalProfileFrame>
    <dialog ref={photoChoices} id="profile-photo-choices" aria-labelledby="profile-photo-choices-title" className={photoStyles.photoChoices} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    }}>
      <div className={photoStyles.photoChoicesContent}>
        <div className={photoStyles.photoChoicesHeading}>
          <h2 id="profile-photo-choices-title">Foto de perfil</h2>
          <button type="button" aria-label="Cerrar opciones de foto" onClick={() => photoChoices.current?.close()}><BmCloseIcon size={19} aria-hidden="true" /></button>
        </div>
        <Link href="/portal/perfil/avatar" className={photoStyles.photoChoice} onClick={() => photoChoices.current?.close()}>
          <BmUserIcon size={19} aria-hidden="true" />Elegir avatar
        </Link>
        <button type="button" className={photoStyles.photoChoice} onClick={() => {
          photoChoices.current?.close();
          photoInput.current?.click();
        }}>
          <BmCameraIcon size={19} aria-hidden="true" />Subir foto propia
        </button>
      </div>
    </dialog>
    <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) setPhotoDraft(file);
    }} />
    {photoDraft && <StudentPhotoEditor initialFile={photoDraft} onCancel={closePhotoEditor} onSave={uploadProfilePhoto} />}

    <section className="rounded-[26px] border border-yellow-400/20 bg-[linear-gradient(145deg,#151515,#0a0a0a)] p-4 shadow-[0_15px_35px_rgba(0,0,0,.28)] sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 data-portal-tour="profile-info" className="text-lg font-bold">Información personal y deportiva</h2><button type="button" onClick={() => { setEditing((value) => !value); setMessage(""); }} className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-bold text-yellow-300">{editing ? "Cancelar" : <><BmEditIcon size={17} />Editar</>}</button></div>
      {editing ? <div className="mt-4 grid gap-4 sm:grid-cols-2"><EditField label="Teléfono" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /><EditField label="Correo" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} /><EditField label="Fecha de nacimiento" type="date" value={form.birthDate} onChange={(birthDate) => setForm({ ...form, birthDate })} /><EditNumber label="Altura (cm, opcional)" value={form.height} onChange={(height) => setForm({ ...form, height })} /><EditNumber label="Peso actual (kg, opcional)" value={form.weight} onChange={(weight) => setForm({ ...form, weight })} /><EditSelect label="Objetivo" value={form.goal} values={ONBOARDING_GOALS} onChange={(goal) => setForm({ ...form, goal })} /><EditSelect label="¿Entrenás actualmente?" value={form.trainingCurrently === null ? "" : form.trainingCurrently ? "Sí" : "No"} values={["Sí", "No"]} allowEmpty onChange={(answer) => setForm({ ...form, trainingCurrently: answer === "" ? null : answer === "Sí" })} /><EditSelect label="Nivel" value={form.experienceLevel} values={EXPERIENCE_LEVELS} onChange={(experienceLevel) => setForm({ ...form, experienceLevel })} /><EditSelect label="Experiencia entrenando" value={form.trainingExperience} values={TRAINING_EXPERIENCE} onChange={(trainingExperience) => setForm({ ...form, trainingExperience })} /><label className="flex min-h-12 items-center gap-2 rounded-xl border border-zinc-700 px-3 text-sm text-zinc-300"><input type="checkbox" checked={form.hasLimitations} onChange={(event) => setForm({ ...form, hasLimitations: event.target.checked, limitations: event.target.checked ? form.limitations : "" })} className="accent-yellow-400" />Tengo una molestia o limitación</label>{form.hasLimitations && <EditField label="Molestia o limitación" value={form.limitations} onChange={(limitations) => setForm({ ...form, limitations })} />}<button disabled={saving} onClick={save} className="min-h-12 rounded-xl bg-yellow-400 px-4 font-bold text-black disabled:opacity-60 sm:col-span-2">{saving ? "Guardando…" : "Guardar cambios"}</button></div> : <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black/20"><InfoRow Icon={infoIcons.phone} title="Teléfono" value={profile.phone || "Sin definir"} /><InfoRow Icon={infoIcons.email} title="Correo" value={profile.email || "Sin correo"} /><InfoRow Icon={infoIcons.birth} title="Fecha de nacimiento" value={showDate(profile.birthDate)} /><InfoRow Icon={BmMeasurementsIcon} title="Altura / peso" value={`${profile.height === null ? "Sin informar" : `${profile.height} cm`} · ${profile.weight === null ? "Sin informar" : `${profile.weight} kg`}`} /><InfoRow Icon={infoIcons.goal} title="Objetivo" value={profile.goal || "No definido"} /><InfoRow Icon={BmRoutineIcon} title="Entrena actualmente" value={profile.trainingCurrently === null ? "Sin informar" : profile.trainingCurrently ? "Sí" : "No"} /><InfoRow Icon={BmLevelIcon} title="Nivel y experiencia" value={`${profile.experienceLevel} · ${profile.trainingExperience}`} /><InfoRow Icon={BmDiscomfortIcon} title="Molestias" value={profile.hasLimitations ? profile.limitations : "No informadas"} /><InfoRow Icon={infoIcons.service} title="Tipo de servicio" value={studentServiceLabel(profile.serviceType)} /><InfoRow Icon={infoIcons.plan} title="Plan" value={profile.plan || "Sin definir"} /><InfoRow Icon={infoIcons.joined} title="Fecha de ingreso" value={showDate(profile.joinedAt)} /><InfoRow Icon={infoIcons.status} title="Estado" value={profile.status} last tone={active ? "success" : "default"} /></div>}
      {message && <p role="status" className={`mt-3 text-sm ${message === "Datos actualizados." ? "text-emerald-300" : "text-red-300"}`}>{message}</p>}
    </section>
  </div>;
}

function SettingsMenu({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  async function logout() { setBusy(true); try { if (await logoutOfflineTraining()) window.location.assign("/portal/login?mode=student"); } finally { setBusy(false); } }
  const links: ReadonlyArray<readonly [string, string, SettingsIconName]> = [["Seguridad", "/portal/perfil/seguridad", "security"], ["Privacidad", "/portal/perfil/privacidad", "privacy"], ["Preferencias", "/portal/perfil/preferencias", "preferences"], ["Ayuda", "/portal/perfil/ayuda", "help"]];
  return <KeyboardDialog modal={false} onClose={onClose} role="dialog" aria-label="Ajustes de cuenta" className="fixed inset-x-4 top-[max(5.5rem,env(safe-area-inset-top))] z-[80] max-h-[calc(100dvh-7rem)] overflow-auto rounded-[24px] border border-yellow-400/55 bg-[#111] p-4 shadow-[0_24px_80px_rgba(0,0,0,.8),0_0_24px_rgba(250,204,21,.1)] sm:absolute sm:inset-auto sm:right-0 sm:top-[calc(100%+1rem)] sm:w-80">
    <div className="flex items-start justify-between"><div><h2 className="text-xl font-bold">Ajustes</h2><p className="text-sm text-zinc-500">Cuenta y ajustes</p></div><button type="button" onClick={onClose} aria-label="Cerrar ajustes" className="grid size-10 place-items-center rounded-xl text-zinc-400"><BmCloseIcon size={20} /></button></div>
    <div className="mt-4"><PushNotificationsCard compact /></div><nav className="mt-2 space-y-2">{links.map(([label, href, iconName]) => <Link data-portal-tour={href === "/portal/perfil/ayuda" ? "help-access" : undefined} key={label} href={href} onClick={onClose} className="flex min-h-14 items-center gap-3 rounded-xl border border-white/10 bg-white/[.025] px-4 transition hover:border-yellow-400/30"><SettingsIcon name={iconName} className="size-6 shrink-0 text-yellow-400" /><span className="min-w-0 flex-1 text-sm">{label}</span><BmChevronRightIcon size={18} className="shrink-0 text-zinc-500" /></Link>)}</nav>
    <button disabled={busy} onClick={logout} className="mt-3 flex min-h-14 w-full items-center gap-3 rounded-xl border border-red-400/30 px-4 text-left text-sm text-red-300"><SettingsIcon name="logout" className="size-6 shrink-0" /><span className="min-w-0 flex-1">{busy ? "Cerrando…" : "Cerrar sesión"}</span></button>
  </KeyboardDialog>;
}

function InfoRow({ Icon, title, value, last = false, tone = "default" }: { Icon: ComponentType<BmIconProps>; title: string; value: string; last?: boolean; tone?: "default" | "success" }) { return <div className={`grid min-h-14 grid-cols-[1.5rem_minmax(0,.8fr)_minmax(0,1fr)] items-center gap-3 px-4 py-3 ${last ? "" : "border-b border-white/10"}`}><Icon size={20} className="text-yellow-400" /><span className="text-sm text-zinc-500">{title}</span><span className={`break-words text-right text-sm capitalize ${tone === "success" ? "text-emerald-300" : "text-zinc-100"}`}>{value}</span></div>; }
function EditField({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) { return <label className="text-sm text-zinc-400">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-700 bg-black px-3 py-3 text-white outline-none focus:border-yellow-400" /></label>; }
function EditNumber({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) { return <label className="text-sm text-zinc-400">{label}<input type="number" value={value ?? ""} onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))} className="mt-2 w-full rounded-xl border border-zinc-700 bg-black px-3 py-3 text-white outline-none focus:border-yellow-400" /></label>; }
function EditSelect({ label, value, values, onChange, allowEmpty = false }: { label: string; value: string; values: readonly string[]; onChange: (value: string) => void; allowEmpty?: boolean }) { return <label className="text-sm text-zinc-400">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 text-white outline-none focus:border-yellow-400">{allowEmpty && <option value="">Sin informar</option>}{values.map((item) => <option key={item}>{item}</option>)}</select></label>; }
