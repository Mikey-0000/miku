import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../AppView';
import { useSystem, type MotionPref } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { setWallpaperHere, wallpaperFor } from '@/services/desks';
import { CURSORS, DISCOVERIES, THEMES, WALLPAPERS } from '@/data/catalog';
import { ARTWORKS } from '@/services/art';
import { SCENES } from '@/services/wallpapers';
import { listImages } from '@/services/images';
import { playSfx } from '@/services/sfx';
import { sha256, cls } from '@/services/util';
import { useFs } from '@/store/fsStore';
import { ThemeBuilder } from './ThemeBuilder';
import { PACKS } from '@/services/soundPacks';
import { clearCustomSound, hasCustomSound, previewBoot } from '@/services/bootSound';
import { downloadBackup, restoreBackup } from '@/services/backup';
import { summarize, validateBackup } from '@/services/backupLogic';
import { isStandalone, promptInstall, useInstallable } from '@/services/pwa';
import { idbClearAll } from '@/services/idb';
import { DEV_CREDIT, OS_BUILD, OS_CODENAME, OS_NAME, OS_VERSION } from '@/config/credits';
import type { StoredImage } from '@/components/desktop/Wallpaper';

type Tab = 'appearance' | 'wallpaper' | 'sound' | 'access' | 'system';
const TABS: Array<[Tab, string, string]> = [
  ['appearance', 'Themes', 'テーマ'],
  ['wallpaper', 'Wallpaper', '壁紙'],
  ['sound', 'Sound', 'サウンド'],
  ['access', 'Accessibility', 'ユーザー補助'],
  ['system', 'System', 'システム'],
];

/** Draws one static frame of a wallpaper scene as a thumbnail. */
function SceneThumb({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !SCENES[id]) return;
    SCENES[id](c.width, c.height)(ctx, 3.2);
  }, [id]);
  return <canvas ref={ref} width={192} height={108} aria-hidden="true" />;
}

