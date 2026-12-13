import { create } from 'zustand';

export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  needRefresh: boolean;
  offlineReady: boolean;
  update: (() => Promise<void>) | null;
  installEvent: InstallPromptEvent | null;
  installed: boolean;
  markNeedRefresh: (update: () => Promise<void>) => void;
  markOfflineReady: () => void;
  setInstallEvent: (event: InstallPromptEvent | null) => void;
  markInstalled: () => void;
}

export const usePwaStore = create<PwaState>()((set) => ({
  needRefresh: false,
  offlineReady: false,
  update: null,
  installEvent: null,
  installed: false,
  markNeedRefresh: (update) => {
    set({ needRefresh: true, update });
  },
  markOfflineReady: () => {
    set({ offlineReady: true });
  },
  setInstallEvent: (event) => {
    set({ installEvent: event });
  },
  markInstalled: () => {
    set({ installed: true, installEvent: null });
  },
}));

export function isStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

export function isIos(): boolean {
  const agent = window.navigator.userAgent ?? '';
  const touchMac = agent.includes('Macintosh') && window.navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/.test(agent) || touchMac;
}
