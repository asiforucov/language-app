import { create } from 'zustand';
import {
  advancePomodoro,
  endBreak,
  enterFocus,
  initialPomodoro,
  leaveFocus,
  type PomodoroState,
} from '@/engine/pomodoro';

interface PomodoroStore {
  state: PomodoroState;
  enter: (now: number) => void;
  leave: (now: number) => void;
  advance: (deltaMs: number, now: number) => void;
  skipBreak: () => void;
  reset: () => void;
}

export const usePomodoroStore = create<PomodoroStore>()((set) => ({
  state: initialPomodoro(),
  enter: (now) => {
    set((current) => ({ state: enterFocus(current.state, now) }));
  },
  leave: (now) => {
    set((current) => ({ state: leaveFocus(current.state, now) }));
  },
  advance: (deltaMs, now) => {
    set((current) => ({ state: advancePomodoro(current.state, deltaMs, now) }));
  },
  skipBreak: () => {
    set({ state: endBreak() });
  },
  reset: () => {
    set({ state: initialPomodoro() });
  },
}));
