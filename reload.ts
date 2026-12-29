/** Data-only candidate retained across Pi's in-process /reload (never editors, contexts or API objects). */
export interface ReloadCandidate {
  text: string;
  session: string;
  leaf: string | null;
  offered: boolean;
  manual: boolean;
}

interface ReloadHandoff<T> {
  save(value: T | undefined): void;
  take(): T | undefined;
  clear(): void;
}

interface HostFramework {
  reloadHandoff<T>(key: string, isCompatible?: (value: unknown) => value is T): ReloadHandoff<T>;
}

// Reuse pi-sigma's shared reload framework; without pi-sigma, reload restoration is a no-op.
const HOST_FRAMEWORK = Symbol.for("pi-sigma:host");
const SLOT = "pi-next:reload-candidate";

function isReloadCandidate(value: unknown): value is ReloadCandidate {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ReloadCandidate>;
  return typeof candidate.text === "string" && !!candidate.text &&
    typeof candidate.session === "string" && !!candidate.session &&
    (typeof candidate.leaf === "string" || candidate.leaf === null) &&
    typeof candidate.offered === "boolean" && typeof candidate.manual === "boolean";
}

function handoff(): ReloadHandoff<ReloadCandidate> | undefined {
  const shared = (globalThis as Record<symbol, unknown>)[HOST_FRAMEWORK];
  if (!shared || typeof shared !== "object") return;
  const create = (shared as Partial<HostFramework>).reloadHandoff;
  if (typeof create !== "function") return;
  return create<ReloadCandidate>(SLOT, isReloadCandidate);
}

export function saveReloadCandidate(candidate: ReloadCandidate | undefined): void {
  handoff()?.save(candidate ? { ...candidate } : undefined);
}

/** Take and clear the handoff. Malformed data is discarded by the shared framework's validation. */
export function takeReloadCandidate(): ReloadCandidate | undefined {
  return handoff()?.take();
}
