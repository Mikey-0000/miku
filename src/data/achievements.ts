// Achievement definitions. Pure data + predicates so they can be unit-tested.
export interface AchStats {
  boots: number;
  appsOpened: string[];
  tracksPlayed: string[];
  snaps: number;
  desks: number[];
  sparkles: number;
  karaoke: boolean;
  slideshow: boolean;
  stage: boolean;
  sanku: boolean;
  commands: number;
  drops: number;
  puzzles: number;
  bigPuzzle: boolean;
  edits: number;
  leeks: number;
  cards: number;
  pomos: number;
  pkgs: number;
  games: number;
  birthday: boolean;
  snow: boolean;
  sakura: boolean;
  composer: boolean;
  charter: boolean;
  lyricist: boolean;
  catcher: boolean;
}

/** Values derived from other stores (kept out of AchStats because they are not owned here). */
export interface AchExternal {
  discoveries: number;
  sRanks: number;
  favs: number;
  widgets: number;
  bondLevel: number;
  dailyStreak: number;
}

export interface AchSnapshot extends AchExternal {
  stats: AchStats;
}

export const EMPTY_STATS: AchStats = { boots: 0, appsOpened: [], tracksPlayed: [], snaps: 0, desks: [], sparkles: 0, karaoke: false, slideshow: false, stage: false, sanku: false, commands: 0, drops: 0, puzzles: 0, bigPuzzle: false, edits: 0, leeks: 0, cards: 0, pomos: 0, pkgs: 0, games: 0, birthday: false, snow: false, sakura: false, composer: false, charter: false, lyricist: false, catcher: false };
export const EMPTY_EXTERNAL: AchExternal = { discoveries: 0, sRanks: 0, favs: 0, widgets: 0, bondLevel: 0, dailyStreak: 0 };

/** The ten core apps (the Achievements app itself is not counted). */
export const CORE_APPS = ['explorer', 'player', 'terminal', 'gallery', 'settings', 'notepad', 'assistant', 'archive', 'arcade', 'monitor'];

export interface AchievementDef {
  id: string;
  title: string;
  jp: string;
  desc: string;
  /** Wallpaper unlocked as a reward. */
  reward?: string;
  /** [current, target] for progress bars; omit for one-shot achievements. */
  progress?: (s: AchSnapshot) => [number, number];
  done: (s: AchSnapshot) => boolean;
}

