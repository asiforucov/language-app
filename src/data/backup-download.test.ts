import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBackup } from './backup-download';
import { NarDb } from './db';
import { loadSettings } from './settings';
import { seedDatabase } from './test-rows';

let db: NarDb | null = null;

afterEach(async () => {
  vi.restoreAllMocks();
  await db?.delete();
  db = null;
});

describe('downloadBackup', () => {
  it('creates a dated JSON file, clicks a download link and remembers the time', async () => {
    db = new NarDb('download-test');
    await seedDatabase(db);
    const created: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      created.push(blob as Blob);
      return 'blob:test';
    });
    URL.revokeObjectURL = vi.fn();
    let downloaded = '';
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloaded = this.download;
    });
    const now = new Date('2026-12-01T09:00:00.000Z');
    const name = await downloadBackup(db, now);
    expect(name).toBe('narenglish-backup-2026-12-01.json');
    expect(downloaded).toBe(name);
    expect(click).toHaveBeenCalledOnce();
    const text = await created[0]?.text();
    expect(JSON.parse(text ?? '{}')).toMatchObject({ app: 'narenglish' });
    expect((await loadSettings(db)).lastBackupAt).toBe(now.toISOString());
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
