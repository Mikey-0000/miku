import { create } from './createStore';
import type { Expression, Line } from '@/data/dialogue';

interface CompanionState {
  text: string;
  mood: Expression;
  bubbleUntil: number;
  /** Manual expression override from the Assistant app (0 = none). */
  forced: Expression | null;
  say: (line: Line, ms?: number) => void;
  hush: () => void;
  force: (e: Expression | null) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useCompanion = create<CompanionState>()((set, get) => ({
  text: '',
  mood: 'neutral',
  bubbleUntil: 0,
  forced: null,
  say: (line, ms = 5200) => {
    if (timer) clearTimeout(timer);
    set({ text: line.text, mood: line.mood, bubbleUntil: Date.now() + ms });
    timer = setTimeout(() => get().hush(), ms);
  },
  hush: () => set({ text: '', bubbleUntil: 0, mood: 'neutral' }),
  force: (forced) => set({ forced }),
}));
