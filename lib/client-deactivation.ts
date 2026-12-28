import type { Student } from "@/types/gestion";

/** UI confirmation shared by both entry points; server retains all lifecycle rules. */
export async function deactivateClient(id: string, name: string): Promise<Student | null> {
  if (!window.confirm(`¿Dar de baja a ${name}?\n\nDejará de aparecer en la gestión activa y no recibirá nueva planificación. Su historial se conservará y podrás reactivarlo editando su estado.`)) return null;
  const response = await fetch(`/api/alumnos/${encodeURIComponent(id)}`, { method: "DELETE" });
  const result = await response.json() as { student?: Student; error?: string };
  if (!response.ok || !result.student) throw Error(result.error ?? "No se pudo dar de baja al cliente.");
  return result.student;
}
