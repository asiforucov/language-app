import { applyPrefs, parsePrefs, selectPrefs, STORAGE_KEY, useUiStore } from '@/app/ui-store';
import type { NarDb } from './db';
import { loadSettings, saveSetting } from './settings';

export async function syncUiPrefs(db: NarDb): Promise<() => void> {
  const stored = (await loadSettings(db)).ui;
  const hasLocal = window.localStorage.getItem(STORAGE_KEY) !== null;
  if (!hasLocal && Object.keys(stored).length > 0) {
    const prefs = parsePrefs(JSON.stringify(stored));
    useUiStore.getState().update(prefs);
    applyPrefs(
      document.documentElement,
      prefs,
      window.matchMedia('(prefers-color-scheme: dark)').matches,
    );
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = useUiStore.subscribe((state) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void saveSetting(db, 'ui', { ...selectPrefs(state) });
    }, 300);
  });
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
