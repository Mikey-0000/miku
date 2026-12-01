// Global keyboard shortcuts (Alt-based so they never fight with typing or browser chrome).
import { useEffect } from 'react';
import { useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { launch } from '@/services/launch';

export const SHORTCUTS: Array<{ keys: string; desc: string }> = [
  { keys: 'Alt + S', desc: 'Open / close the Start menu' },
  { keys: 'Alt + T', desc: 'Open Terminal' },
  { keys: 'Alt + E', desc: 'Open My Files' },
  { keys: 'Alt + M', desc: 'Open MIKU Player' },
  { keys: 'Alt + N', desc: 'Open Notepad' },
  { keys: 'Alt + ,', desc: 'Open Settings' },
  { keys: 'Alt + ` or Alt + J', desc: 'Cycle windows (Shift reverses)' },
  { keys: 'Alt + W', desc: 'Close the active window' },
  { keys: 'Alt + ↓', desc: 'Minimise the active window' },
  { keys: 'Alt + Enter', desc: 'Maximise / restore the active window' },
  { keys: 'Alt + D', desc: 'Show desktop (minimise all)' },
  { keys: 'Alt + ← / →', desc: 'Snap the active window to the left / right half' },
  { keys: 'Alt + 1–4', desc: 'Switch virtual desktop (Shift moves the active window)' },
  { keys: 'Alt + C', desc: 'Concert Mode (full-screen art + beat)' },
  { keys: 'Alt + V', desc: 'Task view (overview of windows and desktops)' },
  { keys: 'Alt + L', desc: 'Lock the screen' },
  { keys: 'Ctrl/⌘ + K  or  Alt + K', desc: 'Command palette (apps, files, settings, Assistant)' },
  { keys: 'Alt + /', desc: 'Show this shortcut sheet' },
  { keys: 'Esc', desc: 'Close menus and the Start menu' },
];

export function useShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const sys = useSystem.getState();
      const wins = useWindows.getState();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyK') {
        e.preventDefault();
        sys.setPalette(!sys.palette);
        return;
      }
      if (e.key === 'Escape') {
        if (sys.palette) return; // the palette handles its own Esc
        if (sys.showShortcuts) sys.setShowShortcuts(false);
        else if (sys.startOpen) sys.setStartOpen(false);
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      let handled = true;
      switch (e.code) {
        case 'KeyS': sys.setStartOpen(!sys.startOpen); break;
        case 'KeyT': launch('terminal'); break;
        case 'KeyE': launch('explorer'); break;
        case 'KeyM': launch('player'); break;
        case 'KeyN': launch('notepad'); break;
        case 'Comma': launch('settings'); break;
        case 'Backquote':
        case 'KeyJ': wins.cycle(e.shiftKey ? -1 : 1); break;
        case 'KeyW': if (wins.activeId) wins.close(wins.activeId); break;
        case 'ArrowDown': if (wins.activeId) wins.minimize(wins.activeId); break;
        case 'Enter': if (wins.activeId) wins.toggleMaximize(wins.activeId); break;
        case 'KeyD': wins.minimizeAll(); break;
        case 'KeyL': sys.setPhase('lock'); break;
        case 'KeyC': sys.setStage(!sys.stage); break;
        case 'KeyV': sys.setTaskView(!sys.taskView); break;
        case 'ArrowLeft': if (wins.activeId) wins.snap(wins.activeId, 'left'); break;
        case 'ArrowRight': if (wins.activeId) wins.snap(wins.activeId, 'right'); break;
        case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': {
          const d = Number(e.code.slice(5)) - 1;
          if (e.shiftKey && wins.activeId) wins.moveToDesk(wins.activeId, d);
          else wins.switchDesk(d);
          break;
        }
        case 'KeyK': sys.setPalette(!sys.palette); break;
        case 'Slash': sys.setShowShortcuts(!sys.showShortcuts); break;
        default: handled = false;
      }
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
