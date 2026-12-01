// Static catalogues: themes, wallpapers, unlockables and narrative discoveries.
export type ThemeId = 'classic' | 'sakura' | 'snow' | 'corrupted' | 'custom';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  jp: string;
  blurb: string;
  swatch: [string, string, string];
  defaultWallpaper: string;
}

export const THEMES: ThemeDef[] = [
  { id: 'classic', name: 'Classic Miku', jp: 'クラシック', blurb: 'Turquoise circuitry on deep teal.', swatch: ['#39C5BB', '#07191F', '#F58DB2'], defaultWallpaper: 'circuit' },
  { id: 'sakura', name: 'Sakura Miku', jp: '桜', blurb: 'Drifting blossoms and soft pink light.', swatch: ['#F58DB2', '#1E0B16', '#39C5BB'], defaultWallpaper: 'sakura' },
  { id: 'snow', name: 'Snow Miku', jp: '雪', blurb: 'Icy blue glass and falling snow.', swatch: ['#8FD3FF', '#07131F', '#E6F7FF'], defaultWallpaper: 'snow' },
  { id: 'corrupted', name: 'Corrupted Miku', jp: '破損', blurb: 'Black, red, glitching. Handle with care.', swatch: ['#FF3355', '#0A0507', '#39C5BB'], defaultWallpaper: 'corrupted' },
];

export interface WallpaperDef {
  id: string;
  name: string;
  jp: string;
  /** If set, the wallpaper is locked until this unlock id is earned. */
  locked?: boolean;
  hint?: string;
}

export const WALLPAPERS: WallpaperDef[] = [
  { id: 'circuit', name: 'Circuit Grid', jp: '回路' },
  { id: 'sakura', name: 'Sakura Drift', jp: '桜吹雪' },
  { id: 'snow', name: 'Snow Signal', jp: '雪信号' },
  { id: 'corrupted', name: 'Glitch Bloom', jp: '破損' },
  { id: 'concert', name: 'Concert Hall', jp: 'コンサート', locked: true, hint: 'Some songs need a stage. Try asking the terminal for one.' },
  { id: 'sanku', name: 'Sanku Day', jp: '3·9', locked: true, hint: 'Say her number in the terminal.' },
  { id: 'leek', name: 'Leek Field', jp: 'ネギ畑', locked: true, hint: 'Every diva has a favourite vegetable.' },
  { id: 'resonance', name: 'Resonance', jp: '共鳴', locked: true, hint: 'Hold a note long enough and the room answers.' },
  { id: 'gold', name: 'Golden Stage', jp: '金の舞台', locked: true, hint: 'Earn an S rank in the Arcade.' },
  { id: 'void', name: 'The Void Stage', jp: '虚無', locked: true, hint: 'Piece together the four hidden transmissions.' },
];

export interface DiscoveryDef {
  id: string;
  title: string;
  path: string;
}

/** Four hidden narrative files scattered around the virtual file system. */
export const DISCOVERIES: DiscoveryDef[] = [
  { id: 'echo', title: 'Echo Log', path: '/System/.cache/echo_01.log' },
  { id: 'diary', title: 'Unsent Diary', path: '/Documents/.private/diary.txt' },
  { id: 'stems', title: 'Lost Stems', path: '/Music/.stems/README.hidden' },
  { id: 'transmission', title: 'Last Transmission', path: '/System/.sealed/last_transmission.txt' },
];

export const CURSORS = [
  { id: 'default', name: 'System arrow' },
  { id: 'teal', name: 'Teal pointer' },
  { id: 'cross', name: 'Holo crosshair' },
] as const;
export type CursorId = (typeof CURSORS)[number]['id'];
