// Pure logic for the phone layout: when to use it, and how Back / Home / Recents behave.
export type PhoneMode = 'auto' | 'on' | 'off';

export interface PhoneEnv {
  width: number;
  coarse: boolean; // primary pointer is a finger
}

/** Phone layout is used on narrow screens, or on touch devices with a small-tablet-or-below width. */
export function isPhoneEnv(mode: PhoneMode, env: PhoneEnv): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return env.width <= 700 || (env.coarse && env.width <= 900);
}

export interface PhoneWin {
  id: string;
  minimized: boolean;
  desk: number;
}

/** The app shown full-screen, or null when the home screen is showing. */
export function foregroundId(wins: PhoneWin[], activeId: string | null, desk: number): string | null {
  const w = wins.find((x) => x.id === activeId);
  return w && !w.minimized && w.desk === desk ? w.id : null;
}

/** Recents: every open app on this desk, most recently used first (by z-order supplied by the caller). */
export function recents<T extends { desk: number; z: number }>(wins: T[], desk: number): T[] {
  return wins.filter((w) => w.desk === desk).sort((a, b) => b.z - a.z);
}

/** What Back does: close an open overlay first; otherwise leave the app for Home (it stays in Recents); otherwise nothing. */
export type BackAction = 'close-overlay' | 'go-home' | 'none';
export function backAction(opts: { overlay: boolean; foreground: boolean }): BackAction {
  if (opts.overlay) return 'close-overlay';
  return opts.foreground ? 'go-home' : 'none';
}
