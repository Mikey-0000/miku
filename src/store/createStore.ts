// Minimal Zustand-compatible store (same `create<T>()(init)` signature).
// Zustand could not be installed in the build sandbox, so this ~60-line stand-in keeps the
// codebase swap-ready: replace this import with `import { create } from 'zustand'`.
import { useRef, useSyncExternalStore } from 'react';

export type SetState<T> = (partial: Partial<T> | ((state: T) => Partial<T>)) => void;
export type GetState<T> = () => T;
type Listener = () => void;

export interface StoreApi<T> {
  getState: GetState<T>;
  setState: SetState<T>;
  subscribe: (listener: Listener) => () => void;
}

export interface UseBoundStore<T> extends StoreApi<T> {
  (): T;
  <U>(selector: (state: T) => U): U;
}

function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

export function create<T>() {
  return (init: (set: SetState<T>, get: GetState<T>, api: StoreApi<T>) => T): UseBoundStore<T> => {
    const listeners = new Set<Listener>();
    let state: T;
    const getState: GetState<T> = () => state;
    const setState: SetState<T> = (partial) => {
      const next = typeof partial === 'function' ? (partial as (s: T) => Partial<T>)(state) : partial;
      if (next === state) return;
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    };
    const subscribe = (l: Listener) => {
      listeners.add(l);
      return () => listeners.delete(l);
    };
    const api: StoreApi<T> = { getState, setState, subscribe };
    state = init(setState, getState, api);

    function useBound<U>(selector?: (s: T) => U): U | T {
      const sel = (selector ?? ((s: T) => s)) as (s: T) => U | T;
      const cache = useRef<{ state: T; value: U | T } | null>(null);
      const getSnapshot = () => {
        const s = getState();
        const c = cache.current;
        if (c && c.state === s) return c.value;
        const value = sel(s);
        if (c && shallowEqual(c.value, value)) {
          cache.current = { state: s, value: c.value };
          return c.value;
        }
        cache.current = { state: s, value };
        return value;
      };
      return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    }
    return Object.assign(useBound, api) as UseBoundStore<T>;
  };
}
