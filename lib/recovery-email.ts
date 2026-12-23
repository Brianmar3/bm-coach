/** Shared syntax only: a contact or pending address never proves ownership. */
export function recoveryEmail(value: unknown) {
  if (typeof value !== "string" || value.length > 254) return null;
  const email = value.trim().toLowerCase();
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(email)
    && email.indexOf("@") <= 64 && !email.split("@")[0].split(".").some((part) => !part) ? email : null;
}
