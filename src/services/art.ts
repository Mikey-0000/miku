// Procedural, original artwork (SVG). No third-party imagery is bundled or referenced.
import { hashString, rng } from './util';

/** WebP is ~35% smaller than the JPEG masters at the same visual quality; JPEG remains the fallback for old browsers (and Node tests). */
export const supportsWebp: boolean = (() => {
  try {
    if (typeof document === 'undefined') return false;
    return document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
})();
const img = (path: string): string => (supportsWebp ? path.replace(/\.jpg$/, '.webp') : path);

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const PALETTES: Array<[string, string, string]> = [
  ['#39C5BB', '#07191F', '#F58DB2'],
  ['#F58DB2', '#1E0B16', '#B6FFEF'],
  ['#8FD3FF', '#07131F', '#E6F7FF'],
  ['#FF3355', '#0A0507', '#39C5BB'],
  ['#B6FFEF', '#0C2B33', '#39C5BB'],
];

/** Square album art generated from a title string — used when a track has no cover. */
export function albumArt(seedText: string, size = 400): string {
  const h = hashString(seedText);
  const r = rng(h);
  const [a, bg, c] = PALETTES[h % PALETTES.length];
  let shapes = '';
  for (let i = 0; i < 9; i++) {
    const x = Math.round(r() * size);
    const y = Math.round(r() * size);
    const rad = Math.round(30 + r() * 140);
    shapes += `<circle cx="${x}" cy="${y}" r="${rad}" fill="none" stroke="${i % 3 ? a : c}" stroke-opacity="${(0.15 + r() * 0.4).toFixed(2)}" stroke-width="${1 + Math.round(r() * 3)}"/>`;
  }
  let bars = '';
  for (let i = 0; i < 24; i++) {
    const bh = Math.round(20 + r() * 120);
    bars += `<rect x="${20 + i * 15}" y="${size - 30 - bh}" width="9" height="${bh}" fill="${a}" fill-opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
  }
  const initials = esc(seedText.replace(/\.[^.]+$/, '').slice(0, 14).toUpperCase());
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${bg}"/>${shapes}${bars}<rect x="10" y="10" width="${size - 20}" height="${size - 20}" fill="none" stroke="${a}" stroke-width="2"/><text x="24" y="44" font-family="monospace" font-size="18" fill="${a}">${initials}</text><text x="${size - 24}" y="${size - 12}" font-family="monospace" font-size="12" text-anchor="end" fill="${c}">MIKU OS ◦ 01</text></svg>`);
}

export interface Artwork {
  id: string;
  title: string;
  jp: string;
  url: string;
  /** Small preview for grids and pickers; falls back to `url`. */
  thumb?: string;
  tags?: string[];
}

function scene(kind: 'circuit' | 'sakura' | 'snow' | 'glitch' | 'stage' | 'leek', seed: number): string {
  const W = 1280;
  const H = 720;
  const r = rng(seed);
  const [a, bg, c] = { circuit: PALETTES[0], sakura: PALETTES[1], snow: PALETTES[2], glitch: PALETTES[3], stage: PALETTES[4], leek: PALETTES[0] }[kind];
  let body = `<rect width="${W}" height="${H}" fill="${bg}"/>`;
  if (kind === 'circuit' || kind === 'glitch') {
    for (let i = 0; i < 46; i++) {
      let x = Math.round(r() * W);
      let y = Math.round(r() * H);
      let d = `M${x} ${y}`;
      for (let s = 0; s < 4; s++) {
        if (s % 2 === 0) x += Math.round((r() - 0.4) * 260);
        else y += Math.round((r() - 0.5) * 220);
        d += ` L${x} ${y}`;
      }
      body += `<path d="${d}" fill="none" stroke="${i % 5 ? a : c}" stroke-opacity="${(0.2 + r() * 0.5).toFixed(2)}" stroke-width="${1 + (i % 3)}"/><circle cx="${x}" cy="${y}" r="${3 + (i % 4)}" fill="${i % 5 ? a : c}"/>`;
    }
    if (kind === 'glitch') for (let i = 0; i < 14; i++) body += `<rect x="0" y="${Math.round(r() * H)}" width="${W}" height="${4 + Math.round(r() * 16)}" fill="${i % 2 ? a : c}" fill-opacity="0.18" transform="translate(${Math.round((r() - 0.5) * 80)} 0)"/>`;
  } else if (kind === 'sakura' || kind === 'snow') {
    for (let i = 0; i < 90; i++) {
      const x = Math.round(r() * W);
      const y = Math.round(r() * H);
      const s = 3 + r() * 11;
      if (kind === 'sakura') body += `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${(s * 0.6).toFixed(1)}" transform="rotate(${Math.round(r() * 180)} ${x} ${y})" fill="${i % 4 ? a : c}" fill-opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
      else body += `<circle cx="${x}" cy="${y}" r="${(s / 3).toFixed(1)}" fill="${i % 6 ? c : a}" fill-opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`;
    }
  } else if (kind === 'stage') {
    for (let i = 0; i < 9; i++) {
      const x = 80 + i * 140;
      body += `<polygon points="${x},0 ${x - 90 + Math.round(r() * 60)},${H} ${x + 40 + Math.round(r() * 100)},${H}" fill="${i % 2 ? a : '#F58DB2'}" fill-opacity="0.14"/>`;
    }
    for (let i = 0; i < 120; i++) body += `<circle cx="${Math.round(r() * W)}" cy="${H - 20 - Math.round(r() * 120)}" r="${2 + Math.round(r() * 3)}" fill="${i % 3 ? a : '#F58DB2'}"/>`;
  } else if (kind === 'leek') {
    for (let row = 0; row < 8; row++) {
      for (let i = 0; i < 40; i++) {
        const x = i * 34 + (row % 2) * 17;
        const y = 330 + row * 48;
        body += `<path d="M${x} ${y} q${(r() * 12 - 6).toFixed(1)} -${40 + row * 6} ${(r() * 20 - 10).toFixed(1)} -${90 + row * 8}" stroke="${i % 4 ? '#6FD28F' : a}" stroke-width="${3 + row / 2}" stroke-linecap="round" fill="none" stroke-opacity="0.85"/><rect x="${x - 3}" y="${y}" width="${6 + row / 2}" height="14" fill="#E9FFF3" fill-opacity="0.8"/>`;
      }
    }
  }
  body += `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${a}" stroke-opacity="0.6" stroke-width="2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${body}</svg>`;
}

/** Miku collection: user-supplied illustrations in public/miku/, served unmodified at original resolution. */
export const MIKU_PHOTOS: Artwork[] = [
  { id: 'miku-01', title: 'Headphones', jp: 'ヘッドホン', url: img('./miku/miku-01.jpg'), thumb: img('./miku/thumbs/miku-01.jpg'), tags: ['headphones', 'closeup'] },
  { id: 'miku-02', title: 'Chaining Intention', jp: 'ハチュネ', url: img('./miku/miku-02.jpg'), thumb: img('./miku/thumbs/miku-02.jpg'), tags: ['glasses', 'leek', 'wink'] },
  { id: 'miku-03', title: 'Vocaloid 2', jp: 'ボーカロイド', url: img('./miku/miku-03.jpg'), thumb: img('./miku/thumbs/miku-03.jpg'), tags: ['chibi', 'leek', 'vocaloid'] },
  { id: 'miku-04', title: 'Music Note', jp: '音符', url: img('./miku/miku-04.jpg'), thumb: img('./miku/thumbs/miku-04.jpg'), tags: ['music', 'headphones'] },
  { id: 'miku-05', title: 'Teal Portrait', jp: 'ポートレート', url: img('./miku/miku-05.jpg'), thumb: img('./miku/thumbs/miku-05.jpg'), tags: ['portrait', 'teal'] },
  { id: 'miku-06', title: 'Heart', jp: 'ハート', url: img('./miku/miku-06.jpg'), thumb: img('./miku/thumbs/miku-06.jpg'), tags: ['heart', 'chibi'] },
  { id: 'miku-07', title: 'Daydream', jp: '夢うつつ', url: img('./miku/miku-07.jpg'), thumb: img('./miku/thumbs/miku-07.jpg'), tags: ['daydream', 'longhair'] },
  { id: 'miku-08', title: 'Snow Night', jp: '雪夜', url: img('./miku/miku-08.jpg'), thumb: img('./miku/thumbs/miku-08.jpg'), tags: ['snow', 'night'] },
  { id: 'miku-09', title: 'Window Seat', jp: '窓辺', url: img('./miku/miku-09.jpg'), thumb: img('./miku/thumbs/miku-09.jpg'), tags: ['window', 'sky'] },
  { id: 'miku-10', title: 'Wink', jp: 'ウィンク', url: img('./miku/miku-10.jpg'), thumb: img('./miku/thumbs/miku-10.jpg'), tags: ['wink', 'circles'] },
];

export const ARTWORKS: Artwork[] = [
  ...MIKU_PHOTOS,
  { id: 'art-circuit', title: 'Teal Traces', jp: '回路図', url: svgUrl(scene('circuit', 1)) },
  { id: 'art-sakura', title: 'Petal Static', jp: '桜', url: svgUrl(scene('sakura', 2)) },
  { id: 'art-snow', title: 'Quiet Signal', jp: '雪', url: svgUrl(scene('snow', 3)) },
  { id: 'art-glitch', title: 'Bloom.exe', jp: '破損', url: svgUrl(scene('glitch', 4)) },
  { id: 'art-stage', title: 'Penlight Sea', jp: '舞台', url: svgUrl(scene('stage', 5)) },
  { id: 'art-leek', title: 'Leek Rows', jp: 'ネギ', url: svgUrl(scene('leek', 6)) },
];
