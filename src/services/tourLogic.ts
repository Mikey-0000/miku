// Pure logic for the guided tour: the steps, stepping, and where to put the card next to a highlighted element.
export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** CSS selector of the element to highlight; omitted = a centred card. */
  target?: string;
}

export const DESKTOP_TOUR: TourStep[] = [
  { id: 'hello', title: 'Welcome to MIKU OS', body: 'A tiny operating system that lives in your browser. This 30-second tour shows the essentials — Esc skips it any time.' },
  { id: 'icons', title: 'Apps and files', body: 'Double-click an icon to open an app. Windows can be dragged, resized and snapped to the screen edges.', target: '.icons' },
  { id: 'start', title: 'Start menu', body: 'Every app lives here. Alt + S opens it from the keyboard.', target: '.start-btn' },
  { id: 'tray', title: 'Notifications and status', body: 'The clock, network state and notification centre. Turn on Do Not Disturb to mute pop-ups.', target: '.tray' },
  { id: 'palette', title: 'Search everything', body: 'Press Ctrl + K (or ⌘ + K) to find apps, files, settings and Assistant commands in one box.' },
  { id: 'art', title: 'Make it yours', body: 'Open Settings for themes, wallpapers, the day/night scene and a theme builder. Backups live in Settings → System.' },
];

export const PHONE_TOUR: TourStep[] = [
  { id: 'hello', title: 'Welcome to MIKU OS', body: 'Phone mode: apps open full-screen, one at a time.' },
  { id: 'grid', title: 'Your apps', body: 'Tap an icon to open an app.', target: '.ph-grid' },
  { id: 'search', title: 'Search', body: 'Find apps, files and settings from here.', target: '.ph-search' },
  { id: 'nav', title: 'Back, Home, Recents', body: 'Back leaves an app, Home shows this screen, Recents switches between running apps.', target: '.ph-nav' },
  { id: 'shade', title: 'Notifications', body: 'Tap the bell for your notification history and Do Not Disturb.', target: '.ph-shade-btn' },
];

export const stepsFor = (phone: boolean): TourStep[] => (phone ? PHONE_TOUR : DESKTOP_TOUR);

/** Moves through the tour. Returns -1 when "next" is pressed on the last step (= finished). */
export function step(index: number, dir: 1 | -1, count: number): number {
  const n = index + dir;
  if (n < 0) return 0;
  if (n >= count) return -1;
  return n;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Card position: below the target when there is room, else above, else centred; always inside the viewport. */
export function placeCard(target: Box | null, card: { w: number; h: number }, vp: { w: number; h: number }, gap = 14): { x: number; y: number } {
  const clampX = (x: number) => Math.max(8, Math.min(x, vp.w - card.w - 8));
  const clampY = (y: number) => Math.max(8, Math.min(y, vp.h - card.h - 8));
  if (!target) return { x: clampX((vp.w - card.w) / 2), y: clampY((vp.h - card.h) / 2) };
  const cx = target.x + target.w / 2 - card.w / 2;
  if (target.y + target.h + gap + card.h <= vp.h - 8) return { x: clampX(cx), y: target.y + target.h + gap };
  if (target.y - gap - card.h >= 8) return { x: clampX(cx), y: target.y - gap - card.h };
  return { x: clampX((vp.w - card.w) / 2), y: clampY((vp.h - card.h) / 2) };
}

export const padBox = (b: Box, pad: number): Box => ({ x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 });
