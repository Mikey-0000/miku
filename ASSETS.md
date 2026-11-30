# Asset manifest

**MIKU OS bundles no third-party assets.** Nothing is downloaded at runtime; the app makes no network requests.

| Category | How it is produced | Source file |
|---|---|---|
| Music (3 demo tracks) | Synthesised in pure JavaScript, encoded as WAV blobs at first run | `src/services/synth.ts` |
| Sound effects | Web Audio oscillators | `src/services/sfx.ts` |
| Wallpapers (10) | Procedural canvas scenes | `src/services/wallpapers.ts` |
| Gallery artwork, album covers | Procedural SVG | `src/services/art.ts` |
| Icons | Original inline SVG | `src/components/Icon.tsx` |
| Assistant / companion | Original abstract placeholder sprite (not a Live2D model, not official artwork) | `src/components/Sprite.tsx` |
| Fonts | System monospace stack | `src/styles/tokens.css` |

## User-supplied assets
Audio and images you import are stored only in your browser (IndexedDB). They never leave your device.

## Adding your own licensed assets
Place files in `public/` and reference them with relative paths. Every loader falls back to the procedural asset if a file is missing.
Do not commit official Crypton/Piapro artwork or Live2D models unless you hold a licence for them.

## Archive data
Facts in the Archive app are limited to verified information; each entry links to its source (Crypton Future Media, Piapro, Wikipedia, Otapedia).
MIKU OS is an unofficial fan project, not affiliated with Crypton Future Media.
