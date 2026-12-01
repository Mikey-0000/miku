import { useState } from 'react';
import { useSystem } from '@/store/systemStore';
import { DEFAULT_CUSTOM, contrastRatio, decodeTheme, encodeTheme, type CustomTheme } from '@/services/themeLogic';
import { playSfx } from '@/services/sfx';
import { cls } from '@/services/util';

const FIELDS: Array<[keyof Omit<CustomTheme, 'name'>, string]> = [
  ['accent', 'Accent'],
  ['accent2', 'Highlight'],
  ['bg', 'Background'],
  ['text', 'Text'],
];
const LIB_MAX = 8;

/** Pick four colours, see the whole desktop restyle live, save it and share it as a short code. */
export function ThemeBuilder() {
  const sys = useSystem();
  const { customTheme: c, themeLibrary: lib, theme } = sys.settings;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const active = theme === 'custom';
  const update = (patch: Partial<CustomTheme>) => {
    sys.setSetting('customTheme', { ...c, ...patch });
    if (!active) sys.setTheme('custom');
  };
  const ratio = contrastRatio(c.text, c.bg);
  const share = encodeTheme(c);

  const save = () => {
    const next = [c, ...lib.filter((t) => t.name !== c.name)].slice(0, LIB_MAX);
    sys.setSetting('themeLibrary', next);
    setMsg(`Saved “${c.name}” to your library.`);
    playSfx('click');
  };
  const importCode = () => {
    const t = decodeTheme(code);
    if (!t) return setMsg('That code is not valid — check you copied all of it.');
    sys.setSetting('customTheme', t);
    sys.setTheme('custom');
    setCode('');
    setMsg(`Applied “${t.name}”.`);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share);
      setMsg('Code copied to the clipboard.');
    } catch {
      setMsg('Copy failed — select the code and copy it manually.');
    }
  };

  return (
    <div className="tb" data-testid="theme-builder">
      <h3>Theme builder <span className="jp dim">テーマ作成</span></h3>
      <p className="dim">Pick four colours — the whole desktop restyles live. Text is auto-corrected if it would be hard to read.</p>
      <div className="tb-row">
        <label className="tb-name">Name
          <input className="input" value={c.name} maxLength={20} onChange={(e) => update({ name: e.target.value })} aria-label="Theme name" />
        </label>
        {FIELDS.map(([key, label]) => (
          <label key={key} className="tb-col">
            {label}
            <input type="color" value={c[key]} onChange={(e) => update({ [key]: e.target.value })} aria-label={`${label} colour`} data-testid={`tb-${key}`} />
          </label>
        ))}
      </div>
      <p className={cls('tb-contrast', ratio < 4.5 ? 'warn' : 'dim')} role="status">
        Text contrast {ratio.toFixed(1)}:1 {ratio < 4.5 ? '— low, so text will be adjusted automatically' : '— good'}
      </p>
      <div className="st-row">
        <button className={cls('btn', active && 'on')} aria-pressed={active} onClick={() => sys.setTheme('custom')} data-testid="tb-apply">Use custom theme</button>
        <button className="btn" onClick={save} data-testid="tb-save">Save to library</button>
        <button className="btn" onClick={() => { sys.setSetting('customTheme', DEFAULT_CUSTOM); setMsg('Colours reset.'); }}>Reset</button>
      </div>
      {lib.length > 0 && (
        <ul className="tb-lib" aria-label="Saved themes">
          {lib.map((t) => (
            <li key={t.name}>
              <span className="swatches">{[t.accent, t.bg, t.accent2].map((x) => <i key={x} style={{ background: x }} />)}</span>
              <b>{t.name}</b>
              <button className="btn small" onClick={() => { sys.setSetting('customTheme', t); sys.setTheme('custom'); }}>Apply</button>
              <button className="btn small" aria-label={`Delete ${t.name}`} onClick={() => sys.setSetting('themeLibrary', lib.filter((x) => x.name !== t.name))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <label className="tb-share">Share code
        <span className="st-row">
          <input className="input" readOnly value={share} onFocus={(e) => e.currentTarget.select()} aria-label="Share code" data-testid="tb-code" />
          <button className="btn" onClick={() => void copy()}>Copy</button>
        </span>
      </label>
      <label className="tb-share">Import a code
        <span className="st-row">
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MKT1.…" aria-label="Import theme code" data-testid="tb-import" />
          <button className="btn" onClick={importCode} disabled={!code.trim()} data-testid="tb-import-btn">Apply</button>
        </span>
      </label>
      {msg && <p role="status" className="ok">{msg}</p>}
    </div>
  );
}
