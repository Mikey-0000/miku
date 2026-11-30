import { useMemo, useState } from 'react';
import type { AppProps } from '../AppView';
import { ALBUMS, ARCHIVE_NOTE, CHARACTERS, PRODUCERS, TIMELINE, type Source } from '@/data/archive';
import { cls } from '@/services/util';

type Tab = 'characters' | 'producers' | 'albums' | 'timeline';
const TABS: Array<[Tab, string, string]> = [
  ['characters', 'Characters', 'キャラクター'],
  ['producers', 'Producers', 'プロデューサー'],
  ['albums', 'Albums', 'アルバム'],
  ['timeline', 'History', '歴史'],
];

function Sources({ src }: { src: Source[] }) {
  return (
    <div className="ar-src">
      <span className="dim">Sources:</span>{' '}
      {src.map((s, i) => (
        <span key={s.url}>
          {i > 0 && ' · '}
          <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>
        </span>
      ))}
    </div>
  );
}

export function Archive(_: AppProps) {
  const [tab, setTab] = useState<Tab>('characters');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('miku');
  const needle = q.trim().toLowerCase();
  const match = (...parts: Array<string | undefined>) => !needle || parts.some((p) => p?.toLowerCase().includes(needle));

  const chars = useMemo(() => CHARACTERS.filter((c) => match(c.name, c.jp, c.code, c.voice)), [needle]);
  const prods = useMemo(() => PRODUCERS.filter((p) => match(p.name, p.bio, ...p.works.map((w) => w.title))), [needle]);
  const albums = useMemo(() => ALBUMS.filter((a) => match(a.title, a.artist, a.note)), [needle]);
  const events = useMemo(() => TIMELINE.filter((e) => match(e.title, e.text, e.year)), [needle]);
  const char = chars.find((c) => c.id === sel) ?? chars[0];

  return (
    <div className="ar">
      <div className="ar-bar">
        <nav className="st-tabs" role="tablist" aria-label="Archive sections">
          {TABS.map(([id, label, jp]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={cls('st-tab', tab === id && 'on')} onClick={() => setTab(id)}>
              {label} <small className="jp">{jp}</small>
            </button>
          ))}
        </nav>
        <input className="input" placeholder="Search archive…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search archive" />
      </div>
      <div className="ar-body" role="tabpanel">
        {tab === 'characters' && (
          <div className="ar-split">
            <ul className="ar-list" aria-label="Characters">
              {chars.map((c) => (
                <li key={c.id}>
                  <button className={cls('ar-item', char?.id === c.id && 'on')} onClick={() => setSel(c.id)}>
                    <b>{c.name}</b>
                    <span className="jp dim">{c.jp}</span>
                  </button>
                </li>
              ))}
              {chars.length === 0 && <li className="dim" style={{ padding: 8 }}>No matches.</li>}
            </ul>
            {char && (
              <article className="ar-card">
                <h2>{char.name} <span className="jp dim">{char.jp}</span></h2>
                <dl className="ar-dl">
                  <dt>Code</dt><dd>{char.code}</dd>
                  <dt>Released</dt><dd>{char.released}</dd>
                  <dt>Voice</dt><dd>{char.voice}</dd>
                  <dt>Developer</dt><dd>{char.maker}</dd>
                </dl>
                <ul>{char.facts.map((f) => <li key={f}>{f}</li>)}</ul>
                <Sources src={char.src} />
              </article>
            )}
          </div>
        )}
        {tab === 'producers' &&
          prods.map((p) => (
            <article key={p.id} className="ar-card">
              <h2>{p.name} {p.jp && <span className="jp dim">{p.jp}</span>}</h2>
              <p>{p.bio}</p>
              <ul>{p.works.map((w) => <li key={w.title}><b>{w.title}</b> <span className="dim">({w.year})</span></li>)}</ul>
              <Sources src={p.src} />
            </article>
          ))}
        {tab === 'albums' &&
          albums.map((a) => (
            <article key={a.id} className="ar-card">
              <h2>{a.title} <span className="dim">· {a.year}</span></h2>
              <div className="dim">{a.artist}</div>
              <p>{a.note}</p>
              <Sources src={a.src} />
            </article>
          ))}
        {tab === 'timeline' && (
          <ol className="ar-time">
            {events.map((e, i) => (
              <li key={i}>
                <span className="yr">{e.year}</span>
                <div>
                  <b>{e.title}</b>
                  <p>{e.text}</p>
                  <Sources src={e.src} />
                </div>
              </li>
            ))}
          </ol>
        )}
        {((tab === 'producers' && prods.length === 0) || (tab === 'albums' && albums.length === 0) || (tab === 'timeline' && events.length === 0)) && <div className="dim" style={{ padding: 12 }}>No matches.</div>}
        <p className="dim ar-note">{ARCHIVE_NOTE}</p>
      </div>
    </div>
  );
}
