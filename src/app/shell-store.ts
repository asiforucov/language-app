import { create } from 'zustand';
import type { Level } from '@/i18n/types';

export interface ShellStats {
  level: Level;
  dueCount: number;
  streakDays: number;
  xp: number;
}

export function dueBadge(count: number): string {
  return count > 99 ? '99+' : String(count);
}

interface ShellState extends ShellStats {
  setShell: (patch: Partial<ShellStats>) => void;
}

export const useShellStore = create<ShellState>()((set) => ({
  level: 'A0',
  dueCount: 0,
  streakDays: 0,
  xp: 0,
  setShell: (patch) => {
    set(patch);
  },
}));
