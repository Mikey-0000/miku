// Pure window-manager logic (no React, no DOM) so it can be unit-tested.
import { clamp } from '@/services/util';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WinState extends Rect {
  id: string;
  appId: string;
  title: string;
  minimized: boolean;
  maximized: boolean;
  z: number;
  props: Record<string, unknown>;
  restore?: Rect;
  snapped?: boolean;
  desk: number;
}

export interface WindowsState {
  windows: WinState[];
  activeId: string | null;
  zTop: number;
  seq: number;
  /** Active virtual desktop (0-based). */
  desk: number;
}

export interface Viewport {
  w: number;
  h: number;
  taskbar: number;
}

export const MIN_W = 320;
export const MIN_H = 200;
export const TITLEBAR_H = 32;

export const DESK_COUNT = 4;

export const emptyState = (): WindowsState => ({ windows: [], activeId: null, zTop: 10, seq: 0, desk: 0 });

const onDesk = (state: WindowsState) => (w: WinState) => w.desk === state.desk;

export interface OpenSpec {
  appId: string;
  title: string;
  w: number;
  h: number;
  props?: Record<string, unknown>;
  /** If true and a window for appId exists, focus it instead of opening another. */
  single?: boolean;
}

export function openWindow(state: WindowsState, spec: OpenSpec, vp: Viewport): { state: WindowsState; id: string } {
  if (spec.single) {
    const existing = state.windows.find((w) => w.appId === spec.appId && w.desk === state.desk) ?? state.windows.find((w) => w.appId === spec.appId);
    if (existing) {
      const merged = spec.props ? { ...existing, props: { ...existing.props, ...spec.props } } : existing;
      const next = { ...state, windows: state.windows.map((w) => (w.id === existing.id ? merged : w)) };
      // A single-instance window that lives on another desktop is pulled to the current one.
      return { state: focusWindow(moveToDesk(next, existing.id, state.desk), existing.id), id: existing.id };
    }
  }
  const seq = state.seq + 1;
  const id = `w${seq}`;
  const usableH = vp.h - vp.taskbar;
  const w = clamp(spec.w, MIN_W, Math.max(MIN_W, vp.w - 16));
  const h = clamp(spec.h, MIN_H, Math.max(MIN_H, usableH - 16));
  const cascade = (state.windows.filter(onDesk(state)).length % 8) * 28;
  const x = clamp(Math.round((vp.w - w) / 2) + cascade - 56, 8, Math.max(8, vp.w - w - 8));
  const y = clamp(Math.round((usableH - h) / 2) + cascade - 40, 8, Math.max(8, usableH - h - 8));
  const zTop = state.zTop + 1;
  const win: WinState = {
    id,
    appId: spec.appId,
    title: spec.title,
    x,
    y,
    w,
    h,
    minimized: false,
    maximized: false,
    z: zTop,
    props: spec.props ?? {},
    desk: state.desk,
  };
  return { state: { ...state, windows: [...state.windows, win], activeId: id, zTop, seq }, id };
}

export function closeWindow(state: WindowsState, id: string): WindowsState {
  const windows = state.windows.filter((w) => w.id !== id);
  let activeId = state.activeId;
  if (activeId === id) {
    const visible = windows.filter((w) => !w.minimized && w.desk === state.desk).sort((a, b) => b.z - a.z);
    activeId = visible[0]?.id ?? null;
  }
  return { ...state, windows, activeId };
}

export function focusWindow(state: WindowsState, id: string): WindowsState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  if (state.activeId === id && !target.minimized && target.z === state.zTop) return state;
  const zTop = state.zTop + 1;
  return {
    ...state,
    zTop,
    activeId: id,
    windows: state.windows.map((w) => (w.id === id ? { ...w, minimized: false, z: zTop } : w)),
  };
}

