import { create } from 'zustand';
import type { LangPref } from '@/i18n/types';

export const THEME_PREFS = ['system', 'light', 'dark'] as const;
export const TEXT_SIZES = ['s', 'm', 'l', 'xl'] as const;
export const ACCENTS = ['us', 'uk'] as const;
const LANG_PREFS = ['auto', 'az', 'en'] as const;

export interface UiPrefs {
  theme: (typeof THEME_PREFS)[number];
  size: (typeof TEXT_SIZES)[number];
  calm: boolean;
  uiLang: LangPref;
  accent: (typeof ACCENTS)[number];
  sound: boolean;
  railCollapsed: boolean;
  quiet: boolean;
}

export type ThemePref = UiPrefs['theme'];
export type TextSize = UiPrefs['size'];
export type Accent = UiPrefs['accent'];

export const STORAGE_KEY = 'narenglish:ui';

export const DEFAULT_PREFS: UiPrefs = {
  theme: 'system',
  size: 'm',
  calm: false,
  uiLang: 'auto',
  accent: 'us',
  sound: true,
  railCollapsed: false,
  quiet: false,
};

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.find((candidate) => candidate === value) ?? fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function parsePrefs(raw: string | null): UiPrefs {
  if (!raw) return DEFAULT_PREFS;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return DEFAULT_PREFS;
  }
  if (typeof value !== 'object' || value === null) return DEFAULT_PREFS;
  const source = value as Record<string, unknown>;
  return {
    theme: oneOf(source['theme'], THEME_PREFS, DEFAULT_PREFS.theme),
    size: oneOf(source['size'], TEXT_SIZES, DEFAULT_PREFS.size),
    calm: flag(source['calm'], DEFAULT_PREFS.calm),
    uiLang: oneOf(source['uiLang'], LANG_PREFS, DEFAULT_PREFS.uiLang),
    accent: oneOf(source['accent'], ACCENTS, DEFAULT_PREFS.accent),
    sound: flag(source['sound'], DEFAULT_PREFS.sound),
    railCollapsed: flag(source['railCollapsed'], DEFAULT_PREFS.railCollapsed),
    quiet: flag(source['quiet'], DEFAULT_PREFS.quiet),
  };
}

export function resolveTheme(theme: ThemePref, systemDark: boolean): 'light' | 'dark' {
  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
}

export function applyPrefs(root: HTMLElement, prefs: UiPrefs, systemDark: boolean): void {
  root.dataset['theme'] = resolveTheme(prefs.theme, systemDark);
  root.dataset['size'] = prefs.size;
  if (prefs.calm) root.dataset['calm'] = 'true';
  else delete root.dataset['calm'];
}

interface UiState extends UiPrefs {
  update: (patch: Partial<UiPrefs>) => void;
}

function readStored(): UiPrefs {
  try {
    return parsePrefs(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_PREFS;
  }
}

export const useUiStore = create<UiState>()((set) => ({
  ...readStored(),
  update: (patch) => {
    set(patch);
  },
}));

export function selectPrefs(state: UiState): UiPrefs {
  return {
    theme: state.theme,
    size: state.size,
    calm: state.calm,
    uiLang: state.uiLang,
    accent: state.accent,
    sound: state.sound,
    railCollapsed: state.railCollapsed,
    quiet: state.quiet,
  };
}

export function langPref(state: Pick<UiState, 'uiLang'>): LangPref {
  return state.uiLang;
}

export function bindUiStore(): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const sync = (state: UiState) => {
    const prefs = selectPrefs(state);
    applyPrefs(document.documentElement, prefs, media.matches);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      return;
    }
  };
  sync(useUiStore.getState());
  const unsubscribe = useUiStore.subscribe(sync);
  const onSystemChange = () => {
    sync(useUiStore.getState());
  };
  media.addEventListener('change', onSystemChange);
  return () => {
    unsubscribe();
    media.removeEventListener('change', onSystemChange);
  };
}