const count = (n: number, target: number): [number, number] => [Math.min(n, target), target];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'power-on', title: 'Power On', jp: '起動', desc: 'Boot MIKU OS and reach the desktop.', done: (s) => s.stats.boots >= 1 },
  { id: 'app-hopper', title: 'App Hopper', jp: 'アプリ巡り', desc: 'Open 5 different apps.', progress: (s) => count(s.stats.appsOpened.filter((a) => CORE_APPS.includes(a)).length, 5), done: (s) => s.stats.appsOpened.filter((a) => CORE_APPS.includes(a)).length >= 5 },
  { id: 'completionist', title: 'Completionist', jp: 'コンプリート', desc: 'Open all 10 core apps.', reward: 'gold', progress: (s) => count(CORE_APPS.filter((a) => s.stats.appsOpened.includes(a)).length, CORE_APPS.length), done: (s) => CORE_APPS.every((a) => s.stats.appsOpened.includes(a)) },
  { id: 'melophile', title: 'Melophile', jp: '音楽好き', desc: 'Play 3 different tracks.', progress: (s) => count(s.stats.tracksPlayed.length, 3), done: (s) => s.stats.tracksPlayed.length >= 3 },
  { id: 'karaoke-night', title: 'Karaoke Night', jp: 'カラオケ', desc: 'Open the Karaoke lyrics view in the Player.', done: (s) => s.stats.karaoke },
  { id: 'curator', title: 'Curator', jp: 'キュレーター', desc: 'Favourite 3 images in the Gallery.', progress: (s) => count(s.favs, 3), done: (s) => s.favs >= 3 },
  { id: 'slideshow-fan', title: 'Slideshow Fan', jp: 'スライドショー', desc: 'Run a Gallery slideshow with music.', done: (s) => s.stats.slideshow },
  { id: 'tiler', title: 'Tiler', jp: 'タイル配置', desc: 'Snap a window to a screen edge.', done: (s) => s.stats.snaps >= 1 },
  { id: 'desk-hopper', title: 'Desk Hopper', jp: 'デスク移動', desc: 'Visit all 4 virtual desktops.', progress: (s) => count(s.stats.desks.length, 4), done: (s) => s.stats.desks.length >= 4 },
  { id: 'widget-wizard', title: 'Widget Wizard', jp: 'ウィジェット', desc: 'Have 3 widgets on the desktop at once.', progress: (s) => count(s.widgets, 3), done: (s) => s.widgets >= 3 },
  { id: 'sparkle-fan', title: 'Sparkle Fan', jp: 'キラキラ', desc: 'Click the wallpaper or an image 25 times.', progress: (s) => count(s.stats.sparkles, 25), done: (s) => s.stats.sparkles >= 25 },
  { id: 'dropper', title: 'Drag & Drop', jp: 'ドロップ', desc: 'Drop an image or audio file onto the desktop.', done: (s) => s.stats.drops >= 1 },
  { id: 'chatterbox', title: 'Chatterbox', jp: 'おしゃべり', desc: 'Give the Assistant 5 commands (e.g. "play something upbeat").', progress: (s) => count(s.stats.commands, 5), done: (s) => s.stats.commands >= 5 },
  { id: 'puzzler', title: 'Puzzler', jp: 'パズル', desc: 'Solve an Art Puzzle.', done: (s) => s.stats.puzzles >= 1 },
  { id: 'puzzle-pro', title: 'Puzzle Pro', jp: '達人', desc: 'Solve a 5×5 puzzle.', done: (s) => s.stats.bigPuzzle },
  { id: 'photographer', title: 'Photographer', jp: 'フォトグラファー', desc: 'Save or export an edit from Photo Studio.', done: (s) => s.stats.edits >= 1 },
  { id: 'leek-lover', title: 'Leek Lover', jp: 'ネギ好き', desc: 'Watch Mini Miku eat 10 leeks.', progress: (s) => count(s.stats.leeks, 10), done: (s) => s.stats.leeks >= 10 },
  { id: 'leek-catcher', title: 'Leek Catcher', jp: 'ネギ名人', desc: 'Score 30 in Leek Catch.', done: (s) => s.stats.catcher },
  { id: 'card-maker', title: 'Card Collector', jp: 'カードコレクター', desc: 'Export a card or sticker from Card Maker.', done: (s) => s.stats.cards >= 1 },
  { id: 'deep-focus', title: 'Deep Focus', jp: '集中', desc: 'Finish 4 focus sessions.', progress: (s) => count(s.stats.pomos, 4), done: (s) => s.stats.pomos >= 4 },
  { id: 'package-hoarder', title: 'Package Hoarder', jp: 'パッケージ', desc: 'Install 3 packages with mpm.', progress: (s) => count(s.stats.pkgs, 3), done: (s) => s.stats.pkgs >= 3 },
  { id: 'terminal-gamer', title: 'Terminal Gamer', jp: 'ターミナルゲーマー', desc: 'Win a text game in the Terminal.', done: (s) => s.stats.games >= 1 },
  { id: 'best-friend', title: 'Best Friend', jp: '大親友', desc: 'Reach bond level 4 with the companion.', progress: (s) => count(s.bondLevel, 4), done: (s) => s.bondLevel >= 4 },
  { id: 'composer', title: 'Composer', jp: '作曲家', desc: 'Make a loop in Synth Studio and use or export it.', done: (s) => s.stats.composer },
  { id: 'charter', title: 'Chart Maker', jp: '譜面職人', desc: 'Record and save your own Arcade chart.', done: (s) => s.stats.charter },
  { id: 'lyricist', title: 'Lyricist', jp: '作詞家', desc: 'Time-stamp your own lyrics in the Player.', done: (s) => s.stats.lyricist },
  { id: 'snow-festival', title: 'Snow Festival', jp: '雪まつり', desc: 'Visit during the winter event (1 Dec – 5 Jan).', done: (s) => s.stats.snow },
  { id: 'sakura-viewing', title: 'Hanami', jp: '花見', desc: 'Visit during sakura season (20 Mar – 20 Apr).', done: (s) => s.stats.sakura },
  { id: 'birthday-guest', title: 'Birthday Guest', jp: '誕生日', desc: 'Visit on 31 August, Miku’s birthday.', done: (s) => s.stats.birthday },
  { id: 'daily-3', title: 'On a Roll', jp: '3日連続', desc: 'Complete the daily challenge 3 days in a row.', progress: (s) => count(s.dailyStreak, 3), done: (s) => s.dailyStreak >= 3 },
  { id: 'daily-7', title: 'Devoted Fan', jp: '7日連続', desc: 'Complete the daily challenge 7 days in a row.', progress: (s) => count(s.dailyStreak, 7), done: (s) => s.dailyStreak >= 7 },
  { id: 'secret-hunter', title: 'Secret Hunter', jp: '秘密探し', desc: 'Find all 4 hidden files.', progress: (s) => count(s.discoveries, 4), done: (s) => s.discoveries >= 4 },
  { id: 's-rank', title: 'S Rank', jp: 'Sランク', desc: 'Earn an S rank in the Arcade.', reward: 'gold', done: (s) => s.sRanks >= 1 },
  { id: 'stage-fright', title: 'Stage Fright', jp: 'ステージ', desc: 'Enter Concert Mode.', reward: 'concert', done: (s) => s.stats.stage },
  { id: 'sanku-time', title: 'Sanku Time', jp: '3時39分', desc: 'Be on the desktop at 3:39 (AM or PM).', reward: 'sanku', done: (s) => s.stats.sanku },
];

export function evaluate(s: AchSnapshot): string[] {
  return ACHIEVEMENTS.filter((a) => a.done(s)).map((a) => a.id);
}

/** 3:39 in the morning or afternoon: the "Sanku" moment (3/9 → ミク). */
export const isSankuTime = (d: Date): boolean => d.getMinutes() === 39 && (d.getHours() === 3 || d.getHours() === 15);