export function minimizeWindow(state: WindowsState, id: string): WindowsState {
  const windows = state.windows.map((w) => (w.id === id ? { ...w, minimized: true } : w));
  let activeId = state.activeId;
  if (activeId === id) {
    const visible = windows.filter((w) => !w.minimized && w.desk === state.desk).sort((a, b) => b.z - a.z);
    activeId = visible[0]?.id ?? null;
  }
  return { ...state, windows, activeId };
}

/** Taskbar button behaviour: minimised → restore; active → minimise; otherwise focus. */
export function toggleFromTaskbar(state: WindowsState, id: string): WindowsState {
  const w = state.windows.find((x) => x.id === id);
  if (!w) return state;
  if (w.minimized) return focusWindow(state, id);
  if (state.activeId === id) return minimizeWindow(state, id);
  return focusWindow(state, id);
}

export function toggleMaximize(state: WindowsState, id: string, vp: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.id !== id) return w;
      if (w.maximized || w.snapped) {
        const r = w.restore ?? { x: 40, y: 40, w: 640, h: 420 };
        return { ...w, ...r, maximized: false, snapped: false, restore: undefined };
      }
      return {
        ...w,
        restore: { x: w.x, y: w.y, w: w.w, h: w.h },
        x: 0,
        y: 0,
        w: vp.w,
        h: vp.h - vp.taskbar,
        maximized: true,
      };
    }),
  };
}

export function moveWindow(state: WindowsState, id: string, x: number, y: number, vp: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.id !== id || w.maximized) return w;
      // Keep at least the title bar reachable.
      const nx = clamp(x, -w.w + 120, vp.w - 80);
      const ny = clamp(y, 0, vp.h - vp.taskbar - TITLEBAR_H);
      return { ...w, x: nx, y: ny };
    }),
  };
}

export function resizeWindow(state: WindowsState, id: string, rect: Rect, vp: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.id !== id || w.maximized) return w;
      const width = Math.max(MIN_W, rect.w);
      const height = Math.max(MIN_H, rect.h);
      // When clamped by the minimum size, keep the opposite edge anchored.
      const x = rect.x + (rect.w < MIN_W && rect.x > w.x ? rect.w - MIN_W : 0);
      const y = rect.y + (rect.h < MIN_H && rect.y > w.y ? rect.h - MIN_H : 0);
      return { ...w, x, y: clamp(y, 0, vp.h - vp.taskbar - TITLEBAR_H), w: width, h: height };
    }),
  };
}

export function setTitle(state: WindowsState, id: string, title: string): WindowsState {
  return { ...state, windows: state.windows.map((w) => (w.id === id ? { ...w, title } : w)) };
}

export function minimizeAll(state: WindowsState): WindowsState {
  return { ...state, windows: state.windows.map((w) => (w.desk === state.desk ? { ...w, minimized: true } : w)), activeId: null };
}

/** Next window in z-order (for Alt+` cycling). Direction 1 = next, -1 = previous. */
export function cycleTarget(state: WindowsState, dir: 1 | -1 = 1): string | null {
  const order = state.windows.filter(onDesk(state)).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  if (order.length === 0) return null;
  const idx = order.findIndex((w) => w.id === state.activeId);
  const next = order[(idx + dir + order.length) % order.length];
  return next.id;
}

/** Re-clamp every window after a viewport change (e.g. rotation, browser resize). */
export function fitToViewport(state: WindowsState, vp: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.maximized) return { ...w, x: 0, y: 0, w: vp.w, h: vp.h - vp.taskbar };
      const width = Math.min(w.w, Math.max(MIN_W, vp.w - 8));
      const height = Math.min(w.h, Math.max(MIN_H, vp.h - vp.taskbar - 8));
      return {
        ...w,
        w: width,
        h: height,
        x: clamp(w.x, -width + 120, Math.max(0, vp.w - 80)),
        y: clamp(w.y, 0, Math.max(0, vp.h - vp.taskbar - TITLEBAR_H)),
      };
    }),
  };
}

