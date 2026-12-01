# Asset manifest

Nothing is downloaded at runtime. The only external request is the optional, off-by-default lock-screen weather (open-meteo, coarse location, only after you allow it).

## Miku collection (`public/miku/`)
Ten illustrations supplied by the repository owner (@Mikey0000), originals are kept in `assets-src/miku-originals/` (not deployed). The deployed files in `public/miku/` are 2× Lanczos upscales with light unsharp-masking (JPEG q92, plus WebP q90 served to browsers that support it, JPEG kept as the fallback; 480px thumbnails for the gallery) — this makes them look cleaner but does not add real detail. Replace them with genuinely high-resolution art for true HD. Original sizes:

| File | Size |
|---|---|
| `miku-01` | 1051 × 779 |
| `miku-02` | 736 × 552 (credit visible in image: TEL O) |
| `miku-03` | 736 × 552 |
| `miku-04` | 600 × 390 |
| `miku-05` | 736 × 1059 |
| `miku-06` | 736 × 736 |
| `miku-07` | 736 × 736 |
| `miku-08` | 800 × 789 |
| `miku-09` | 736 × 736 |
| `miku-10` | 736 × 736 |

They appear on the lock screen, in the Gallery and in Settings → Wallpaper. These are fan illustrations whose copyright belongs to their respective artists, and Hatsune Miku belongs to Crypton Future Media. Confirm you have permission to publish them (or replace them with art you own) before making the repository or site public. Missing files fall back gracefully.

**Everything else in MIKU OS is original and bundled as code:**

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
