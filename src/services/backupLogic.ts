// Pure helpers for whole-OS backups: what goes in the file, and how a file is validated before it is restored.
export const BACKUP_FORMAT = 'miku-os-backup';
export const BACKUP_VERSION = 1;
export const LOCAL_PREFIX = 'miku-os:';
/** Caches that are cheap to rebuild and should not travel with a backup. */
export const EXCLUDED_KEYS = ['miku-os:weather:v1'];

export type StoreName = 'kv' | 'tracks' | 'images';
export const STORE_NAMES: StoreName[] = ['kv', 'tracks', 'images'];

/** A value inside the file: plain JSON, or binary data wrapped so JSON can carry it. */
export type Packed = unknown | { $bin: string; mime: string; kind: 'blob' | 'buffer' };

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  created: string;
  local: Record<string, string>;
  idb: Record<StoreName, Array<{ key: string; value: Packed }>>;
}

export const backupKeys = (keys: string[]): string[] => keys.filter((k) => k.startsWith(LOCAL_PREFIX) && !EXCLUDED_KEYS.includes(k)).sort();

export const backupFilename = (d: Date): string => `miku-os-backup-${d.toISOString().slice(0, 10)}.json`;

export type Validation = { ok: true; file: BackupFile } | { ok: false; error: string };

export function validateBackup(text: string): Validation {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  const f = raw as Partial<BackupFile> | null;
  if (!f || typeof f !== 'object' || f.format !== BACKUP_FORMAT) return { ok: false, error: 'That is not a MIKU OS backup.' };
  if (typeof f.version !== 'number' || f.version > BACKUP_VERSION) return { ok: false, error: 'This backup is from a newer MIKU OS. Update first.' };
  if (!f.local || typeof f.local !== 'object' || !f.idb || typeof f.idb !== 'object') return { ok: false, error: 'The backup is missing data.' };
  const local: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.local)) {
    // Only our own keys, only strings — a backup can never write arbitrary storage keys.
    if (k.startsWith(LOCAL_PREFIX) && !EXCLUDED_KEYS.includes(k) && typeof v === 'string') local[k] = v;
  }
  const idb = { kv: [], tracks: [], images: [] } as BackupFile['idb'];
  for (const s of STORE_NAMES) {
    const rows = (f.idb as Record<string, unknown>)[s];
    if (Array.isArray(rows)) idb[s] = rows.filter((r): r is { key: string; value: Packed } => !!r && typeof (r as { key?: unknown }).key === 'string');
  }
  return { ok: true, file: { format: BACKUP_FORMAT, version: f.version, created: String(f.created ?? ''), local, idb } };
}

export interface Summary {
  settings: boolean;
  files: number;
  tracks: number;
  images: number;
  keys: number;
}
export function summarize(f: BackupFile): Summary {
  return {
    settings: 'miku-os:v1' in f.local,
    files: f.idb.kv.length,
    tracks: f.idb.tracks.length,
    images: f.idb.images.length,
    keys: Object.keys(f.local).length,
  };
}

export const isPackedBin = (v: unknown): v is { $bin: string; mime: string; kind: 'blob' | 'buffer' } =>
  !!v && typeof v === 'object' && typeof (v as { $bin?: unknown }).$bin === 'string';
