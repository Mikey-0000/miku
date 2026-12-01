// Export / import everything MIKU OS stores on this device as one JSON file.
import { idbAll, idbClearAll, idbSet } from './idb';
import { BACKUP_FORMAT, BACKUP_VERSION, STORE_NAMES, backupFilename, backupKeys, isPackedBin, validateBackup, type BackupFile, type Packed, type StoreName } from './backupLogic';

const toB64 = (buf: ArrayBuffer): string => {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pack(v: unknown): Promise<Packed> {
  if (v instanceof Blob) return { $bin: toB64(await v.arrayBuffer()), mime: v.type, kind: 'blob' };
  if (v instanceof ArrayBuffer) return { $bin: toB64(v), mime: '', kind: 'buffer' };
  if (ArrayBuffer.isView(v)) return { $bin: toB64(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) as ArrayBuffer), mime: '', kind: 'buffer' };
  if (Array.isArray(v)) return Promise.all(v.map(pack));
  if (v && typeof v === 'object') return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await pack(x)])));
  return v;
}
function unpack(v: Packed): unknown {
  if (isPackedBin(v)) {
    const bytes = fromB64(v.$bin);
    return v.kind === 'blob' ? new Blob([bytes as BlobPart], { type: v.mime }) : (bytes.buffer as ArrayBuffer);
  }
  if (Array.isArray(v)) return v.map(unpack);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)]));
  return v;
}

export async function buildBackup(): Promise<BackupFile> {
  const local: Record<string, string> = {};
  const keys = backupKeys(Object.keys(localStorage));
  for (const k of keys) local[k] = localStorage.getItem(k) ?? '';
  const idb = { kv: [], tracks: [], images: [] } as BackupFile['idb'];
  for (const s of STORE_NAMES) idb[s] = await Promise.all((await idbAll<unknown>(s)).map(async (r) => ({ key: r.key, value: await pack(r.value) })));
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, created: new Date().toISOString(), local, idb };
}

export async function downloadBackup(): Promise<{ name: string; bytes: number }> {
  const text = JSON.stringify(await buildBackup());
  const name = backupFilename(new Date());
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { name, bytes: text.length };
}

/** Replaces this device's data with the backup's. The caller reloads afterwards. */
export async function restoreBackup(text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = validateBackup(text);
  if (!v.ok) return v;
  for (const k of backupKeys(Object.keys(localStorage))) localStorage.removeItem(k);
  for (const [k, val] of Object.entries(v.file.local)) localStorage.setItem(k, val);
  await idbClearAll();
  for (const s of STORE_NAMES as StoreName[]) for (const r of v.file.idb[s]) await idbSet(s, r.key, unpack(r.value));
  return { ok: true };
}