export function Settings({ props }: AppProps) {
  const sys = useSystem();
  const { settings: s } = sys;
  const [tab, setTab] = useState<Tab>((props.tab as Tab) || 'appearance');
  const [images, setImages] = useState<StoredImage[]>([]);
  const [pass, setPass] = useState('');
  const [name, setName] = useState(s.username);

  useEffect(() => {
    if (props.tab) setTab(props.tab as Tab);
  }, [props.tab]);
  useEffect(() => {
    void listImages().then(setImages);
  }, [tab]);

  const set = sys.setSetting;
  const installable = useInstallable();
  const [customBoot, setCustomBoot] = useState(false);
  const [customRing, setCustomRing] = useState(false);
  useEffect(() => { void hasCustomSound('boot').then(setCustomBoot); void hasCustomSound('ring').then(setCustomRing); }, [tab, s.bootSound, s.ringSound]);
  const deskNow = useWindows((w) => w.desk);
  const curWp = wallpaperFor(s, deskNow);

  return (
    <div className="st">
      <nav className="st-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map(([id, label, jp]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={cls('st-tab', tab === id && 'on')} onClick={() => setTab(id)}>
            {label} <small className="jp">{jp}</small>
          </button>
        ))}
      </nav>
      <div className="st-body" role="tabpanel">
        {tab === 'appearance' && (
          <section>
            <h3>Theme <span className="jp dim">テーマ</span></h3>
            <p className="dim">Themes restyle the entire desktop — windows, taskbar, wallpaper and companion.</p>
            <div className="st-grid">
              {THEMES.map((t) => (
                <button key={t.id} className={cls('st-card', s.theme === t.id && 'on')} onClick={() => { sys.setTheme(t.id); playSfx('click'); }} aria-pressed={s.theme === t.id} data-theme-id={t.id}>
                  <div className="swatches">{t.swatch.map((c) => <i key={c} style={{ background: c }} />)}</div>
                  <b>{t.name}</b>
                  <span className="jp dim">{t.jp}</span>
                  <small className="dim">{t.blurb}</small>
                </button>
              ))}
            </div>
            <ThemeBuilder />
            <h3>Cursor</h3>
            <div className="st-row">
              {CURSORS.map((c) => (
                <button key={c.id} className={cls('btn', s.cursor === c.id && 'on')} aria-pressed={s.cursor === c.id} onClick={() => set('cursor', c.id)}>{c.name}</button>
              ))}
            </div>
            <h3>Effects</h3>
            <label className="st-check"><input type="checkbox" checked={s.crt} onChange={(e) => set('crt', e.target.checked)} /> CRT scanlines &amp; vignette</label>
            <label className="st-check"><input type="checkbox" checked={s.lockWidgets} onChange={(e) => set('lockWidgets', e.target.checked)} /> Lock-screen widgets (now playing, up next)</label>
            <label className="st-check"><input type="checkbox" checked={s.lockWeather} disabled={!s.lockWidgets} onChange={(e) => set('lockWeather', e.target.checked)} /> Weather on the lock screen <small className="dim">— asks for your browser location (rounded to ~11 km) and contacts open-meteo.com</small></label>
            <label className="st-check"><input type="checkbox" checked={s.miniMiku} onChange={(e) => set('miniMiku', e.target.checked)} /> Mini Miku — a small friend who walks the taskbar, sits on window title bars and dodges dragged windows</label>
            <label className="st-check"><input type="checkbox" checked={s.companion} onChange={(e) => set('companion', e.target.checked)} /> Show desktop companion</label>
          </section>
        )}

        {tab === 'wallpaper' && (
          <section>
            <h3>Procedural wallpapers <span className="jp dim">壁紙</span></h3>
            <p className="dim">All wallpapers are generated live — no image files are bundled. Locked ones are Easter eggs.</p>
            <div className="st-grid wp">
              {WALLPAPERS.map((w) => {
                const open = sys.isUnlocked(w.id);
                return (
                  <button
                    key={w.id}
                    className={cls('st-card wpc', curWp === w.id && 'on', !open && 'locked')}
                    disabled={!open}
                    onClick={() => { setWallpaperHere(w.id); playSfx('click'); }}
                    aria-pressed={curWp === w.id}
                    data-wallpaper={w.id}
                    title={open ? w.name : w.hint}
                  >
                    {open ? <SceneThumb id={w.id} /> : <div className="lockbox">🔒</div>}
                    <b>{open ? w.name : '???'}</b>
                    <small className="dim jp">{open ? w.jp : w.hint}</small>
                  </button>
                );
              })}
            </div>
            <h3>Miku slideshow &amp; interaction</h3>
            <div className="st-grid wp">
              <button className={cls('st-card wpc', curWp === 'slideshow' && 'on')} onClick={() => { setWallpaperHere('slideshow'); playSfx('click'); }} aria-pressed={curWp === 'slideshow'} data-wallpaper="slideshow">
                <img src={ARTWORKS[0].thumb ?? ARTWORKS[0].url} alt="" loading="lazy" decoding="async" />
                <b>Miku Slideshow</b>
                <small className="dim jp">スライドショー</small>
              </button>
              <button className={cls('st-card wpc', curWp === 'daynight' && 'on')} onClick={() => { setWallpaperHere('daynight'); playSfx('click'); }} aria-pressed={curWp === 'daynight'} data-wallpaper="daynight">
                <img src={ARTWORKS[7].thumb ?? ARTWORKS[7].url} alt="" loading="lazy" decoding="async" />
                <b>Day / Night</b>
                <small className="dim jp">昼夜 · sunrise to snowy night</small>
              </button>
            </div>
            <div className="st-row" role="group" aria-label="Day/Night phase">
              <span className="dim">Day / Night phase:</span>
              {(['auto', 'dawn', 'day', 'dusk', 'night'] as const).map((p) => (
                <button key={p} className={cls('btn small', s.dayPhase === p && 'on')} aria-pressed={s.dayPhase === p} onClick={() => set('dayPhase', p)} data-phase-btn={p}>{p === 'auto' ? 'Follow my clock' : p}</button>
              ))}
            </div>
            <div className="st-row" role="radiogroup" aria-label="Seasonal events">
              <span className="dim">Seasonal events 季節:</span>
              {(['auto', 'off', 'winter', 'spring', 'birthday'] as const).map((v) => (
                <button key={v} className={cls('btn small', s.season === v && 'on')} role="radio" aria-checked={s.season === v} data-season-btn={v} onClick={() => set('season', v)}>{v === 'auto' ? 'Follow the calendar' : v === 'off' ? 'Off' : v === 'winter' ? 'Snow' : v === 'spring' ? 'Sakura' : 'Birthday'}</button>
              ))}
            </div>
            <label className="st-slider">Slideshow interval
              <input type="range" min={4} max={60} step={1} value={s.slideshowSecs} onChange={(e) => set('slideshowSecs', Number(e.target.value))} aria-label="Slideshow interval in seconds" />
              <span>{s.slideshowSecs}s</span>
            </label>
            <label className="st-check"><input type="checkbox" checked={s.parallax} onChange={(e) => set('parallax', e.target.checked)} /> Parallax (wallpaper and 01 follow the mouse)</label>
            <label className="st-check"><input type="checkbox" checked={s.sparkles} onChange={(e) => set('sparkles', e.target.checked)} /> Click wallpaper for notes &amp; sparkles</label>
            <label className="st-check"><input type="checkbox" checked={s.reactive} onChange={(e) => set('reactive', e.target.checked)} /> Audio-reactive desktop (pulses with the Player)</label>
            <h3>Artwork &amp; your images</h3>
            <div className="st-grid wp">
              {ARTWORKS.map((a) => (
                <button key={a.id} className={cls('st-card wpc', curWp === `art:${a.id}` && 'on')} onClick={() => setWallpaperHere(`art:${a.id}`)} aria-pressed={curWp === `art:${a.id}`}>
                  <img src={a.thumb ?? a.url} alt="" loading="lazy" decoding="async" />
                  <b>{a.title}</b>
                </button>
              ))}
              {images.map((im) => (
                <button key={im.id} className={cls('st-card wpc', curWp === `img:${im.id}` && 'on')} onClick={() => setWallpaperHere(`img:${im.id}`)} aria-pressed={curWp === `img:${im.id}`}>
                  <ImgThumb blob={im.blob} />
                  <b>{im.name}</b>
                </button>
              ))}
            </div>
            <p className="dim">Import images in Gallery to use them here.</p>
          </section>
        )}

        {tab === 'sound' && (
          <section>
            <h3>Sound <span className="jp dim">サウンド</span></h3>
            <div className="st-row" role="radiogroup" aria-label="Built-in demo tracks">
              <span className="dim">Built-in demo tracks:</span>
              {(['auto', 'on', 'off'] as const).map((v) => (
                <button key={v} className={cls('btn small', s.demoTracks === v && 'on')} role="radio" aria-checked={s.demoTracks === v} data-demo-btn={v} onClick={() => set('demoTracks', v)}>{v === 'auto' ? 'Hide once I import music' : v === 'on' ? 'Always show' : 'Hide'}</button>
              ))}
            </div>
            <label className="st-check"><input type="checkbox" checked={s.sound} onChange={(e) => set('sound', e.target.checked)} /> System sounds</label>
            <label className="st-check"><input type="checkbox" checked={s.startupSound} onChange={(e) => set('startupSound', e.target.checked)} /> Startup sound</label>
            <label className="st-slider">Master volume
              <input type="range" min={0} max={1} step={0.01} value={s.volume} onChange={(e) => set('volume', Number(e.target.value))} aria-label="Master volume" />
              <span>{Math.round(s.volume * 100)}%</span>
            </label>
            <h4>Sound pack <span className="jp dim">サウンドパック</span></h4>
            <div className="st-row" role="radiogroup" aria-label="Sound pack">
              {PACKS.map((p) => (
                <button key={p.id} className={'btn' + (s.soundPack === p.id ? ' primary' : '')} role="radio" aria-checked={s.soundPack === p.id} data-pack={p.id} title={p.blurb}
                  onClick={() => { set('soundPack', p.id); setTimeout(() => playSfx('open', true), 30); }}>{p.name}</button>
              ))}
            </div>
            <p className="dim">{PACKS.find((p) => p.id === s.soundPack)?.blurb}</p>
            <div className="st-row">
              <button className="btn" data-testid="boot-custom" disabled={!customBoot} aria-pressed={s.bootSound === 'custom'} onClick={() => set('bootSound', s.bootSound === 'custom' ? 'pack' : 'custom')}>
                Boot sound: {s.bootSound === 'custom' ? 'my Synth Studio loop' : 'from the pack'}
              </button>
              {customBoot && <button className="btn small" onClick={() => void clearCustomSound('boot').then(() => { setCustomBoot(false); set('bootSound', 'pack'); })}>Remove my loop</button>}
              {!customBoot && <span className="dim">Make one in Synth Studio → “Use as boot sound”.</span>}
            </div>
            <div className="st-row">
              <button className="btn" data-testid="ring-custom" disabled={!customRing} aria-pressed={s.ringSound === 'custom'} onClick={() => set('ringSound', s.ringSound === 'custom' ? 'pack' : 'custom')}>
                Notification sound: {s.ringSound === 'custom' ? 'my Synth Studio loop' : 'from the pack'}
              </button>
              {customRing && <button className="btn small" onClick={() => void clearCustomSound('ring').then(() => { setCustomRing(false); set('ringSound', 'pack'); })}>Remove my loop</button>}
            </div>
            <div className="st-row">
              <button className="btn" onClick={() => previewBoot()}>▶ Test startup</button>
              <button className="btn" onClick={() => playSfx('notify', true)}>▶ Test notification</button>
              <button className="btn" onClick={() => playSfx('unlock', true)}>▶ Test unlock</button>
            </div>
            <p className="dim">All sounds are synthesised in your browser. Music volume is shared with this master control.</p>
          </section>
        )}

        {tab === 'access' && (
          <section>
            <h3>Accessibility <span className="jp dim">ユーザー補助</span></h3>
            <label className="st-slider">Motion
              <select className="select" value={s.motion} onChange={(e) => set('motion', e.target.value as MotionPref)} aria-label="Motion preference">
                <option value="system">Follow system setting</option>
                <option value="reduced">Reduce motion</option>
                <option value="full">Full motion</option>
              </select>
            </label>
            <label className="st-check"><input type="checkbox" checked={s.highContrast} onChange={(e) => set('highContrast', e.target.checked)} /> High-contrast mode (opaque black windows, thicker borders)</label>
            <label className="st-slider">Text size
              <input type="range" min={0.9} max={1.4} step={0.05} value={s.fontScale} onChange={(e) => set('fontScale', Number(e.target.value))} aria-label="Text size" />
              <span>{Math.round(s.fontScale * 100)}%</span>
            </label>
            <label className="st-check"><input type="checkbox" checked={s.fastBoot} onChange={(e) => set('fastBoot', e.target.checked)} /> Fast boot (shorter startup animation)</label>
            <p className="dim">Everything is keyboard accessible. Press Alt + / for shortcuts. Windows become full-screen on small or touch displays.</p>
          </section>
        )}

        {tab === 'system' && (
          <section>
            <h3>Phone layout <span className="jp dim">スマホ</span></h3>
            <p className="dim">A launcher with full-screen apps and Back / Home / Recents buttons. “Auto” switches on for narrow or touch screens.</p>
            <div className="st-row" role="radiogroup" aria-label="Phone layout">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button key={m} className={'btn' + (s.phoneMode === m ? ' primary' : '')} role="radio" aria-checked={s.phoneMode === m} data-phone-mode={m} onClick={() => set('phoneMode', m)}>{m.toUpperCase()}</button>
              ))}
            </div>
            <h3>Guided tour <span className="jp dim">ツアー</span></h3>
            <div className="st-row"><button className="btn" data-testid="start-tour" onClick={() => sys.setTour(true)}>Take the tour again</button></div>
            <h3>Install as an app <span className="jp dim">インストール</span></h3>
            <p className="dim">MIKU OS works offline once loaded. Installing gives it its own window and icon.</p>
            <div className="st-row">
              <button className="btn primary" disabled={!installable} onClick={() => void promptInstall().then((ok) => ok && sys.notify('Installed', 'MIKU OS is now an app on this device.', 'success'))} data-testid="install-app">Install MIKU OS</button>
              <span className="dim" role="status">{isStandalone() ? 'Running as an installed app.' : installable ? 'Ready to install.' : 'Not available right now — use your browser menu (“Install app” / “Add to Home Screen”).'}</span>
            </div>
            <h3>User &amp; security</h3>
            <div className="st-row">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} aria-label="Display name" maxLength={20} />
              <button className="btn" onClick={() => { set('username', name.trim() || 'guest'); sys.notify('Saved', 'Display name updated.', 'success'); }}>Save name</button>
            </div>
            <div className="st-row">
              <input className="input" type="password" placeholder={s.passHash ? 'New passphrase' : 'Set a passphrase (optional)'} value={pass} onChange={(e) => setPass(e.target.value)} aria-label="Passphrase" />
              <button className="btn" disabled={!pass} onClick={async () => { set('passHash', await sha256(pass)); setPass(''); sys.notify('Passphrase set', 'You will be asked for it on the lock screen. It is stored only as a hash on this device.', 'success'); }}>Set</button>
              {s.passHash && <button className="btn danger" onClick={() => { set('passHash', ''); sys.notify('Passphrase removed'); }}>Remove</button>}
            </div>
            <h3>Progress</h3>
            <p className="dim">Wallpapers unlocked: {sys.unlocked.length}/{WALLPAPERS.filter((w) => w.locked).length} · Hidden files found: {sys.discoveries.length}/{DISCOVERIES.length}</p>
            <h3>Data</h3>
            <p className="dim">Back up everything on this device — settings, files, music, images, scores — to one file, and restore it on any browser or device.</p>
            <div className="st-row">
              <button className="btn" data-testid="backup-export" onClick={() => void downloadBackup().then((r) => sys.notify('Backup saved', `${r.name} (${Math.ceil(r.bytes / 1024)} KB)`, 'success'))}>Export backup</button>
              <label className="btn" tabIndex={0} role="button" onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.querySelector('input') as HTMLInputElement).click()}>
                Import backup
                <input type="file" accept=".json,application/json" hidden data-testid="backup-import" aria-label="Import backup file" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  const text = await f.text();
                  const v = validateBackup(text);
                  if (!v.ok) { sys.notify('Import failed', v.error, 'warn'); return; }
                  const sm = summarize(v.file);
                  if (!window.confirm(`Restore this backup? It replaces everything on this device (${sm.files} stored files, ${sm.tracks} tracks, ${sm.images} images).`)) return;
                  const r = await restoreBackup(text);
                  if (r.ok) location.reload(); else sys.notify('Import failed', r.error, 'warn');
                }} />
              </label>
            </div>
            <div className="st-row">
              <button className="btn danger" onClick={async () => {
                if (!window.confirm('Reset MIKU OS? This erases settings, files, imported music and images on this device.')) return;
                await idbClearAll();
                sys.resetAll();
                useFs.getState().reset();
                location.reload();
              }}>Factory reset</button>
            </div>
            <h3>About</h3>
            <p>{OS_NAME} {OS_VERSION} “{OS_CODENAME}” · build {OS_BUILD}</p>
            <p>Developer credit: <b>{DEV_CREDIT}</b></p>
            <p className="dim">An unofficial fan project. No third-party artwork, music or models are bundled. See ASSETS.md.</p>
          </section>
        )}
      </div>
    </div>
  );
}

function ImgThumb({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url ? <img src={url} alt="" /> : null;
}
