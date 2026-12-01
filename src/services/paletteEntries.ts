// Builds the live list of command-palette entries from the current OS state.
import type { PaletteEntry } from './palette';
import { APPS } from '@/data/apps';
import { THEMES, WALLPAPERS } from '@/data/catalog';
import { useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { useFs } from '@/store/fsStore';
import { usePlayer } from '@/store/playerStore';
import { useWidgets } from '@/store/widgetStore';
import { walk } from './vfs';
import { launch, openFile } from './launch';
import { setWallpaperHere } from './desks';
import { tryCommand } from './intentRun';
import { useCompanion } from '@/store/companionStore';
import { canInstall, promptInstall } from './pwa';
import { downloadBackup } from './backup';
import { useToys } from '@/store/toyStore';

const MAX_FILES = 300;

export function buildEntries(): PaletteEntry[] {
  const sys = useSystem.getState();
  const s = sys.settings;
  const wins = useWindows.getState();
  const out: PaletteEntry[] = [];

  for (const a of APPS) out.push({ id: `app:${a.id}`, label: a.title, group: 'App', hint: a.jp, keywords: `${a.blurb} open launch ${a.jp}`, run: () => launch(a.id) });

  for (const w of wins.windows) out.push({ id: `win:${w.id}`, label: `Switch to ${w.title}`, group: 'Window', hint: `desktop ${w.desk + 1}`, keywords: 'focus window', run: () => { wins.switchDesk(w.desk); wins.focus(w.id); } });

  const toggle = (id: string, label: string, kw: string, on: boolean, fn: () => void): void => {
    out.push({ id: `set:${id}`, label: `${on ? 'Turn off' : 'Turn on'} ${label}`, group: 'Setting', keywords: kw, run: fn });
  };
  toggle('dnd', 'Do Not Disturb', 'notifications mute quiet silence', s.dnd, () => sys.setSetting('dnd', !s.dnd));
  toggle('sound', 'sound', 'audio mute volume', s.sound, () => sys.setSetting('sound', !s.sound));
  toggle('crt', 'CRT scanlines', 'effects retro', s.crt, () => sys.setSetting('crt', !s.crt));
  toggle('contrast', 'high contrast', 'accessibility', s.highContrast, () => sys.setSetting('highContrast', !s.highContrast));
  toggle('companion', 'desktop companion', 'miku assistant character', s.companion, () => sys.setSetting('companion', !s.companion));
  toggle('minimiku', 'Mini Miku', 'walker companion taskbar pet', s.miniMiku, () => sys.setSetting('miniMiku', !s.miniMiku));
  toggle('parallax', 'parallax', 'wallpaper motion', s.parallax, () => sys.setSetting('parallax', !s.parallax));
  toggle('reactive', 'audio-reactive desktop', 'beat pulse music', s.reactive, () => sys.setSetting('reactive', !s.reactive));

  for (const t of THEMES) out.push({ id: `theme:${t.id}`, label: `Theme: ${t.name}`, group: 'Setting', hint: t.jp, keywords: 'appearance colours', run: () => sys.setTheme(t.id) });
  if (s.themeLibrary.length) for (const t of s.themeLibrary) out.push({ id: `theme:lib:${t.name}`, label: `Theme: ${t.name} (custom)`, group: 'Setting', keywords: 'appearance colours saved', run: () => { sys.setSetting('customTheme', t); sys.setTheme('custom'); } });
  for (const w of WALLPAPERS) if (sys.isUnlocked(w.id)) out.push({ id: `wp:${w.id}`, label: `Wallpaper: ${w.name}`, group: 'Setting', hint: w.jp, keywords: 'background desktop', run: () => setWallpaperHere(w.id) });
  out.push({ id: 'wp:daynight', label: 'Wallpaper: Day / Night', group: 'Setting', keywords: 'background desktop sunrise snow night time of day', run: () => setWallpaperHere('daynight') });
  out.push({ id: 'wp:slideshow', label: 'Wallpaper: Miku Slideshow', group: 'Setting', keywords: 'background desktop images', run: () => setWallpaperHere('slideshow') });

  const run = (label: string, group: PaletteEntry['group'], kw: string, fn: () => void) => out.push({ id: `cmd:${label}`, label, group, keywords: kw, run: fn });
  run('Preview the Snow Festival', 'Setting', 'season winter snow christmas event', () => sys.setSetting('season', 'winter'));
  run('Preview Sakura season', 'Setting', 'season spring sakura petals event', () => sys.setSetting('season', 'spring'));
  run('Preview the Birthday event', 'Setting', 'season birthday confetti event 39', () => sys.setSetting('season', 'birthday'));
  run('Seasonal events: follow the calendar', 'Setting', 'season auto reset event', () => sys.setSetting('season', 'auto'));
  run('Drop a leek for Mini Miku', 'Setting', 'toy leek mini miku pet play', () => { useToys.getState().drop(80 + Math.random() * (window.innerWidth - 160), 60, window.innerWidth); });
  run('Take the guided tour', 'Setting', 'tour help intro welcome tutorial onboarding', () => sys.setTour(true));
  run('Export a backup of all my data', 'Setting', 'save download export backup data', () => void downloadBackup().then((r) => sys.notify('Backup saved', r.name, 'success')));
  run(s.phoneMode === 'on' ? 'Switch to the desktop layout' : 'Switch to the phone layout', 'Setting', 'phone mobile launcher touch layout', () => sys.setSetting('phoneMode', s.phoneMode === 'on' ? 'off' : 'on'));
  run('Concert Mode', 'Setting', 'stage full screen beat easter egg', () => sys.setStage(true));
  run('Lock screen', 'Setting', 'sign out', () => sys.setPhase('lock'));
  run('Task view', 'Window', 'overview desktops', () => sys.setTaskView(true));
  run('Show keyboard shortcuts', 'Setting', 'help keys', () => sys.setShowShortcuts(true));
  run('Add sticky note widget', 'Setting', 'widget notes', () => useWidgets.getState().add('notes'));
  run('Pause / resume music', 'Setting', 'play player', () => void usePlayer.getState().toggle());
  run('Next track', 'Setting', 'skip music', () => void usePlayer.getState().next());

  if (canInstall()) run('Install MIKU OS as an app', 'Setting', 'pwa add to home screen offline', () => void promptInstall());

  const root = useFs.getState().root;
  let n = 0;
  for (const e of walk(root)) {
    if (e.node.type !== 'file' || e.path.startsWith('/Trash') || e.name.startsWith('.')) continue;
    out.push({ id: `file:${e.path}`, label: e.name, group: 'File', hint: e.path, keywords: e.path, run: () => openFile(e.path) });
    if (++n >= MAX_FILES) break;
  }
  return out;
}

/** Falls back to the Assistant's natural-language commands ("play something upbeat", "snap left"). */
export function assistantEntry(query: string): PaletteEntry | null {
  const q = query.trim();
  if (q.length < 3) return null;
  return {
    id: 'assistant:ask',
    label: `Ask Assistant: ${q}`,
    group: 'Assistant',
    run: () => {
      const r = tryCommand(q);
      if (r) useCompanion.getState().say({ text: r.text, mood: r.mood }, 5000);
      else useSystem.getState().notify('Assistant', 'I did not understand that command.', 'info');
    },
  };
}
