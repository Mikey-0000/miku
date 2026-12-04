import { useRef, type PointerEvent as RPointerEvent } from 'react';
import { useWidgets, savePositions, WIDGET_LABEL, type Widget } from '@/store/widgetStore';
import { usePlayer } from '@/store/playerStore';
import { useClock } from '@/hooks/useClock';
import { Visualizer } from '@/apps/player/Visualizer';
import { timeBucket } from '@/data/dialogue';

const DAYS_JP = ['日', '月', '火', '水', '木', '金', '土'];

/** A mood reading that mixes time of day and whether music is playing (purely decorative, like a weather widget). */
export function moodFor(hour: number, playing: boolean): { icon: string; label: string; value: number } {
  if (playing) return { icon: '♪', label: 'Singing along', value: 39 };
  const b = timeBucket(hour);
  const table = {
    night: { icon: '☾', label: 'Moonlit hum', value: 21 },
    morning: { icon: '☀', label: 'Fresh voice', value: 30 },
    afternoon: { icon: '✿', label: 'Warm up', value: 34 },
    evening: { icon: '✦', label: 'Stage glow', value: 37 },
  } as const;
  return table[b as keyof typeof table] ?? table.evening;
}

function ClockWidget() {
  const now = useClock(true);
  return (
    <div className="wg-clock">
      <div className="t">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}<small>{String(now.getSeconds()).padStart(2, '0')}</small></div>
      <div className="d">{now.toLocaleDateString([], { month: 'long', day: 'numeric' })} · {DAYS_JP[now.getDay()]}曜日</div>
    </div>
  );
}

function MoodWidget() {
  const now = useClock();
  const playing = usePlayer((s) => s.playing);
  const m = moodFor(now.getHours(), playing);
  return (
    <div className="wg-mood">
      <div className="i" aria-hidden="true">{m.icon}</div>
      <div><b>{m.value}°</b><div className="dim">{m.label}</div></div>
      <div className="bar" aria-hidden="true"><i /></div>
    </div>
  );
}

function VizWidget() {
  const playing = usePlayer((s) => s.playing);
  return <Visualizer playing={playing} testId="widget-visualizer" className="wg-viz" />;
}

function NoteWidget({ w }: { w: Widget }) {
  return <textarea className="wg-note" value={w.text ?? ''} placeholder="Sticky note…" aria-label="Sticky note" onChange={(e) => useWidgets.getState().setText(w.id, e.target.value)} onPointerDown={(e) => e.stopPropagation()} />;
}

function WidgetView({ w }: { w: Widget }) {
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const start = (e: RPointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: w.x, oy: w.y };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    e.stopPropagation();
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (d) useWidgets.getState().move(w.id, d.ox + e.clientX - d.sx, d.oy + e.clientY - d.sy, window.innerWidth, window.innerHeight);
  };
  const end = () => {
    if (drag.current) savePositions();
    drag.current = null;
  };
  return (
    <section className={`widget wg-${w.kind}-box`} style={{ left: w.x, top: w.y }} data-widget={w.kind} data-color={w.color} aria-label={WIDGET_LABEL[w.kind]} onPointerDown={(e) => e.stopPropagation()}>
      <header onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <span>{WIDGET_LABEL[w.kind]}</span>
        {w.kind === 'notes' && <button aria-label="Change note colour" data-testid="note-colour" onClick={() => useWidgets.getState().cycleColor(w.id)}>◐</button>}
        <button aria-label={`Remove ${WIDGET_LABEL[w.kind]} widget`} onClick={() => useWidgets.getState().remove(w.id)}>×</button>
      </header>
      <div className="wg-body">
        {w.kind === 'clock' && <ClockWidget />}
        {w.kind === 'mood' && <MoodWidget />}
        {w.kind === 'viz' && <VizWidget />}
        {w.kind === 'notes' && <NoteWidget w={w} />}
      </div>
    </section>
  );
}

export function Widgets() {
  const widgets = useWidgets((s) => s.widgets);
  return (
    <div className="widgets" data-testid="widgets">
      {widgets.map((w) => <WidgetView key={w.id} w={w} />)}
    </div>
  );
}
