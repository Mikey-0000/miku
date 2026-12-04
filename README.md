# MIKU OS · 初音ミク

[![Deploy](https://github.com/Mikey-0000/miku/actions/workflows/deploy.yml/badge.svg)](https://github.com/Mikey-0000/miku/actions/workflows/deploy.yml) [![Quality](https://github.com/Mikey-0000/miku/actions/workflows/quality.yml/badge.svg)](https://github.com/Mikey-0000/miku/actions/workflows/quality.yml) [**Live demo**](https://mikey-0000.github.io/miku/)

A browser-based **Virtual Diva operating system** inspired by Hatsune Miku and the Vocaloid scene. It is a desktop environment, not a website: boot sequence, lock screen, draggable windows, eighteen working apps, a virtual file system, themes, secrets and shutdown.

> Developer credit: **@Mikey0000**

## Highlights
- **Boot → Lock → Desktop → Shutdown/Reboot** with real diagnostics (browser values), skippable. Lock-screen widgets: now playing, up next, optional weather.
- **Window manager**: drag, resize, minimise, maximise, snapping, 4 virtual desktops, task view, taskbar, start menu, context menus.
- **18 apps**: Player (visualiser, karaoke, lyrics editor, playlists, sleep timer, mini player), Assistant (with your bond level and outfits), Terminal, My Files (trash, rename, drag between folders, preview pane), Archive, Gallery, Arcade (rhythm game, beatmap editor with share codes and multi-chart packs, leaderboard, daily challenge), Art Puzzles (sliding / swap), Photo Studio (crop, filters, stickers, set as wallpaper), Synth Studio (step sequencer, voices; export loops or use them as boot/ring sounds), Focus (Pomodoro + to-do), Calendar (events and reminders), Card Maker (PNG trading cards and stickers from Gallery art, with a webcam photo booth), Leek Catch (a small arcade game), Achievements, Settings, Notepad, Monitor.
- **Terminal**: Tab completion for commands, apps, themes and files; pipes (`ls | grep a | wc -l`); redirection (`echo hi > note.txt`); a pretend package manager (`mpm list`, `mpm install cowsay`) with silly installable commands; text games (`play guess`, `hangman`, `rps`).
- **Seasonal events**: snow and a countdown in December, sakura petals in spring, a birthday event on 31 August — or preview any of them from Settings.
- **A companion that remembers you**: bond points grow with daily use (with caps, so it cannot be ground), unlocking outfits and extra dialogue. Drop leeks on the desktop and Mini Miku will go and eat them.
- **Sound packs and a boot jingle** (classic, chiptune, sakura chimes, glitch), or your own loop from Synth Studio.
- **Interactive art**: slideshow, parallax, audio-reactive wallpaper, day/night wallpaper that follows your clock, widgets, concert mode, a 3:39 event, and a Mini Miku who walks the taskbar and sits on window title bars.
- **Notifications centre** with Do Not Disturb; **command palette** (`Ctrl/⌘ + K` or `Alt + K`) for apps, files, settings and Assistant commands.
- **Themes**: 4 built-in plus a **theme builder** (auto-fixes contrast to WCAG AA, share themes as a short code).
- **Phone mode**: a launcher home screen, one full-screen app at a time, Back / Home / Recents and a notification shade. Automatic on narrow or touch screens; force it in Settings → System.
- **Installable and offline**: a web app manifest and service worker — install it from your browser and it works with no network. Art ships as WebP with a JPEG fallback.
- **Accessibility**: full keyboard navigation, labelled controls on every app (checked by an automated audit), high-contrast mode, reduced motion, text scaling.
- **Backup and restore**: export everything (settings, files, music, images, scores) to one JSON file and restore it on any device — Settings → System. Files from other sources are validated and can only write MIKU OS's own keys.
- **Guided tour** on first visit (skippable with Esc); replay it from Settings or the command palette.
- **Secrets** that stay inside the virtual OS (try `help`, `neofetch`, `39`, `leek`, `concert`).
- Persistence via localStorage + IndexedDB; nothing leaves your device (weather is opt-in and uses a coarse location).

## Quality
- **Tests**: unit tests for all the logic (`npm test`) and browser tests for every feature (`npm run test:e2e`, real Chrome via Playwright), including an accessibility audit of every app and keyboard navigation.
- **Size budget**: `npm run budget` fails the build if the JS/CSS bundle, any picture, or the whole site grows past `budget.json`.
- **Phones and tablets**: tested with Chrome's device emulation (iPhone 13, Pixel 7, iPad Mini: touch, screen size, pixel ratio), checking that every app fits without sideways scrolling and has usable tap targets. This is emulation, not real hardware — please report anything odd on a real device.
- **Lighthouse** runs in CI (`quality.yml`) for information; the scores are on the workflow's run page rather than quoted here.

## Run
```bash
npm install
npm run dev        # build + serve with rebuild on change
npm run build      # production build → dist/
npm run check      # typecheck + unit tests + build
npm test           # unit tests (node:test via tsx)
npm run test:e2e   # headless-Chrome end-to-end suites (features, PWA/offline, accessibility audit, phone mode) (needs a build; set CHROME_PATH if Chrome is not at /usr/bin/google-chrome)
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
  services/    audio engine, synth, sfx, rhythm engine, terminal, vfs, id3, idb, storage, motion, pwa, phone/theme/puzzle/photo/notification logic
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

## Your own music and sharper art
- **Music**: the built-in demo tracks are original synthesised loops. Import your own songs in the Player (MP3, M4A, WAV, OGG, FLAC — titles, artists and covers are read from the tags). They stay on your device, and once you import any, the demos hide themselves (Settings → Sound → Built-in demo tracks). Songs are never part of the repository or the deployed site.
- **Wallpapers**: the shipped art is limited by the source files. For real HD, put your originals in `art-originals/` and run `tools/upscale-art.sh` (uses Real-ESRGAN on your own machine).
