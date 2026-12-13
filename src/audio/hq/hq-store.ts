import { create } from 'zustand';

export type HqStatus = 'idle' | 'downloading' | 'ready' | 'error';

export interface HqState {
  status: HqStatus;
  loaded: number;
  total: number;
  message: string | null;
}

export const useHqStore = create<HqState>()(() => ({
  status: 'idle',
  loaded: 0,
  total: 0,
  message: null,
}));
