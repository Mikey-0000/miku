// Minimal ID3v2.3/2.4 reader: title, artist, album and embedded cover art (APIC).
export interface Id3Tags {
  title?: string;
  artist?: string;
  album?: string;
  picture?: { mime: string; data: Uint8Array };
}

function decode(bytes: Uint8Array, enc: number): string {
  try {
    const label = enc === 1 ? 'utf-16' : enc === 2 ? 'utf-16be' : enc === 3 ? 'utf-8' : 'iso-8859-1';
    return new TextDecoder(label).decode(bytes).replace(/\0+$/g, '').replace(/^﻿/, '').trim();
  } catch {
    return '';
  }
}

const synchsafe = (b: Uint8Array, o: number) => ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
const be32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;

export function readId3(bytes: Uint8Array): Id3Tags {
  const tags: Id3Tags = {};
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return tags;
  const version = bytes[3];
  if (version < 3 || version > 4) return tags;
  const size = synchsafe(bytes, 6);
  const end = Math.min(bytes.length, 10 + size);
  let o = 10;
  while (o + 10 < end) {
    const id = String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const fsize = version === 4 ? synchsafe(bytes, o + 4) : be32(bytes, o + 4);
    const body = bytes.subarray(o + 10, o + 10 + fsize);
    if (fsize <= 0 || o + 10 + fsize > end) break;
    if (id === 'TIT2') tags.title = decode(body.subarray(1), body[0]);
    else if (id === 'TPE1') tags.artist = decode(body.subarray(1), body[0]);
    else if (id === 'TALB') tags.album = decode(body.subarray(1), body[0]);
    else if (id === 'APIC' && !tags.picture) {
      const enc = body[0];
      let i = 1;
      let mime = '';
      while (i < body.length && body[i] !== 0) mime += String.fromCharCode(body[i++]);
      i += 2; // null + picture type
      // description is null-terminated (double-null for UTF-16)
      if (enc === 1 || enc === 2) {
        while (i + 1 < body.length && !(body[i] === 0 && body[i + 1] === 0)) i += 2;
        i += 2;
      } else {
        while (i < body.length && body[i] !== 0) i++;
        i += 1;
      }
      if (i < body.length) tags.picture = { mime: mime || 'image/jpeg', data: body.subarray(i) };
    }
    o += 10 + fsize;
  }
  return tags;
}
