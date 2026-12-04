// Photo booth helpers (pure). The camera itself lives in the Card Maker UI.
export const MAX_SIDE = 1280;
export const COUNTDOWN = 3;

/** Output size for a video frame: keep the aspect ratio, never upscale, longest side ≤ max. */
export function captureSize(vw: number, vh: number, max = MAX_SIDE): { w: number; h: number } {
  if (!(vw > 0) || !(vh > 0)) return { w: 0, h: 0 };
  const k = Math.min(1, max / Math.max(vw, vh));
  return { w: Math.round(vw * k), h: Math.round(vh * k) };
}

export const boothName = (d: Date): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `booth-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
};

export type CamError = 'denied' | 'none' | 'busy' | 'unsupported' | 'other';

/** Friendly text for a getUserMedia failure (by DOMException name). */
export function camError(name: string | undefined, hasApi: boolean): { kind: CamError; text: string } {
  if (!hasApi) return { kind: 'unsupported', text: 'This browser or connection cannot use a camera (it needs HTTPS).' };
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return { kind: 'denied', text: 'Camera permission was blocked. Allow it in your browser’s site settings and try again.' };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return { kind: 'none', text: 'No camera was found on this device.' };
    case 'NotReadableError':
    case 'TrackStartError':
      return { kind: 'busy', text: 'The camera is being used by another app.' };
    default:
      return { kind: 'other', text: 'The camera could not be started.' };
  }
}