// ── Snapping ──────────────────────────────────────────────────────────────────
export type SnapZone = 'left' | 'right' | 'max' | 'tl' | 'tr' | 'bl' | 'br';
export const SNAP_EDGE = 10;

/** Which snap zone (if any) the pointer is in. Edges snap to halves, corners to quarters, top to maximise. */
export function snapZoneAt(px: number, py: number, vp: Viewport): SnapZone | null {
  const usableH = vp.h - vp.taskbar;
  const L = px <= SNAP_EDGE;
  const R = px >= vp.w - 1 - SNAP_EDGE;
  const T = py <= SNAP_EDGE;
  const B = py >= usableH - 1 - SNAP_EDGE && py < usableH + 4;
  if (T && L) return 'tl';
  if (T && R) return 'tr';
  if (B && L) return 'bl';
  if (B && R) return 'br';
  if (L) return 'left';
  if (R) return 'right';
  if (T) return 'max';
  return null;
}

export function snapRect(zone: SnapZone, vp: Viewport): Rect {
  const W = vp.w;
  const H = vp.h - vp.taskbar;
  const hw = Math.floor(W / 2);
  const hh = Math.floor(H / 2);
  switch (zone) {
    case 'left': return { x: 0, y: 0, w: hw, h: H };
    case 'right': return { x: hw, y: 0, w: W - hw, h: H };
    case 'tl': return { x: 0, y: 0, w: hw, h: hh };
    case 'tr': return { x: hw, y: 0, w: W - hw, h: hh };
    case 'bl': return { x: 0, y: hh, w: hw, h: H - hh };
    case 'br': return { x: hw, y: hh, w: W - hw, h: H - hh };
    default: return { x: 0, y: 0, w: W, h: H };
  }
}

export function snapWindow(state: WindowsState, id: string, zone: SnapZone, vp: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.id !== id) return w;
      const restore = w.maximized || w.snapped ? w.restore : { x: w.x, y: w.y, w: w.w, h: w.h };
      return { ...w, ...snapRect(zone, vp), restore, maximized: zone === 'max', snapped: zone !== 'max', minimized: false };
    }),
  };
}

/** Restore a snapped/maximised window to its previous size, keeping the grab point under the pointer. */
export function unsnapWindow(state: WindowsState, id: string, px: number, py: number, vp: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.id !== id || !(w.maximized || w.snapped)) return w;
      const r = w.restore ?? { x: 40, y: 40, w: 640, h: 420 };
      const ratio = w.w > 0 ? clamp((px - w.x) / w.w, 0, 1) : 0.5;
      const x = clamp(Math.round(px - r.w * ratio), -r.w + 120, vp.w - 80);
      return { ...w, x, y: clamp(py - 16, 0, vp.h - vp.taskbar - TITLEBAR_H), w: r.w, h: r.h, maximized: false, snapped: false, restore: undefined };
    }),
  };
}

// ── Virtual desktops ─────────────────────────────────────────────────────────
export function moveToDesk(state: WindowsState, id: string, desk: number): WindowsState {
  const d = clamp(desk, 0, DESK_COUNT - 1);
  const windows = state.windows.map((w) => (w.id === id ? { ...w, desk: d } : w));
  if (state.activeId === id && d !== state.desk) {
    const visible = windows.filter((w) => !w.minimized && w.desk === state.desk).sort((a, b) => b.z - a.z);
    return { ...state, windows, activeId: visible[0]?.id ?? null };
  }
  return { ...state, windows };
}

export function switchDesk(state: WindowsState, desk: number): WindowsState {
  const d = clamp(desk, 0, DESK_COUNT - 1);
  if (d === state.desk) return state;
  const visible = state.windows.filter((w) => !w.minimized && w.desk === d).sort((a, b) => b.z - a.z);
  return { ...state, desk: d, activeId: visible[0]?.id ?? null };
}
