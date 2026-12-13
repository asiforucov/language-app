import {
  exportBackup,
  importBackup,
  parseBackup,
  serializeBackup,
  tablesHash,
} from '@/data/backup';
import { getDatabase } from '@/data/db';
import { loadSettings, saveSetting, type SettingKey, type SettingsValues } from '@/data/settings';
import { TABLES } from '@/data/tables';
import { usePwaStore } from '@/pwa/pwa-store';
import { seedDatabase } from '@/data/test-rows';
import { seedDueCards } from './fixtures/demo-learner';

export interface NarDevApi {
  seed(): Promise<void>;
  seedDue(count: number): Promise<number>;
  reset(): Promise<void>;
  hash(): Promise<string>;
  exportText(): Promise<string>;
  importText(text: string, mode: 'replace' | 'merge'): Promise<boolean>;
  count(table: string): Promise<number>;
  setSetting<K extends SettingKey>(key: K, value: SettingsValues[K]): Promise<void>;
  settings(): Promise<SettingsValues>;
  pwaUpdate(): void;
}

declare global {
  interface Window {
    narDev?: NarDevApi;
  }
}

export async function installDevApi(): Promise<void> {
  const { db } = await getDatabase();
  window.narDev = {
    seed: () => seedDatabase(db),
    seedDue: (count) => seedDueCards(db, count, new Date()),
    reset: async () => {
      for (const table of TABLES) await db.table(table.name).clear();
    },
    hash: () => tablesHash(db),
    exportText: async () => serializeBackup(await exportBackup(db, new Date())),
    importText: async (text, mode) => {
      const parsed = parseBackup(text);
      if (!parsed.ok) return false;
      await importBackup(db, parsed.backup, mode);
      return true;
    },
    count: (table) => db.table(table).count(),
    setSetting: (key, value) => saveSetting(db, key, value),
    settings: () => loadSettings(db),
    pwaUpdate: () => {
      usePwaStore.getState().markNeedRefresh(() => {
        window.sessionStorage.setItem('narenglish:pwa-updated', '1');
        return Promise.resolve();
      });
    },
  };
}
