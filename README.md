# MIKU OS · 初音ミク

A browser-based **Virtual Diva operating system** inspired by Hatsune Miku and the Vocaloid scene. It is a desktop environment, not a website: boot sequence, lock screen, draggable windows, ten working apps, a virtual file system, themes, secrets and shutdown.

> Developer credit: **@Mikey0000**

## Highlights
- **Boot → Lock → Desktop → Shutdown/Reboot** with real diagnostics (browser values), skippable.
- **Window manager**: drag, resize, minimise, maximise, close, focus/stacking, taskbar, start menu, context menus, notifications, Alt-based shortcuts (`Alt` + `/` lists them).
- **10 apps**: Player (import audio, Web Audio visualiser, ID3 cover art), Assistant, Terminal, Explorer (virtual FS in IndexedDB), Archive (sourced facts), Gallery, Arcade (4-key rhythm game), Settings, Notepad, Monitor (graphs labelled SIMULATED).
- **4 themes** (Classic, Sakura, Snow, Corrupted), 10 wallpapers, cursor styles, high contrast, reduced motion.
- **Secrets** that stay inside the virtual OS: `help`, `neofetch`, `39`, `leek`, `concert`, `resonance`, `reboot`, `miku --secret` (find the four hidden files first).
- Responsive: windows go full-screen at ≤720px, touch pads in Arcade.
- Persistence via localStorage + IndexedDB.

## Interactive art

- **Wallpaper slideshow** with crossfade (interval in Settings), parallax that follows the pointer, and click sparkles.
- **Gallery**: zoom/pan, favourites, tags, and a fullscreen slideshow with music.
- **Audio-reactive desktop**: wallpaper, window borders, taskbar and the lock-screen card pulse with the Player. A mini player lives in the taskbar.
- **Karaoke** tab in the Player: demo lyrics, or import a `.lrc` file for your own tracks.
- **Arcade**: illustration backgrounds (toggle in the menu), combo milestone effects at 10/25/50/100/200/300, and a local top-10 leaderboard per track and difficulty.
- **Widgets** (draggable clock, mood, sticky notes, visualiser), **drag and drop** (image → wallpaper, audio → play), **window snapping**, **task view** and **4 virtual desktops**, each with its own wallpaper.
- **Assistant** understands natural commands such as "play something upbeat" or "snap left", reacts to what you do, and chats when idle.
- **Achievements** app: 17 goals, some of which unlock wallpapers.
- **Easter eggs**: Concert Mode (`stage` in the terminal, Alt+C, or the desktop menu) and a Sanku Time event at 3:39.

Shortcuts: Alt+←/→ snap, Alt+1–4 switch desktop, Alt+Shift+1–4 move window, Alt+V task view, Alt+C concert mode.

## Run
```bash
npm install
npm run dev        # build + serve with rebuild on change
npm run build      # production build → dist/
npm run check      # typecheck + unit tests + build
npm test           # unit tests (node:test via tsx)
npm run test:e2e   # headless-Chrome smoke test (needs a build; set CHROME_PATH if Chrome is not at /usr/bin/google-chrome)
```

## Deploy
`.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages on every push to `main`.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions.** The build uses relative paths, so it works under `/Miku/`.

## Architecture
```
src/
  config/      credits, constants
  data/        catalog (themes, wallpapers, discoveries), initial FS, apps, archive, dialogue
  store/       Zustand-style stores (system, windows, fs, player, menu, companion) + pure windowLogic
  services/    audio engine, synth, sfx, rhythm engine, terminal, vfs, id3, idb, storage, motion
  components/  Window, desktop shell (boot, taskbar, start menu, toasts, overlays, companion)
  apps/        one folder per app
  styles/      tokens, base, system, desktop, windows, apps, effects
tests/         unit (logic) and e2e (browser)
```
Pure logic (window manager, VFS, rhythm, terminal, synth, ID3) is separated from UI and unit-tested.

## Honest notes
- The project was authored in a sandbox without registry access, so three planned libraries are replaced by small drop-in equivalents:
  **Zustand** → `src/store/createStore.ts` (same `create<T>()(init)` API; swap the import to use the real package),
  **GSAP** → Web Animations helpers in `src/services/motion.ts`,
  **Vite** → an esbuild script (`scripts/build.mjs`), **Vitest** → `node:test` via tsx.
- Typechecking was run against a local React type shim; run `npm run typecheck` after `npm install` with the real `@types/react` to confirm.
- Hatsune Miku and Vocaloid are properties of Crypton Future Media. This is an unofficial fan project; see [ASSETS.md](ASSETS.md).

## License
MIT © Mikey0000
