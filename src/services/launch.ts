import { appById } from '@/data/apps';
import { useWindows } from '@/store/windowStore';
import { playSfx } from './sfx';

/** Open (or focus) an application window. Returns the window id. */
export function launch(appId: string, props?: Record<string, unknown>, title?: string): string | null {
  const app = appById(appId);
  if (!app) return null;
  playSfx('open');
  return useWindows.getState().open({ appId, title: title ?? app.title, w: app.w, h: app.h, single: app.single, props });
}

export function openFile(path: string) {
  const lower = path.toLowerCase();
  if (/\.(txt|md|log|hidden|json|csv)$/.test(lower)) return launch('notepad', { path }, 'Notepad');
  return launch('explorer', { path: path.replace(/\/[^/]*$/, '') || '/' });
}
