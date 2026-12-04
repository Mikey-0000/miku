import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { uid, clamp } from '@/services/util';

export type WidgetKind = 'clock' | 'mood' | 'notes' | 'viz';
export interface Widget {
  id: string;
  kind: WidgetKind;
  x: number;
  y: number;
  text?: string;
  /** Sticky-note colour (see NOTE_COLOURS). */
  color?: string;
}

export const NOTE_COLOURS = ['yellow', 'pink', 'teal', 'white'] as const;
export const MAX_NOTES = 12;

const KEY = 'miku-os:widgets:v1';
export const SINGLETON: WidgetKind[] = ['clock', 'mood', 'viz'];
export const WIDGET_LABEL: Record<WidgetKind, string> = { clock: 'Clock', mood: 'Mood', notes: 'Sticky note', viz: 'Visualiser' };
export const WIDGET_SIZE: Record<WidgetKind, { w: number; h: number }> = { clock: { w: 230, h: 120 }, mood: { w: 210, h: 130 }, notes: { w: 210, h: 170 }, viz: { w: 260, h: 110 } };

const DEFAULT: Widget[] = [{ id: 'w-clock', kind: 'clock', x: 140, y: 24 }];

interface WidgetState {
  widgets: Widget[];
  add: (kind: WidgetKind, at?: { x: number; y: number }) => void;
  remove: (id: string) => void;
  toggle: (kind: WidgetKind) => void;
  move: (id: string, x: number, y: number, vw: number, vh: number) => void;
  setText: (id: string, text: string) => void;
  cycleColor: (id: string) => void;
  has: (kind: WidgetKind) => boolean;
}

const persist = (widgets: Widget[]) => saveJSON(KEY, { widgets });

export const useWidgets = create<WidgetState>()((set, get) => ({
  widgets: loadJSON<{ widgets: Widget[] }>(KEY, { widgets: DEFAULT }).widgets,
  has: (kind) => get().widgets.some((w) => w.kind === kind),
  add: (kind, at) => {
    if (SINGLETON.includes(kind) && get().has(kind)) return;
    if (kind === 'notes' && get().widgets.filter((x) => x.kind === 'notes').length >= MAX_NOTES) return;
    const n = get().widgets.length;
    const w: Widget = { id: uid('w'), kind, x: at?.x ?? 160 + (n % 6) * 36, y: at?.y ?? 40 + (n % 6) * 30, text: kind === 'notes' ? '' : undefined, color: kind === 'notes' ? NOTE_COLOURS[n % NOTE_COLOURS.length] : undefined };
    set((s) => ({ widgets: [...s.widgets, w] }));
    persist(get().widgets);
  },
  remove: (id) => {
    set((s) => ({ widgets: s.widgets.filter((w) => w.id !== id) }));
    persist(get().widgets);
  },
  toggle: (kind) => {
    if (get().has(kind)) set((s) => ({ widgets: s.widgets.filter((w) => w.kind !== kind) }));
    else get().add(kind);
    persist(get().widgets);
  },
  move: (id, x, y, vw, vh) => {
    set((s) => ({
      widgets: s.widgets.map((w) => {
        if (w.id !== id) return w;
        const size = WIDGET_SIZE[w.kind];
        return { ...w, x: clamp(x, 0, Math.max(0, vw - size.w)), y: clamp(y, 0, Math.max(0, vh - 44 - size.h)) };
      }),
    }));
  },
  cycleColor: (id) => {
    set((s) => ({ widgets: s.widgets.map((w) => (w.id === id ? { ...w, color: NOTE_COLOURS[(NOTE_COLOURS.indexOf((w.color ?? 'yellow') as (typeof NOTE_COLOURS)[number]) + 1) % NOTE_COLOURS.length] } : w)) }));
    persist(get().widgets);
  },
  setText: (id, text) => {
    set((s) => ({ widgets: s.widgets.map((w) => (w.id === id ? { ...w, text } : w)) }));
    persist(get().widgets);
  },
}));

/** Persist positions at the end of a drag (move() is called per pointer event and does not write). */
export const savePositions = () => persist(useWidgets.getState().widgets);
