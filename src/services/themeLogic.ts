// Pure theme-builder logic: colour maths, derived CSS variables and shareable theme codes.
export interface CustomTheme {
  name: string;
  accent: string;
  accent2: string;
  bg: string;
  text: string;
}

export const DEFAULT_CUSTOM: CustomTheme = { name: 'My Theme', accent: '#39c5bb', accent2: '#f58db2', bg: '#07191f', text: '#b6ffef' };
export const isHex = (s: string): boolean => /^#[0-9a-f]{6}$/i.test(s);

export type RGB = [number, number, number];
export function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = ([r, g, b]: RGB): string =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number): string => {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};

/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

/** Keep body text legible: if the chosen text colour fails WCAG AA (4.5:1) on the background, push it to black or white. */
export function readableText(text: string, bg: string): string {
  if (contrastRatio(text, bg) >= 4.5) return text;
  return contrastRatio('#ffffff', bg) >= contrastRatio('#000000', bg) ? '#ffffff' : '#000000';
}

const rgba = (hex: string, a: number) => `rgba(${hexToRgb(hex).join(', ')}, ${a})`;

/** The CSS custom properties a custom theme sets on <html>. */
export function deriveVars(c: CustomTheme): Record<string, string> {
  const text = readableText(c.text, c.bg);
  return {
    '--accent': c.accent,
    '--accent-rgb': hexToRgb(c.accent).join(', '),
    '--accent2': c.accent2,
    '--accent2-rgb': hexToRgb(c.accent2).join(', '),
    '--bg': c.bg,
    '--panel': mix(c.bg, c.accent, 0.22),
    '--text': text,
    '--dim': mix(text, c.bg, 0.45),
    '--glass': rgba(c.bg, 0.86),
    '--glass-strong': rgba(c.bg, 0.96),
    '--line': rgba(c.accent, 0.55),
    '--line-soft': rgba(c.accent, 0.22),
    '--glow': `0 0 0 1px ${rgba(c.accent, 0.6)}, 0 0 18px ${rgba(c.accent, 0.28)}`,
  };
}

export const THEME_VAR_NAMES = Object.keys(deriveVars(DEFAULT_CUSTOM));

const cleanName = (s: string) => s.replace(/[|.]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20) || 'My Theme';
const checksum = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296;
  return h.toString(36).padStart(2, '0');
};
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** Short shareable code like `MKT1.<payload>.<check>`. */
export function encodeTheme(c: CustomTheme): string {
  const payload = b64([cleanName(c.name), c.accent, c.accent2, c.bg, c.text].map((p) => p.replace('#', '')).join('|'));
  return `MKT1.${payload}.${checksum(payload)}`;
}

/** Returns null for anything malformed, tampered with, or with invalid colours. */
export function decodeTheme(code: string): CustomTheme | null {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'MKT1' || checksum(parts[1]) !== parts[2]) return null;
  try {
    const [name, accent, accent2, bg, text] = unb64(parts[1]).split('|');
    const t: CustomTheme = { name: cleanName(name ?? ''), accent: '#' + accent, accent2: '#' + accent2, bg: '#' + bg, text: '#' + text };
    return [t.accent, t.accent2, t.bg, t.text].every(isHex) ? t : null;
  } catch {
    return null;
  }
}
