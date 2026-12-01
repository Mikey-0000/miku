// Pure virtual file system. Everything lives in memory (and IndexedDB via fsStore);
// MIKU OS never touches real system files.
export interface FsFile {
  type: 'file';
  content: string;
  mtime: number;
  /** Optional reference to a blob stored in IndexedDB (audio/images imported by the user). */
  ref?: { store: 'tracks' | 'images'; key: string };
  /** Where the file lived before it was moved to /Trash. */
  origin?: string;
}
export interface FsDir {
  type: 'dir';
  children: Record<string, FsNode>;
  mtime: number;
  origin?: string;
}
export type FsNode = FsFile | FsDir;

export class FsError extends Error {}

export const isHidden = (name: string) => name.startsWith('.');

export function normalize(cwd: string, input: string): string {
  const raw = input.startsWith('/') ? input : `${cwd}/${input}`;
  const out: string[] = [];
  for (const seg of raw.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return '/' + out.join('/');
}

export const split = (path: string): string[] => path.split('/').filter(Boolean);
export const dirname = (path: string) => '/' + split(path).slice(0, -1).join('/');
export const basename = (path: string) => split(path).slice(-1)[0] ?? '';
export const join = (a: string, b: string) => normalize(a, b);

export function getNode(root: FsDir, path: string): FsNode | null {
  let cur: FsNode = root;
  for (const seg of split(path)) {
    if (cur.type !== 'dir') return null;
    const next: FsNode | undefined = cur.children[seg];
    if (!next) return null;
    cur = next;
  }
  return cur;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

function mutate(root: FsDir, fn: (draft: FsDir) => void): FsDir {
  const draft = clone(root);
  fn(draft);
  return draft;
}

function parentOf(draft: FsDir, path: string): { dir: FsDir; name: string } {
  const segs = split(path);
  if (segs.length === 0) throw new FsError('Operation not permitted on root');
  const name = segs[segs.length - 1];
  const parent = getNode(draft, '/' + segs.slice(0, -1).join('/'));
  if (!parent || parent.type !== 'dir') throw new FsError(`No such directory: ${dirname(path)}`);
  return { dir: parent, name };
}

const validName = (name: string) => !!name && !name.includes('/') && name !== '.' && name !== '..' && name.length <= 80;

export function mkdir(root: FsDir, path: string, now = Date.now()): FsDir {
  return mutate(root, (d) => {
    const { dir, name } = parentOf(d, path);
    if (!validName(name)) throw new FsError(`Invalid name: ${name}`);
    if (dir.children[name]) throw new FsError(`Already exists: ${path}`);
    dir.children[name] = { type: 'dir', children: {}, mtime: now };
    dir.mtime = now;
  });
}

export function mkdirp(root: FsDir, path: string, now = Date.now()): FsDir {
  let cur = '';
  let out = root;
  for (const seg of split(path)) {
    cur += '/' + seg;
    if (!getNode(out, cur)) out = mkdir(out, cur, now);
  }
  return out;
}

export function writeFile(root: FsDir, path: string, content: string, now = Date.now(), ref?: FsFile['ref']): FsDir {
  return mutate(root, (d) => {
    const { dir, name } = parentOf(d, path);
    if (!validName(name)) throw new FsError(`Invalid name: ${name}`);
    const existing = dir.children[name];
    if (existing?.type === 'dir') throw new FsError(`Is a directory: ${path}`);
    dir.children[name] = { type: 'file', content, mtime: now, ...(ref ? { ref } : existing?.type === 'file' && existing.ref ? { ref: existing.ref } : {}) };
    dir.mtime = now;
  });
}

export function removeNode(root: FsDir, path: string, now = Date.now()): FsDir {
  return mutate(root, (d) => {
    const { dir, name } = parentOf(d, path);
    if (!dir.children[name]) throw new FsError(`No such file or directory: ${path}`);
    delete dir.children[name];
    dir.mtime = now;
  });
}

export function renameNode(root: FsDir, from: string, to: string, now = Date.now()): FsDir {
  if (from === to) return root;
  if (to.startsWith(from + '/')) throw new FsError('Cannot move a folder into itself');
  return mutate(root, (d) => {
    const src = parentOf(d, from);
    const node = src.dir.children[src.name];
    if (!node) throw new FsError(`No such file or directory: ${from}`);
    const dst = parentOf(d, to);
    if (!validName(dst.name)) throw new FsError(`Invalid name: ${dst.name}`);
    if (dst.dir.children[dst.name]) throw new FsError(`Already exists: ${to}`);
    delete src.dir.children[src.name];
    dst.dir.children[dst.name] = node;
    src.dir.mtime = dst.dir.mtime = now;
  });
}

export interface Entry {
  name: string;
  path: string;
  node: FsNode;
}

export function list(root: FsDir, path: string, showHidden = false): Entry[] {
  const node = getNode(root, path);
  if (!node || node.type !== 'dir') throw new FsError(`Not a directory: ${path}`);
  return Object.entries(node.children)
    .filter(([name]) => showHidden || !isHidden(name))
    .map(([name, n]) => ({ name, path: join(path, name), node: n }))
    .sort((a, b) => (a.node.type === b.node.type ? a.name.localeCompare(b.name, undefined, { numeric: true }) : a.node.type === 'dir' ? -1 : 1));
}

/** Pick a free name like "untitled", "untitled 2", "untitled 3"… */
export function uniqueName(root: FsDir, dirPath: string, base: string, ext = ''): string {
  const dir = getNode(root, dirPath);
  if (!dir || dir.type !== 'dir') return base + ext;
  let n = 1;
  let name = base + ext;
  while (dir.children[name]) {
    n += 1;
    name = `${base} ${n}${ext}`;
  }
  return name;
}

export function walk(root: FsDir, from = '/'): Entry[] {
  const out: Entry[] = [];
  const visit = (path: string, node: FsNode) => {
    if (node.type !== 'dir') return;
    for (const [name, child] of Object.entries(node.children)) {
      const p = join(path, name);
      out.push({ name, path: p, node: child });
      visit(p, child);
    }
  };
  const start = getNode(root, from);
  if (start) visit(from, start);
  return out;
}

const join2 = (dir: string, name: string) => (dir === '/' ? '' : dir) + '/' + name;

/** Move `from` into the directory `toDir`, picking a free name on collision. Returns the new tree and the new path. */
export function moveNode(root: FsDir, from: string, toDir: string, now = Date.now()): { root: FsDir; to: string } {
  const node = getNode(root, from);
  if (!node) throw new FsError(`No such file or directory: ${from}`);
  const target = getNode(root, toDir);
  if (!target || target.type !== 'dir') throw new FsError(`Not a directory: ${toDir}`);
  if (toDir === from || toDir.startsWith(from + '/')) throw new FsError('Cannot move a folder into itself');
  if (dirname(from) === (toDir === '/' ? '/' : toDir)) return { root, to: from };
  const base = basename(from);
  const dot = base.lastIndexOf('.');
  const name = target.children[base] ? (dot > 0 && node.type === 'file' ? uniqueName(root, toDir, base.slice(0, dot), base.slice(dot)) : uniqueName(root, toDir, base)) : base;
  const to = join2(toDir, name);
  return { root: renameNode(root, from, to, now), to };
}

/** Move to /Trash (renaming on collision) and remember where it came from so it can be restored. */
export function trashNode(root: FsDir, path: string, now = Date.now()): FsDir {
  if (path === '/Trash' || path.startsWith('/Trash/')) throw new FsError('Already in the Trash');
  const moved = moveNode(root, path, '/Trash', now);
  return mutate(moved.root, (d) => {
    const n = getNode(d, moved.to);
    if (n) n.origin = path;
  });
}

/** Put a trashed item back where it came from (recreating missing folders). Falls back to /Documents with no recorded origin. */
export function restoreNode(root: FsDir, trashPath: string, now = Date.now()): { root: FsDir; to: string } {
  if (!trashPath.startsWith('/Trash/')) throw new FsError('Not in the Trash');
  const node = getNode(root, trashPath);
  if (!node) throw new FsError(`No such file or directory: ${trashPath}`);
  const dir = node.origin ? dirname(node.origin) : '/Documents';
  const prepared = mkdirp(root, dir, now);
  const moved = moveNode(prepared, trashPath, dir, now);
  const out = mutate(moved.root, (d) => {
    const n = getNode(d, moved.to);
    if (n) delete n.origin;
  });
  return { root: out, to: moved.to };
}
