// Safe localStorage wrapper: never throws (private mode / quota / SSR / tests).
const memory = new Map<string, string>();

function ls(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const k = '__miku_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return null;
  }
}

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const store = ls();
    const raw = store ? store.getItem(key) : (memory.get(key) ?? null);
    if (raw == null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    // Arrays (and other non-objects) are returned as stored; spreading them into an object would corrupt them.
    if (Array.isArray(fallback)) return (Array.isArray(parsed) ? parsed : fallback) as T;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return (typeof fallback === 'object' && fallback ? fallback : (parsed as T)) as T;
    return { ...(typeof fallback === 'object' && fallback ? fallback : {}), ...parsed } as T;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  try {
    const store = ls();
    if (store) store.setItem(key, raw);
    else memory.set(key, raw);
  } catch {
    memory.set(key, raw);
  }
}

export function removeKey(key: string): void {
  try {
    ls()?.removeItem(key);
  } catch {
    /* ignore */
  }
  memory.delete(key);
}

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}
