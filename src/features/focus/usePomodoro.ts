import { useEffect, useState } from 'react';
import { breakRemainingMs, workRemainingMs } from '@/engine/pomodoro';
import { usePomodoroStore } from './pomodoro-store';

const TICK_MS = 1000;

export interface PomodoroView {
  enabled: boolean;
  onBreak: boolean;
  workLeftMs: number;
  breakLeftMs: number;
  skipBreak: () => void;
}

export function usePomodoro(enabled: boolean): PomodoroView {
  const state = usePomodoroStore((store) => store.state);
  const skipBreak = usePomodoroStore((store) => store.skipBreak);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return undefined;
    const store = usePomodoroStore.getState();
    store.enter(Date.now());
    let last = Date.now();
    const timer = window.setInterval(() => {
      const current = Date.now();
      const delta = current - last;
      last = current;
      if (document.visibilityState === 'visible') {
        usePomodoroStore.getState().advance(delta, current);
      }
      setNow(current);
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
      usePomodoroStore.getState().leave(Date.now());
    };
  }, [enabled]);

  return {
    enabled,
    onBreak: enabled && state.phase === 'break',
    workLeftMs: workRemainingMs(state),
    breakLeftMs: breakRemainingMs(state, now),
    skipBreak,
  };
}
