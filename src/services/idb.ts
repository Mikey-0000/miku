// Tiny IndexedDB key/value wrapper with an in-memory fallback so the OS still runs
// when IndexedDB is unavailable (private browsing, tests).
const DB_NAME = 'miku-os';
const DB_VERSION = 1;
export type StoreName = 'kv' | 'tracks' | 'images';
const STORES: StoreName[] = ['kv', 'tracks', 'images'];

const fallback: Record<StoreName, Map<string, unknown>> = {
  kv: new Map(),
  tracks: new Map(),
  images: new Map(),
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach((s) => {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const req = run(db.transaction(store, mode).objectStore(store));
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      }),
  );
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await open();
  if (!db) return fallback[store].get(key) as T | undefined;
  return tx<T>(store, 'readonly', (s) => s.get(key));
}

export async function idbSet(store: StoreName, key: string, value: unknown): Promise<void> {
  const db = await open();
  if (!db) {
    fallback[store].set(key, value);
    return;
  }
  await tx(store, 'readwrite', (s) => s.put(value, key));
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  const db = await open();
  if (!db) {
    fallback[store].delete(key);
    return;
  }
  await tx(store, 'readwrite', (s) => s.delete(key));
}

export async function idbAll<T>(store: StoreName): Promise<Array<{ key: string; value: T }>> {
  const db = await open();
  if (!db) return [...fallback[store].entries()].map(([key, value]) => ({ key, value: value as T }));
  return new Promise((resolve) => {
    try {
      const out: Array<{ key: string; value: T }> = [];
      const req = db.transaction(store, 'readonly').objectStore(store).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          out.push({ key: String(cur.key), value: cur.value as T });
          cur.continue();
        } else resolve(out);
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve([]);
    }
  });
}

export async function idbClearAll(): Promise<void> {
  for (const s of STORES) {
    fallback[s].clear();
    const db = await open();
    if (db) await tx(s, 'readwrite', (st) => st.clear());
  }
}
