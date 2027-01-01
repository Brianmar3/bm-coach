import { transitionTour, type TourAction, type TourCapabilities, type TourState } from "./portal-tour.ts";

export type TourSnapshot = { state: TourState; capabilities: TourCapabilities };
export class TourSyncError extends Error {
  snapshot?: TourSnapshot;
  retryable: boolean;
  constructor(message: string, snapshot?: TourSnapshot, retryable = true) { super(message); this.snapshot = snapshot; this.retryable = retryable; }
}
const sameState = (a: TourState, b: TourState) => JSON.stringify(a) === JSON.stringify(b);

/** A lost POST response is reconciled before retrying its revision. Only tutorial metadata is sent. */
export async function commitTourAction(before: TourSnapshot, input: Omit<TourAction, "revision">, transport: {
  read: () => Promise<TourSnapshot>;
  write: (action: TourAction) => Promise<TourSnapshot>;
}) {
  const action = { ...input, revision: before.state.revision };
  const expected = transitionTour(before.state, action, before.capabilities);
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return await transport.write(action); }
    catch (error) {
      if (error instanceof TourSyncError && !error.retryable) throw error;
      const remote = error instanceof TourSyncError && error.snapshot ? error.snapshot : await transport.read();
      if (sameState(remote.state, expected)) return remote;
      if (!sameState(remote.state, before.state)) throw new TourSyncError("El recorrido cambió en otro dispositivo. Pausá y volvé a abrirlo para continuar.", remote, false);
      if (attempt === 1) throw error;
    }
  }
  throw new TourSyncError("No se pudo guardar el avance. Reintentá al recuperar la conexión.");
}

export async function fetchTourSnapshot(action?: TourAction): Promise<TourSnapshot> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("/api/portal/tutorial", action
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action), signal: controller.signal }
      : { cache: "no-store", signal: controller.signal });
    const body = await response.json() as TourSnapshot & { error?: string };
    if (!response.ok) throw new TourSyncError(body.error ?? "No se pudo sincronizar el tutorial.", body.state ? body : undefined, response.status === 409 || response.status >= 500);
    return body;
  } catch (error) {
    if (error instanceof TourSyncError) throw error;
    throw new TourSyncError("Se interrumpió la conexión. Conservamos el avance pendiente para reintentar sin empezar de nuevo.");
  } finally { clearTimeout(timer); }
}
