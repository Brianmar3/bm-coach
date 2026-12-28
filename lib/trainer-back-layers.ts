export type BackLayer = { dismiss: () => void; priority?: number; element?: HTMLElement | null };
type Pop = { stopImmediatePropagation: () => void };
export type BackHistoryPort = {
  url: () => string; state: () => Record<string, unknown> | null;
  push: (state: Record<string, unknown>) => void; back: () => void;
  listen: (handler: (event: Pop) => void) => () => void;
  defer: (task: () => void) => void;
};
const KEY = '__arezgesTrainerLayer';
/** One temporary history entry for the complete overlay stack, never one per render. */
export function createTrainerBackLayers(port: BackHistoryPort) {
  const layers = new Map<symbol, BackLayer & { order: number; url: string }>();
  const owner = `arezges-${Math.random().toString(36).slice(2)}-`;
  let lastUrl = port.url();
  let sequence = 0, queued = false, removeListener: (() => void) | null = null;
  let guard: { token: string; url: string } | null = null;
  let retiringUrl: string | null = null;
  const afterClose: Array<() => void> = [];
  const active = () => [...layers.values()].filter(layer => layer.url === port.url());
  function top() {
    return active().sort((a,b) => {
      if (a.element && b.element && a.element !== b.element) {
        if (a.element.contains(b.element)) return 1;
        if (b.element.contains(a.element)) return -1;
      }
      return (b.priority ?? 0) - (a.priority ?? 0) || b.order - a.order;
    })[0];
  }
  function schedule() { if (!queued) { queued=true; port.defer(() => { queued=false; sync(); }); } }
  function sync() {
    lastUrl=port.url();
    if (guard && (guard.url !== port.url() || port.state()?.[KEY] !== guard.token)) guard=null;
    if (retiringUrl) return;
    if (active().length) {
      if (!guard) {
        guard={token:`${owner}${++sequence}`,url:port.url()};
        port.push({...port.state(),[KEY]:guard.token});
      }
    } else if (guard) {
      retiringUrl=guard.url; guard=null; port.back();
    }
    if (!active().length && !guard && !retiringUrl) afterClose.splice(0).forEach(action => action());
    // Keep one shared listener to skip our retired entry when returning from a real subpage.
  }
  function onPop(event: Pop) {
    const previousUrl=lastUrl;lastUrl=port.url();
    const marker=port.state()?.[KEY];
    if (!guard && !retiringUrl && !active().length && typeof marker === "string" && marker.startsWith(owner) && previousUrl !== port.url()) {
      event.stopImmediatePropagation();port.back();return;
    }
    if (retiringUrl) {
      if (retiringUrl === port.url()) event.stopImmediatePropagation();
      retiringUrl=null; schedule(); return;
    }
    if (guard && guard.url === port.url()) {
      guard=null;
      event.stopImmediatePropagation();
      // Use the existing close callback: busy/dirty guards may keep the layer open.
      top()?.dismiss();
      schedule();
    } else { guard=null; schedule(); }
  }
  return {
    afterClose(action: () => void) { afterClose.push(action); schedule(); },
    register(layer: BackLayer) {
      const id=Symbol();layers.set(id,{...layer,order:++sequence,url:port.url()});
      removeListener ??= port.listen(onPop);
      // Protect the committed window immediately; only cleanup is deferred for Strict Mode.
      if (retiringUrl) schedule(); else sync();
      return () => { layers.delete(id);schedule(); };
    },
  };
}
/** Navigation must wait until the menu's temporary history entry has been retired. */
export function afterTrainerLayersClose(action: () => void) {
  if (shared) shared.afterClose(action); else window.setTimeout(action, 0);
}
export function trainerBackPath(path: string) {
  return !['/','/admin/login','/master'].includes(path) && !/^\/(portal|platform|trainer|join)(\/|$)/.test(path);
}
let shared: ReturnType<typeof createTrainerBackLayers> | undefined;
export function registerTrainerBackLayer(layer: BackLayer) {
  if (typeof window === 'undefined' || !trainerBackPath(window.location.pathname)) return () => {};
  shared ??= createTrainerBackLayers({
    url:()=>window.location.href,
    state:()=>window.history.state,
    push:state=>window.history.pushState(state,'',window.location.href),
    back:()=>window.history.back(),
    listen:handler=>{window.addEventListener('popstate',handler,true);return()=>window.removeEventListener('popstate',handler,true);},
    defer:task=>{window.setTimeout(task,0);},
  });
  return shared.register(layer);
}
