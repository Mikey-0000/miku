// Minimal MP4/M4A tag reader (title, artist, album, cover art) — enough for iTunes/yt-dlp style files.
export interface Mp4Tags { title?: string; artist?: string; album?: string; picture?: { mime: string; data: Uint8Array } }

const dec = new TextDecoder('utf-8');
const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const tag = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

interface Box { type: string; start: number; end: number; body: number }

function* boxes(b: Uint8Array, from: number, to: number): Generator<Box> {
  let o = from;
  while (o + 8 <= to) {
    let size = u32(b, o);
    const type = tag(b, o + 4);
    let hdr = 8;
    if (size === 1 && o + 16 <= to) { size = u32(b, o + 8) * 4294967296 + u32(b, o + 12); hdr = 16; }
    else if (size === 0) size = to - o;
    if (size < hdr || o + size > to) return;
    yield { type, start: o, end: o + size, body: o + hdr };
    o += size;
  }
}

function find(b: Uint8Array, from: number, to: number, type: string): Box | null {
  for (const x of boxes(b, from, to)) if (x.type === type) return x;
  return null;
}

/** Returns {} for anything that is not a readable MP4 — tags are always optional. */
export function readMp4Tags(b: Uint8Array): Mp4Tags {
  const out: Mp4Tags = {};
  try {
    const moov = find(b, 0, b.length, 'moov');
    const udta = moov && find(b, moov.body, moov.end, 'udta');
    const meta = udta && find(b, udta.body, udta.end, 'meta');
    const ilst = meta && find(b, meta.body + 4, meta.end, 'ilst'); // meta is a "full box": 4 bytes of version/flags
    if (!ilst) return out;
    for (const item of boxes(b, ilst.body, ilst.end)) {
      const d = find(b, item.body, item.end, 'data');
      if (!d) continue;
      const kind = u32(b, d.body) & 0xffffff;
      const payload = b.subarray(d.body + 8, d.end);
      const text = () => dec.decode(payload).replace(/\0+$/, '').trim() || undefined;
      switch (item.type) {
        case '\xa9nam': out.title = text(); break;
        case '\xa9ART': out.artist = text(); break;
        case '\xa9alb': out.album = text(); break;
        case 'covr': if (payload.length > 16) out.picture = { mime: kind === 14 ? 'image/png' : 'image/jpeg', data: payload.slice() }; break;
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}
