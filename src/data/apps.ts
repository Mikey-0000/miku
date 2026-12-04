// Application metadata (no React here so services and tests can import it freely).
export interface AppMeta {
  id: string;
  title: string;
  jp: string;
  icon: string;
  w: number;
  h: number;
  single: boolean;
  blurb: string;
}

export const APPS: AppMeta[] = [
  { id: 'explorer', title: 'My Files', jp: 'ファイル', icon: 'folder', w: 760, h: 480, single: false, blurb: 'Browse and manage your virtual files' },
  { id: 'player', title: 'MIKU Player', jp: 'ミュージック', icon: 'music', w: 820, h: 520, single: true, blurb: 'Play music with a live visualiser' },
  { id: 'terminal', title: 'Terminal', jp: 'ターミナル', icon: 'terminal', w: 680, h: 440, single: false, blurb: 'Simulated command line' },
  { id: 'gallery', title: 'Gallery', jp: 'ギャラリー', icon: 'image', w: 800, h: 520, single: true, blurb: 'Images and wallpapers' },
  { id: 'settings', title: 'Settings', jp: '設定', icon: 'gear', w: 760, h: 540, single: true, blurb: 'Themes, sound, accessibility' },
  { id: 'notepad', title: 'Notepad', jp: 'メモ帳', icon: 'note', w: 640, h: 440, single: false, blurb: 'Documents that save automatically' },
  { id: 'assistant', title: 'MIKU Assistant', jp: 'アシスタント', icon: 'assistant', w: 460, h: 520, single: true, blurb: 'Your animated desktop companion' },
  { id: 'archive', title: 'Vocaloid Archive', jp: 'アーカイブ', icon: 'archive', w: 860, h: 560, single: true, blurb: 'Characters, producers, albums, history' },
  { id: 'arcade', title: 'Arcade', jp: 'アーケード', icon: 'arcade', w: 700, h: 580, single: true, blurb: 'Four-key rhythm game' },
  { id: 'achievements', title: 'Achievements', jp: '実績', icon: 'star', w: 720, h: 540, single: true, blurb: 'Track secrets, scores and rewards' },
  { id: 'synth', title: 'Synth Studio', jp: 'シンセ', icon: 'wave', w: 780, h: 600, single: true, blurb: 'Step sequencer, voices and a keyboard — export loops' },
  { id: 'focus', title: 'Focus', jp: 'フォーカス', icon: 'timer', w: 720, h: 520, single: true, blurb: 'Pomodoro timer and to-do list with Miku cheering' },
  { id: 'calendar', title: 'Calendar', jp: 'カレンダー', icon: 'calendar', w: 760, h: 520, single: true, blurb: 'Events and reminders that reach the notification centre' },
  { id: 'cards', title: 'Card Maker', jp: 'カードメーカー', icon: 'card', w: 880, h: 640, single: true, blurb: 'Make trading cards and stickers from Gallery art (PNG)' },
  { id: 'leekcatch', title: 'Leek Catch', jp: 'ネギキャッチ', icon: 'leek', w: 420, h: 640, single: true, blurb: 'Catch falling leeks, dodge the onions' },
  { id: 'puzzle', title: 'Art Puzzles', jp: 'アートパズル', icon: 'puzzle', w: 760, h: 620, single: true, blurb: 'Sliding-tile and swap puzzles from the gallery' },
  { id: 'photos', title: 'Photo Studio', jp: 'フォトスタジオ', icon: 'brush', w: 940, h: 640, single: true, blurb: 'Crop, filter and decorate images' },
  { id: 'monitor', title: 'System Monitor', jp: 'モニター', icon: 'monitor', w: 700, h: 500, single: true, blurb: 'Simulated stats and app management' },
];

export const appById = (id: string) => APPS.find((a) => a.id === id);

/** Apps shown as desktop shortcuts (brief: My Files, Music, Terminal, Gallery, Settings). */
export const DESKTOP_APPS = ['explorer', 'player', 'terminal', 'gallery', 'settings'];
