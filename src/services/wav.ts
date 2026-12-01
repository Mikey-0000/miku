// Minimal 16-bit PCM WAV encoder (little-endian) for exported loops.
export function encodeWav(channels: Float32Array[], sampleRate: number): Uint8Array {
  const nCh = channels.length;
  const len = channels[0]?.length ?? 0;
  const dataBytes = len * nCh * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + dataBytes, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, nCh, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * nCh * 2, true);
  v.setUint16(32, nCh * 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < nCh; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Uint8Array(buf);
}

/** Scale so the loudest sample sits at `peak`, never boosting quiet material by more than 4× . */
export function normalize(channels: Float32Array[], peak = 0.9): Float32Array[] {
  let max = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) max = Math.max(max, Math.abs(ch[i]));
  if (max === 0) return channels;
  const k = Math.min(peak / max, 4);
  return channels.map((ch) => ch.map((x) => x * k));
}

/** Fade the last `sec` seconds to silence so loops do not click when used as sounds. */
export function fadeOut(channels: Float32Array[], sampleRate: number, sec = 0.08): Float32Array[] {
  const n = Math.min(Math.round(sec * sampleRate), channels[0]?.length ?? 0);
  return channels.map((ch) => {
    const o = ch.slice();
    for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n;
    return o;
  });
}
