import { create } from './createStore';
import * as L from './windowLogic';
import { useSystem } from './systemStore';

export const TASKBAR_H = 44;

export function viewport(): L.Viewport {
  const w = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const h = typeof window === 'undefined' ? 800 : window.innerHeight;
  return { w, h, taskbar: TASKBAR_H };
}

interface WindowStore extends L.WindowsState {
  open: (spec: L.OpenSpec) => string;
  close: (id: string) => void;
  closeApp: (appId: string) => void;
  focus: (id: string) => void;
  minimize: (id: string) => void;
  taskbarToggle: (id: string) => void;
  toggleMaximize: (id: string) => void;
  move: (id: string, x: number, y: number) => void;
  resize: (id: string, rect: L.Rect) => void;
  setTitle: (id: string, title: string) => void;
  minimizeAll: () => void;
  cycle: (dir?: 1 | -1) => void;
  fit: () => void;
  snap: (id: string, zone: L.SnapZone) => void;
  unsnap: (id: string, px: number, py: number) => void;
  moveToDesk: (id: string, desk: number) => void;
  switchDesk: (desk: number) => void;
  reset: () => void;
}

export const useWindows = create<WindowStore>()((set, get) => ({
  ...L.emptyState(),
  open: (spec) => {
    const { state, id } = L.openWindow(get(), spec, viewport());
    set(state);
    useSystem.getState().setStartOpen(false);
    return id;
  },
  close: (id) => set((s) => L.closeWindow(s, id)),
  closeApp: (appId) =>
    set((s) => s.windows.filter((w) => w.appId === appId).reduce<L.WindowsState>((acc, w) => L.closeWindow(acc, w.id), s)),
  focus: (id) => set((s) => L.focusWindow(s, id)),
  minimize: (id) => set((s) => L.minimizeWindow(s, id)),
  taskbarToggle: (id) => set((s) => L.toggleFromTaskbar(s, id)),
  toggleMaximize: (id) => set((s) => L.toggleMaximize(s, id, viewport())),
  move: (id, x, y) => set((s) => L.moveWindow(s, id, x, y, viewport())),
  resize: (id, rect) => set((s) => L.resizeWindow(s, id, rect, viewport())),
  setTitle: (id, title) => set((s) => L.setTitle(s, id, title)),
  minimizeAll: () => set((s) => L.minimizeAll(s)),
  cycle: (dir = 1) => {
    const target = L.cycleTarget(get(), dir);
    if (target) set((s) => L.focusWindow(s, target));
  },
  fit: () => set((s) => L.fitToViewport(s, viewport())),
  snap: (id, zone) => set((s) => L.snapWindow(s, id, zone, viewport())),
  unsnap: (id, px, py) => set((s) => L.unsnapWindow(s, id, px, py, viewport())),
  moveToDesk: (id, desk) => set((s) => L.moveToDesk(s, id, desk)),
  switchDesk: (desk) => set((s) => L.switchDesk(s, desk)),
  reset: () => set(L.emptyState()),
}));
