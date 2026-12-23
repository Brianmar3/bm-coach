import { normalizeArgentineWhatsAppPhone } from "./argentine-phone.ts";

/** Comparison only. Never infers an area code or proves account ownership. */
export function signupPhoneIdentity(value: string) {
  const raw = value.trim();
  let digits = raw.replace(/\D/g, "");
  const international = raw.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (international && !digits.startsWith("54")) return digits;
  if (!international && digits.length === 11 && digits.startsWith("9")) digits = digits.slice(1);
  const argentina = normalizeArgentineWhatsAppPhone(digits);
  return argentina && /^[123]\d{9}$/.test(argentina.slice(3)) ? argentina : digits;
}

export const SIGNUP_PHONE_CONFLICT = "No podemos crear otro acceso con esos datos. Si ya tenés cuenta, ingresá o recuperá tu contraseña. Si tu entrenador ya creó una ficha, pedile que habilite el acceso.";
