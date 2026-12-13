import { afterEach, describe, expect, it } from 'vitest';
import { createItemCards } from '@/engine/srs';
import { stubContent } from '../test/content-stub';
import { ankiFileName, buildAnkiRows, toAnkiCsv } from './anki';
import { exportBackup, restoreSnapshot, serializeBackup, tablesHash, takeSnapshot } from './backup';
import { backupReminder } from './backup-reminder';
import { NarDb } from './db';
import { applyImport, inspectBackup } from './import-flow';
import { resetAllData } from './reset';
import { TABLES } from './tables';
import { seedDatabase } from './test-rows';

const opened: NarDb[] = [];
let counter = 0;

function freshDb(): NarDb {
  counter += 1;
  const db = new NarDb(`data-tools-${counter}`);
  opened.push(db);
  return db;
}

afterEach(async () => {
  while (opened.length > 0) await opened.pop()?.delete();
});

const NOW = new Date('2026-12-01T12:00:00.000Z');

describe('the Anki export', () => {
  it('turns words, chunks and own cards into rows once per item', async () => {
    const db = freshDb();
    await db.cards.bulkAdd([
      ...createItemCards('w-name#1', 'word', 'A1', NOW),
      ...createItemCards('ch-my-name-is', 'chunk', 'A1', NOW),
      ...createItemCards('cu-own', 'custom', 'A2', NOW),
      ...createItemCards('g-a1-be-present', 'grammar', 'A1', NOW),
      ...createItemCards('w-missing#1', 'word', 'A1', NOW),
    ]);
    await db.customItems.add({
      id: 'cu-own',
      front: 'deadline',
      back: 'son tarix',
      example: 'The deadline is Friday.',
      createdAt: NOW.toISOString(),
    });
    const rows = await buildAnkiRows(db, stubContent());
    expect(rows.map((row) => row.front).sort()).toEqual(['My name is Kamran.', 'deadline', 'name']);
    expect(rows.find((row) => row.front === 'name')?.back.split('\n')[0]).toBe('ad');
    expect(rows.find((row) => row.front === 'deadline')).toMatchObject({
      back: 'son tarix\nThe deadline is Friday.',
      audio: '',
      tags: 'NarEnglish A2 custom',
    });
  });

  it('writes a file Anki reads: directives, quoted fields and doubled quotes', () => {
    const csv = toAnkiCsv([
      { front: 'say "hi"', back: 'salam,\ndost', audio: '', tags: 'NarEnglish A1 word' },
    ]);
    const lines = csv.split('\n');
    expect(lines.slice(0, 4)).toEqual([
      '#separator:comma',
      '#html:false',
      '#columns:Front,Back,Audio,Tags',
      '#tags column:4',
    ]);
    expect(csv).toContain('"say ""hi""","salam,\ndost","","NarEnglish A1 word"');
    expect(csv.endsWith('\n')).toBe(true);
    expect(ankiFileName(NOW)).toBe('narenglish-anki-2026-12-01.csv');
  });

  it('exports an empty file for a learner with no cards', async () => {
    const rows = await buildAnkiRows(freshDb(), stubContent());
    expect(rows).toEqual([]);
    expect(
      toAnkiCsv(rows)
        .split('\n')
        .filter((line) => !line.startsWith('#') && line),
    ).toEqual([]);
  });
});

describe('the backup reminder', () => {
  it('counts from the last backup, or from the start when there never was one', () => {
    expect(backupReminder(NOW, '2026-11-10T00:00:00.000Z', '2026-10-01T00:00:00.000Z', 14)).toEqual(
      {
        due: true,
        days: 21,
      },
    );
    expect(backupReminder(NOW, '2026-11-25T00:00:00.000Z', undefined, 14)).toEqual({
      due: false,
      days: 6,
    });
    expect(backupReminder(NOW, null, '2026-11-10T12:00:00.000Z', 14)).toEqual({
      due: true,
      days: null,
    });
    expect(backupReminder(NOW, null, '2026-11-25T12:00:00.000Z', 14)).toEqual({
      due: false,
      days: null,
    });
  });

  it('stays quiet when there is nothing to date it from', () => {
    expect(backupReminder(NOW, null, undefined, 14)).toEqual({ due: false, days: null });
  });
});

describe('the import flow', () => {
  it('explains why a file is refused', async () => {
    const db = freshDb();
    expect(await inspectBackup(db, 'not json')).toMatchObject({ ok: false, code: 'not-json' });
    expect(await inspectBackup(db, '{"hello":1}')).toMatchObject({ ok: false, code: 'not-backup' });
    const future = serializeBackup({ ...(await exportBackup(db, NOW)), schemaVersion: 999 });
    expect(await inspectBackup(db, future)).toMatchObject({ ok: false, code: 'too-new' });
  });

  it('previews what the file holds next to what the device holds', async () => {
    const source = freshDb();
    await seedDatabase(source);
    const text = serializeBackup(await exportBackup(source, NOW));
    const target = freshDb();
    const inspected = await inspectBackup(target, text);
    if (!inspected.ok) throw new Error('should be readable');
    expect(inspected.exportedAt).toBe(NOW.toISOString());
    expect(inspected.migratedFrom).toBeNull();
    const cards = inspected.preview.find((entry) => entry.table === 'cards');
    expect(cards).toEqual({ table: 'cards', incoming: 2, existing: 0 });
  });

  it('can skip damaged rows when asked to', async () => {
    const source = freshDb();
    await seedDatabase(source);
    const backup = await exportBackup(source, NOW);
    backup.tables['cards'] = [...(backup.tables['cards'] ?? []), { id: 'broken' }];
    const text = serializeBackup(backup);
    const refused = await inspectBackup(source, text);
    expect(refused).toMatchObject({ ok: false, code: 'invalid-rows' });
    const accepted = await inspectBackup(source, text, true);
    if (!accepted.ok) throw new Error('should be readable');
    expect(accepted.skipped).toHaveLength(1);
  });

  it('keeps a snapshot from before the import so the import can be undone', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const before = await tablesHash(db);
    const other = freshDb();
    const incoming = createItemCards('w-door#1', 'word', 'A1', NOW);
    await other.cards.bulkAdd(incoming);
    const inspected = await inspectBackup(db, serializeBackup(await exportBackup(other, NOW)));
    if (!inspected.ok) throw new Error('should be readable');
    const snapshotId = await applyImport(db, inspected.backup, 'replace', NOW);
    expect(await tablesHash(db)).not.toBe(before);
    expect(await db.cards.count()).toBe(incoming.length);
    expect(await restoreSnapshot(db, snapshotId)).toBe(true);
    expect(await tablesHash(db)).toBe(before);
  });
});

describe('resetting all data', () => {
  it('empties every table, snapshots included', async () => {
    const db = freshDb();
    await seedDatabase(db);
    await takeSnapshot(db, NOW);
    expect(await db.snapshots.count()).toBe(1);
    await resetAllData(db);
    for (const table of TABLES) {
      expect(await db.table(table.name).count(), table.name).toBe(0);
    }
  });
});
