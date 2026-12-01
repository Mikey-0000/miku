// Executes a parsed Assistant intent against the OS stores and returns what the assistant says back.
import { parseIntent, pickByMood, type Intent } from './intent';
import type { Expression } from '@/data/dialogue';
import { appById } from '@/data/apps';
import { THEMES } from '@/data/catalog';
import { useSystem } from '@/store/systemStore';
import { usePlayer } from '@/store/playerStore';
import { useWindows } from '@/store/windowStore';
import { useWidgets, WIDGET_LABEL } from '@/store/widgetStore';
import { useAch } from '@/store/achStore';
import { setWallpaperHere } from './desks';
import { launch } from './launch';
import { clamp } from './util';

export interface RunResult {
  text: string;
  mood: Expression;
}

export function runIntent(intent: Intent): RunResult {
  const sys = useSystem.getState();
  const pl = usePlayer.getState();
  const win = useWindows.getState();
  switch (intent.kind) {
    case 'open': {
      const app = appById(intent.app);
      if (!app) return { text: 'I could not find that app.', mood: 'surprised' };
      launch(intent.app);
      return { text: `Opening ${app.title}.`, mood: 'happy' };
    }
    case 'play': {
      let target = pl.tracks.find((t) => intent.title && t.title === intent.title) ?? null;
      if (!target && intent.mood !== 'title') {
        const picked = pickByMood(pl.tracks, intent.mood, pl.currentId);
        target = pl.tracks.find((t) => t.id === picked?.id) ?? null;
      }
      if (!target) return { text: 'There is nothing in the library to play yet.', mood: 'sleepy' };
      void usePlayer.getState().playTrack(target.id);
      const feel = intent.mood === 'upbeat' ? 'Something upbeat' : intent.mood === 'calm' ? 'Something calm' : 'Here you go';
      return { text: `${feel}: “${target.title}” ♪`, mood: 'happy' };
    }
    case 'pause':
      if (pl.playing) void usePlayer.getState().toggle();
      return { text: pl.playing ? 'Paused.' : 'Nothing is playing right now.', mood: 'neutral' };
    case 'resume':
      if (!pl.playing) void usePlayer.getState().toggle();
      return { text: 'Back to the music.', mood: 'happy' };
    case 'next':
      void usePlayer.getState().next();
      return { text: 'Skipping ahead.', mood: 'wink' };
    case 'prev':
      void usePlayer.getState().prev();
      return { text: 'Going back.', mood: 'neutral' };
    case 'theme': {
      sys.setTheme(intent.id as never);
      return { text: `${THEMES.find((t) => t.id === intent.id)?.name ?? intent.id} is on.`, mood: 'wink' };
    }
    case 'daynight':
      setWallpaperHere('daynight');
      return { text: 'Day/Night wallpaper on — sunrise early, snowy night late. ☾', mood: 'happy' };
    case 'slideshow':
      setWallpaperHere('slideshow');
      return { text: 'Wallpaper slideshow started — change the interval in Settings → Wallpaper.', mood: 'happy' };
    case 'stage':
      sys.setStage(true);
      return { text: 'Lights down… Concert Mode!', mood: 'surprised' };
    case 'desk':
      win.switchDesk(intent.n - 1);
      return { text: `Switched to Desktop ${intent.n}.`, mood: 'neutral' };
    case 'snap':
      if (!win.activeId) return { text: 'Click a window first, then ask me to snap it.', mood: 'neutral' };
      win.snap(win.activeId, intent.side);
      return { text: `Snapped to the ${intent.side}.`, mood: 'happy' };
    case 'widget':
      if (intent.widget === 'notes') useWidgets.getState().add('notes');
      else if (!useWidgets.getState().has(intent.widget)) useWidgets.getState().add(intent.widget);
      return { text: `${WIDGET_LABEL[intent.widget]} widget is on your desktop. Drag it by its title.`, mood: 'happy' };
    case 'taskview':
      sys.setTaskView(true);
      return { text: 'Here are all your windows.', mood: 'neutral' };
    case 'lock':
      sys.setPhase('lock');
      return { text: 'Locking…', mood: 'sleepy' };
    case 'volume': {
      const v = sys.settings.volume;
      const next = intent.dir === 'mute' ? 0 : clamp(v + (intent.dir === 'up' ? 0.15 : -0.15), 0, 1);
      sys.setSetting('volume', Number(next.toFixed(2)));
      return { text: intent.dir === 'mute' ? 'Muted.' : `Volume ${Math.round(next * 100)}%.`, mood: 'neutral' };
    }
    case 'time':
      return { text: `It is ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} on your clock.`, mood: 'neutral' };
  }
}

/** Parse + run. Returns null when the text is not a command (so the caller can fall back to chat). */
export function tryCommand(text: string): RunResult | null {
  const tracks = usePlayer.getState().tracks.map((t) => ({ id: t.id, title: t.title, bpm: t.bpm }));
  const intent = parseIntent(text, tracks);
  if (!intent) return null;
  useAch.getState().bump('commands');
  return runIntent(intent);
}
