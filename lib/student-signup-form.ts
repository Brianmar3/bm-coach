import { recoveryEmail } from "./recovery-email.ts";
import { invitationPasswordValidationError } from "./student-invitation-password.ts";

export type StudentInvitationRegistration = { firstName: string; lastName: string; phone: string; birthDate: string; email: string; username: string; password: string; emailVerification: "verified" | "later" };
export function parseStudentInvitationRegistration(value: unknown): { input: StudentInvitationRegistration | null; error: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { input: null, error: "Revisá los datos ingresados." };
  const data = value as Record<string, unknown>;
  if (Object.keys(data).some((key) => !["firstName", "lastName", "phone", "birthDate", "email", "username", "password", "confirmPassword", "emailVerification"].includes(key))) return { input: null, error: "Revisá los datos ingresados." };
  const emailVerification = data.emailVerification ?? "verified";
  if (emailVerification !== "verified" && emailVerification !== "later") return { input: null, error: "Revisá los datos ingresados." };
  const firstName = typeof data.firstName === "string" ? data.firstName.trim() : "";
  const lastName = typeof data.lastName === "string" ? data.lastName.trim() : "";
  const phone = typeof data.phone === "string" ? data.phone.trim() : "";
  const birthDate = typeof data.birthDate === "string" ? data.birthDate : "";
  const username = typeof data.username === "string" ? data.username.trim().toLocaleLowerCase("es").replace(/\s+/g, "") : "";
  const emptyEmail = data.email === undefined || typeof data.email === "string" && !data.email.trim();
  const email = emptyEmail && emailVerification === "later" ? "" : recoveryEmail(data.email);
  if (email === null) return { input: null, error: "Ingresá un correo válido para verificar la recuperación de tu cuenta." };
  const password = typeof data.password === "string" ? data.password : "";
  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80 || phone.replace(/\D/g, "").length < 6 || phone.length > 40 || !/^[+\d\s().-]+$/.test(phone)) return { input: null, error: "Ingresá nombre, apellido y un teléfono válido." };
  if (birthDate && (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !Number.isFinite(new Date(`${birthDate}T12:00:00Z`).getTime()) || new Date(`${birthDate}T12:00:00Z`).toISOString().slice(0, 10) !== birthDate || birthDate > new Date().toISOString().slice(0, 10))) return { input: null, error: "La fecha de nacimiento no es válida." };
  if (!/^[a-z0-9._@+-]{3,80}$/.test(username)) return { input: null, error: "Elegí un usuario de 3 a 80 caracteres (letras, números, punto, guion o @)." };
  if (emailVerification === "later" && username.includes("@")) return { input: null, error: "Para verificar más tarde, elegí un nombre de usuario sin formato de correo." };
  if (username.includes("@") && username !== email) return { input: null, error: "Elegí un nombre de usuario sin @ o usá el mismo correo que verificaste." };
  if (password !== data.confirmPassword) return { input: null, error: "Las contraseñas no coinciden." };
  return { input: { firstName, lastName, phone, birthDate, email, username, password, emailVerification }, error: "" };
}

export const initialSignupForm = { firstName: "", lastName: "", phone: "", email: "", username: "", password: "", confirmPassword: "" };
export type SignupForm = typeof initialSignupForm;
export function signupStepError(form: SignupForm, step: number, emailVerification: "verified" | "later" = "verified") {
  if (step === 1) {
    if (!form.firstName.trim() || form.firstName.length > 80 || !form.lastName.trim() || form.lastName.length > 80) return "Ingresá nombre y apellido.";
    if (form.phone.replace(/\D/g, "").length < 6 || form.phone.length > 40 || !/^[+\d\s().-]+$/.test(form.phone)) return "Ingresá un teléfono válido.";
  }
  if (step === 2 && form.email.trim() && !recoveryEmail(form.email)) return "Ingresá un correo válido.";
  if (step === 3) {
    const parsed = parseStudentInvitationRegistration({ ...form, emailVerification });
    if (!parsed.input) return parsed.error;
    return invitationPasswordValidationError(form.password) ?? "";
  }
  return "";
}
