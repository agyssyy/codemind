// In-process event bus for workspace events (file changes, preview reloads).
// Works because the dev server is one Node process; a multi-instance deploy
// would swap this for Redis pub/sub behind the same publish() call.
const globalForBus = globalThis as unknown as { codemindBus?: EventTarget };
const bus = globalForBus.codemindBus ?? new EventTarget();
globalForBus.codemindBus = bus;

export function publish(projectId: string, kind: string, payload: unknown = {}) {
  bus.dispatchEvent(new CustomEvent(projectId, { detail: { kind, payload } }));
}

export function subscribe(projectId: string, listener: (kind: string, payload: unknown) => void) {
  const handler = (ev: Event) => {
    const { kind, payload } = (ev as CustomEvent).detail;
    listener(kind, payload);
  };
  bus.addEventListener(projectId, handler);
  return () => bus.removeEventListener(projectId, handler);
}
