import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFS, STORAGE_KEY, useUiStore } from '@/app/ui-store';
import { NarDb } from './db';
import { loadSettings, saveSetting } from './settings';
import { syncUiPrefs } from './ui-prefs-sync';

let counter = 0;
const opened: NarDb[] = [];

afterEach(async () => {
  vi.useRealTimers();
  window.localStorage.clear();
  useUiStore.setState({ ...DEFAULT_PREFS });
  while (opened.length > 0) await opened.pop()?.delete();
});

function freshDb(): NarDb {
  counter += 1;
  const db = new NarDb(`sync-db-${counter}`);
  opened.push(db);
  return db;
}

describe('syncUiPrefs', () => {
  it('restores preferences from the database when this browser has none', async () => {
    const db = freshDb();
    await saveSetting(db, 'ui', { theme: 'dark', size: 'l', calm: true });
    const stop = await syncUiPrefs(db);
    expect(useUiStore.getState().theme).toBe('dark');
    expect(useUiStore.getState().size).toBe('l');
    expect(useUiStore.getState().calm).toBe(true);
    stop();
  });

  it('keeps local preferences when the browser already has them', async () => {
    const db = freshDb();
    await saveSetting(db, 'ui', { theme: 'dark' });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'light' }));
    const stop = await syncUiPrefs(db);
    expect(useUiStore.getState().theme).toBe('system');
    stop();
  });

  it('writes later changes to the database after a short delay', async () => {
    const db = freshDb();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const stop = await syncUiPrefs(db);
    useUiStore.getState().update({ size: 'xl' });
    await vi.advanceTimersByTimeAsync(400);
    vi.useRealTimers();
    expect((await loadSettings(db)).ui).toMatchObject({ size: 'xl' });
    stop();
  });
});
