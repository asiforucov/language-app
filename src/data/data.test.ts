import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  backupFileName,
  daysSince,
  exportBackup,
  hashText,
  importBackup,
  mergeRows,
  migrateBackup,
  parseBackup,
  previewBackup,
  restoreSnapshot,
  serializeBackup,
  SNAPSHOTS_KEPT,
  tablesHash,
  takeSnapshot,
  takeSnapshotIfDue,
} from './backup';
import { CURRENT_SCHEMA_VERSION, NarDb, openDatabase } from './db';
import { createRepos } from './repos';
import type { Backup } from './schemas';
import {
  DEFAULT_SETTINGS,
  isSettingKey,
  loadSettings,
  newCardsForLevel,
  saveSetting,
  useSettingsStore,
  validateSetting,
} from './settings';
import { TABLES, tableDef, type Row } from './tables';
import { sampleRows, seedDatabase } from './test-rows';

const opened: NarDb[] = [];
let counter = 0;

function freshDb(): NarDb {
  counter += 1;
  const db = new NarDb(`test-db-${counter}`);
  opened.push(db);
  return db;
}

afterEach(async () => {
  while (opened.length > 0) await opened.pop()?.delete();
});

const NOW = new Date('2026-12-01T12:00:00.000Z');

describe('table registry', () => {
  it('has a sample row that validates for every backed-up table', () => {
    for (const table of TABLES.filter((entry) => entry.backup)) {
      const rows = sampleRows[table.name];
      expect(rows?.length, table.name).toBeGreaterThan(0);
      for (const row of rows ?? []) {
        expect(table.schema.safeParse(row).success, table.name).toBe(true);
      }
    }
  });

  it('stores and reads a row from every table', async () => {
    const db = freshDb();
    await seedDatabase(db);
    for (const [name, rows] of Object.entries(sampleRows)) {
      expect(await db.table(name).count(), name).toBe(rows.length);
    }
  });

  it('finds table definitions and rejects unknown names', () => {
    expect(tableDef('cards').strategy).toBe('newer');
    expect(() => tableDef('nope')).toThrow(/Unknown table/);
  });

  it('keeps snapshots, audio cache and diagnostics out of backups', () => {
    expect(TABLES.filter((table) => !table.backup).map((table) => table.name)).toEqual([
      'snapshots',
      'audioCache',
      'diagnostics',
    ]);
  });
});

describe('database', () => {
  it('opens persistently when IndexedDB works', async () => {
    const result = await openDatabase('open-test-db');
    opened.push(result.db);
    expect(result.mode).toBe('persistent');
  });

  it('falls back to memory when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const result = await openDatabase('memory-test-db');
    vi.unstubAllGlobals();
    opened.push(result.db);
    expect(result.mode).toBe('memory');
    expect(result.error?.message).toMatch(/not available/);
    await result.db.settings.put({ key: 'dailyMinutes', value: 30, updatedAt: NOW.toISOString() });
    expect(await result.db.settings.count()).toBe(1);
  });
});

describe('repositories', () => {
  it('returns due unsuspended cards in due order within the limit', async () => {
    const db = freshDb();
    const repos = createRepos(db);
    const base = sampleRows['cards']?.[0] as Row;
    const card = (id: string, due: string, suspended: 0 | 1) =>
      ({
        ...base,
        id,
        itemId: id,
        due,
        suspended,
        fsrs: { ...(base['fsrs'] as Row), due },
      }) as never;
    await repos.cards.bulkPut([
      card('a', '2026-11-30T00:00:00.000Z', 0),
      card('b', '2026-11-29T00:00:00.000Z', 0),
      card('c', '2026-11-28T00:00:00.000Z', 1),
      card('d', '2026-12-05T00:00:00.000Z', 0),
    ]);
    const due = await repos.cards.dueNow('2026-12-01T00:00:00.000Z', 10);
    expect(due.map((entry) => entry.id)).toEqual(['b', 'a']);
    expect((await repos.cards.dueNow('2026-12-01T00:00:00.000Z', 1)).length).toBe(1);
    expect(await repos.cards.countDue('2026-12-01T00:00:00.000Z')).toBe(2);
    expect((await repos.cards.byItem('a')).length).toBe(1);
    expect(await repos.cards.get('d')).toBeDefined();
  });

  it('stores profile, streak, progress, lesson state and logs', async () => {
    const db = freshDb();
    const repos = createRepos(db);
    await repos.profile.save(sampleRows['profile']?.[0] as never);
    await repos.streak.save(sampleRows['streak']?.[0] as never);
    await repos.unitProgress.save(sampleRows['unitProgress']?.[0] as never);
    await repos.lessonState.save(sampleRows['lessonState']?.[0] as never);
    await repos.logs.addAttempt(sampleRows['attempts']?.[0] as never);
    await repos.logs.addReview(sampleRows['reviewLogs']?.[0] as never);
    expect((await repos.profile.get())?.name).toBe('Kamran');
    expect((await repos.streak.get())?.current).toBe(5);
    expect((await repos.unitProgress.all()).length).toBe(1);
    expect((await repos.unitProgress.get('u-a1-01'))?.unlocked).toBe(true);
    expect((await repos.logs.attemptsFor('ex-a1-01-001')).length).toBe(1);
    expect((await repos.lessonState.get('l-a1-01-3'))?.stepIndex).toBe(4);
    await repos.lessonState.clear('l-a1-01-3');
    expect(await repos.lessonState.get('l-a1-01-3')).toBeUndefined();
  });
});

describe('backup round trip', () => {
  it('export, reset and import restores an identical state', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const before = await tablesHash(db);
    const text = serializeBackup(await exportBackup(db, NOW));
    for (const table of TABLES) await db.table(table.name).clear();
    expect(await tablesHash(db)).not.toBe(before);
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) await importBackup(db, parsed.backup, 'replace');
    expect(await tablesHash(db)).toBe(before);
  });

  it('imports into a different database and keeps the data identical', async () => {
    const source = freshDb();
    await seedDatabase(source);
    const target = freshDb();
    const parsed = parseBackup(serializeBackup(await exportBackup(source, NOW)));
    if (!parsed.ok) throw new Error('parse failed');
    await importBackup(target, parsed.backup, 'replace');
    expect(await tablesHash(target)).toBe(await tablesHash(source));
  });

  it('names the file by date and exposes the schema version', async () => {
    const db = freshDb();
    const backup = await exportBackup(db, NOW);
    expect(backupFileName(NOW)).toBe('narenglish-backup-2026-12-01.json');
    expect(backup.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(Object.keys(backup.tables)).not.toContain('snapshots');
  });

  it('previews incoming and existing counts per table', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const preview = await previewBackup(db, await exportBackup(db, NOW));
    const cards = preview.find((entry) => entry.table === 'cards');
    expect(cards).toEqual({ table: 'cards', incoming: 2, existing: 2 });
  });
});

describe('backup validation', () => {
  it('rejects text that is not JSON', () => {
    expect(parseBackup('hello')).toEqual({ ok: false, code: 'not-json', problems: [] });
  });

  it('rejects JSON that is not a NarEnglish backup', () => {
    expect(parseBackup('{"a":1}')).toMatchObject({ ok: false, code: 'not-backup' });
    expect(parseBackup('[]')).toMatchObject({ ok: false, code: 'not-backup' });
  });

  it('rejects a backup from a newer app version', () => {
    const backup = {
      app: 'narenglish',
      schemaVersion: 99,
      exportedAt: NOW.toISOString(),
      tables: {},
    };
    expect(parseBackup(JSON.stringify(backup))).toMatchObject({ ok: false, code: 'too-new' });
  });

  it('lists invalid rows or skips them on request', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const backup = await exportBackup(db, NOW);
    (backup.tables['cards'] as Row[])[0] = { id: 'broken' };
    const strict = parseBackup(JSON.stringify(backup));
    expect(strict).toMatchObject({ ok: false, code: 'invalid-rows' });
    if (!strict.ok) expect(strict.problems[0]).toMatchObject({ table: 'cards', index: 0 });
    const lenient = parseBackup(JSON.stringify(backup), { skipInvalid: true });
    expect(lenient.ok).toBe(true);
    if (lenient.ok) {
      expect(lenient.skipped.length).toBeGreaterThan(0);
      expect(lenient.backup.tables['cards']).toHaveLength(1);
    }
  });

  it('reports unknown tables from future versions without failing', async () => {
    const db = freshDb();
    const backup = await exportBackup(db, NOW);
    backup.tables['futureTable'] = [{ a: 1 }];
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok && parsed.unknownTables).toEqual(['futureTable']);
  });
});

describe('migrations', () => {
  const base: Backup = {
    app: 'narenglish',
    schemaVersion: 1,
    exportedAt: NOW.toISOString(),
    tables: {},
  };

  it('runs every step from the old version to the target', () => {
    const calls: number[] = [];
    const migrated = migrateBackup(
      base,
      {
        1: (backup) => {
          calls.push(1);
          return { ...backup, tables: { ...backup.tables, a: [] } };
        },
        2: (backup) => {
          calls.push(2);
          return { ...backup, tables: { ...backup.tables, b: [] } };
        },
      },
      3,
    );
    expect(calls).toEqual([1, 2]);
    expect(migrated.schemaVersion).toBe(3);
    expect(Object.keys(migrated.tables)).toEqual(['a', 'b']);
  });

  it('fails clearly when a step is missing', () => {
    expect(() => migrateBackup(base, {}, 2)).toThrow(/No migration from schema version 1/);
  });

  it('parseBackup migrates older files and reports where they came from', () => {
    const parsed = parseBackup(JSON.stringify(base), {
      target: 2,
      migrations: { 1: (backup) => backup },
    });
    expect(parsed.ok && parsed.migratedFrom).toBe(1);
    expect(parsed.ok && parsed.backup.schemaVersion).toBe(2);
  });
});

describe('merge import', () => {
  it('keeps the newer card, adds new ones and never duplicates logs', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const local = (await db.cards.get('w-door#1::recognition')) as unknown as Row;
    const stale = {
      ...local,
      fsrs: { ...(local['fsrs'] as Row), last_review: '2026-11-01T00:00:00.000Z', reps: 1 },
    };
    const fresh = {
      ...local,
      id: 'w-key#1::recognition',
      itemId: 'w-key#1',
    };
    const incoming: Backup = {
      app: 'narenglish',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: NOW.toISOString(),
      tables: {
        cards: [stale, fresh],
        reviewLogs: sampleRows['reviewLogs'] as unknown[],
        attempts: [
          ...(sampleRows['attempts'] as unknown[]),
          { ...(sampleRows['attempts']?.[0] as Row), ts: '2026-12-09T10:00:00.000Z' },
        ],
      },
    };
    await importBackup(db, incoming, 'merge');
    const door = await db.cards.get('w-door#1::recognition');
    expect(door?.fsrs.reps).toBe(3);
    expect(await db.cards.count()).toBe(3);
    expect(await db.reviewLogs.count()).toBe(1);
    expect(await db.attempts.count()).toBe(3);
    expect(await db.settings.count()).toBe(2);
  });

  it('replace import clears tables the backup does not contain', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const empty: Backup = {
      app: 'narenglish',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: NOW.toISOString(),
      tables: { cards: [sampleRows['cards']?.[0]] },
    };
    await importBackup(db, empty, 'replace');
    expect(await db.cards.count()).toBe(1);
    expect(await db.attempts.count()).toBe(0);
  });

  describe('mergeRows strategies', () => {
    it('newer: writes only a row that is newer than the local one', () => {
      const table = tableDef('settings');
      const local = [{ key: 'a', value: 1, updatedAt: '2026-01-02T00:00:00.000Z' }];
      expect(
        mergeRows(table, local, [{ key: 'a', value: 2, updatedAt: '2026-01-01T00:00:00.000Z' }]),
      ).toEqual([]);
      expect(
        mergeRows(table, local, [{ key: 'a', value: 2, updatedAt: '2026-01-03T00:00:00.000Z' }]),
      ).toHaveLength(1);
      expect(
        mergeRows(table, local, [{ key: 'b', value: 3, updatedAt: '2026-01-01T00:00:00.000Z' }]),
      ).toHaveLength(1);
    });

    it('local: keeps an existing row and adds a missing one', () => {
      const table = tableDef('profile');
      const row = sampleRows['profile']?.[0] as Row;
      expect(mergeRows(table, [row], [{ ...row, name: 'Other' }])).toEqual([]);
      expect(mergeRows(table, [], [row])).toEqual([row]);
    });

    it('append: skips duplicates by content and strips the autoincrement id', () => {
      const table = tableDef('journal');
      const row = { id: 7, date: '2026-11-30', text: 'Hello', lang: 'en' };
      expect(mergeRows(table, [{ ...row, id: 1 }], [row])).toEqual([]);
      const added = mergeRows(table, [], [row, { ...row }]);
      expect(added).toHaveLength(1);
      expect(added[0]).not.toHaveProperty('id');
    });

    it('union: adds missing members only', () => {
      const table = tableDef('listItems');
      const item = sampleRows['listItems']?.[0] as Row;
      expect(mergeRows(table, [item], [item])).toEqual([]);
      expect(mergeRows(table, [], [item])).toEqual([item]);
    });

    it('custom: unit progress merges lessons and keeps the best score and earliest start', () => {
      const table = tableDef('unitProgress');
      const merged = mergeRows(
        table,
        [
          {
            unitId: 'u',
            lessonsDone: ['l1'],
            unlocked: false,
            startedAt: '2026-02-01T00:00:00.000Z',
          },
        ],
        [
          {
            unitId: 'u',
            lessonsDone: ['l2'],
            unlocked: true,
            bossScore: 0.9,
            startedAt: '2026-01-01T00:00:00.000Z',
            completedAt: '2026-03-01T00:00:00.000Z',
          },
        ],
      );
      expect(merged[0]).toEqual({
        unitId: 'u',
        lessonsDone: ['l1', 'l2'],
        unlocked: true,
        bossScore: 0.9,
        startedAt: '2026-01-01T00:00:00.000Z',
        completedAt: '2026-03-01T00:00:00.000Z',
      });
      const bare = mergeRows(
        table,
        [{ unitId: 'u', lessonsDone: [], unlocked: false }],
        [{ unitId: 'u', lessonsDone: [], unlocked: false }],
      );
      expect(bare[0]).toEqual({ unitId: 'u', lessonsDone: [], unlocked: false });
    });

    it('custom: streak keeps the most recent activity, best longest run and all rest days', () => {
      const table = tableDef('streak');
      const merged = mergeRows(
        table,
        [
          {
            id: 'me',
            current: 3,
            longest: 10,
            lastActiveDate: '2026-11-01',
            freezes: 1,
            restDays: ['2026-10-30'],
          },
        ],
        [
          {
            id: 'me',
            current: 6,
            longest: 6,
            lastActiveDate: '2026-11-20',
            freezes: 2,
            restDays: ['2026-11-05'],
          },
        ],
      );
      expect(merged[0]).toEqual({
        id: 'me',
        current: 6,
        longest: 10,
        freezes: 2,
        restDays: ['2026-10-30', '2026-11-05'],
        lastActiveDate: '2026-11-20',
      });
      const none = mergeRows(
        table,
        [{ id: 'me', current: 0, longest: 0, freezes: 0, restDays: [] }],
        [{ id: 'me', current: 0, longest: 0, freezes: 0, restDays: [] }],
      );
      expect(none[0]).not.toHaveProperty('lastActiveDate');
    });

    it('custom: quests prefer the later period, then the higher progress', () => {
      const table = tableDef('quests');
      const q = (periodKey: string, progress: number) => ({
        id: 'q',
        periodKey,
        progress,
        target: 10,
        done: false,
      });
      expect(mergeRows(table, [q('2026-11-01', 9)], [q('2026-11-02', 1)])[0]).toMatchObject({
        periodKey: '2026-11-02',
      });
      expect(mergeRows(table, [q('2026-11-02', 1)], [q('2026-11-01', 9)])[0]).toMatchObject({
        periodKey: '2026-11-02',
      });
      expect(mergeRows(table, [q('2026-11-02', 1)], [q('2026-11-02', 5)])[0]).toMatchObject({
        progress: 5,
      });
      expect(mergeRows(table, [q('2026-11-02', 5)], [q('2026-11-02', 1)])[0]).toMatchObject({
        progress: 5,
      });
    });

    it('custom: achievements keep the earliest date', () => {
      const table = tableDef('achievements');
      expect(
        mergeRows(
          table,
          [{ id: 'a', earnedAt: '2026-02-01T00:00:00.000Z' }],
          [{ id: 'a', earnedAt: '2026-01-01T00:00:00.000Z' }],
        )[0],
      ).toEqual({ id: 'a', earnedAt: '2026-01-01T00:00:00.000Z' });
      expect(
        mergeRows(
          table,
          [{ id: 'a', earnedAt: '2026-01-01T00:00:00.000Z' }],
          [{ id: 'a', earnedAt: '2026-02-01T00:00:00.000Z' }],
        )[0],
      ).toEqual({ id: 'a', earnedAt: '2026-01-01T00:00:00.000Z' });
    });

    it('newer without an updated function never overwrites', () => {
      const table = { ...tableDef('settings'), updated: undefined };
      const row = { key: 'a', value: 1, updatedAt: '2026-01-01T00:00:00.000Z' };
      expect(mergeRows(table, [row], [{ ...row, value: 2 }])).toEqual([]);
    });
  });
});

describe('snapshots', () => {
  it('takes a weekly snapshot and keeps only the last four', async () => {
    const db = freshDb();
    await seedDatabase(db);
    expect(await takeSnapshotIfDue(db, NOW)).not.toBeNull();
    expect(await takeSnapshotIfDue(db, new Date(NOW.getTime() + 3 * 86_400_000))).toBeNull();
    for (let week = 1; week <= 6; week += 1) {
      expect(
        await takeSnapshotIfDue(db, new Date(NOW.getTime() + week * 8 * 86_400_000)),
      ).not.toBeNull();
    }
    expect(await db.snapshots.count()).toBe(SNAPSHOTS_KEPT);
  });

  it('restores a snapshot to undo a bad import', async () => {
    const db = freshDb();
    await seedDatabase(db);
    const before = await tablesHash(db);
    const id = await takeSnapshot(db, NOW);
    await db.cards.clear();
    await db.attempts.clear();
    expect(await tablesHash(db)).not.toBe(before);
    expect(await restoreSnapshot(db, id)).toBe(true);
    expect(await tablesHash(db)).toBe(before);
    expect(await restoreSnapshot(db, 9999)).toBe(false);
  });

  it('refuses to restore a snapshot with unreadable data', async () => {
    const db = freshDb();
    const id = await db.snapshots.add({ ts: NOW.toISOString(), schemaVersion: 1, data: 'garbage' });
    expect(await restoreSnapshot(db, id)).toBe(false);
  });

  it('counts days since the last backup', () => {
    expect(daysSince(undefined, NOW)).toBeNull();
    expect(daysSince('2026-11-17T12:00:00.000Z', NOW)).toBe(14);
  });
});

describe('hashing', () => {
  it('is stable and sensitive to small changes', () => {
    expect(hashText('abc')).toBe(hashText('abc'));
    expect(hashText('abc')).not.toBe(hashText('abd'));
    expect(hashText('')).toHaveLength(14);
  });

  it('ignores autoincrement ids and row order', async () => {
    const a = freshDb();
    const b = freshDb();
    await a.journal.bulkAdd([
      { date: '2026-11-30', text: 'one', lang: 'en' },
      { date: '2026-11-29', text: 'two', lang: 'en' },
    ]);
    await b.journal.add({ date: '2026-11-29', text: 'two', lang: 'en' });
    await b.journal.add({ date: '2026-11-30', text: 'one', lang: 'en' });
    expect(await tablesHash(a)).toBe(await tablesHash(b));
  });
});

describe('settings', () => {
  it('returns defaults, then stored values, ignoring invalid or unknown rows', async () => {
    const db = freshDb();
    expect(await loadSettings(db)).toEqual(DEFAULT_SETTINGS);
    await saveSetting(db, 'dailyMinutes', 45, NOW);
    await db.settings.put({ key: 'desiredRetention', value: 5, updatedAt: NOW.toISOString() });
    await db.settings.put({ key: 'mystery', value: 1, updatedAt: NOW.toISOString() });
    const loaded = await loadSettings(db);
    expect(loaded.dailyMinutes).toBe(45);
    expect(loaded.desiredRetention).toBe(0.9);
  });

  it('validates values before saving', async () => {
    const db = freshDb();
    await expect(saveSetting(db, 'desiredRetention', 0.5)).rejects.toThrow();
    expect(() => validateSetting('eveningTime', '25:61')).toThrow();
    expect(validateSetting('eveningTime', '21:30')).toBe('21:30');
    expect(validateSetting('reminderTime', null)).toBeNull();
    expect(isSettingKey('dailyMinutes')).toBe(true);
    expect(isSettingKey('mystery')).toBe(false);
  });

  it('keeps the light day off until the learner picks a weekday from 0 to 6', async () => {
    const db = freshDb();
    expect((await loadSettings(db)).restWeekday).toBeNull();
    expect(validateSetting('restWeekday', null)).toBeNull();
    expect(validateSetting('restWeekday', 0)).toBe(0);
    expect(validateSetting('restWeekday', 6)).toBe(6);
    for (const bad of [7, -1, 2.5, '3', undefined]) {
      expect(() => validateSetting('restWeekday', bad)).toThrow();
    }
    await saveSetting(db, 'restWeekday', 3, NOW);
    expect((await loadSettings(db)).restWeekday).toBe(3);
    await saveSetting(db, 'restWeekday', null, NOW);
    expect((await loadSettings(db)).restWeekday).toBeNull();
  });

  it('sizes a batch of new cards by level unless the learner chose a number', () => {
    expect(newCardsForLevel('auto', 'A0')).toBe(25);
    expect(newCardsForLevel('auto', 'A1')).toBe(25);
    expect(newCardsForLevel('auto', 'A2')).toBe(30);
    expect(newCardsForLevel('auto', 'B2')).toBe(35);
    expect(newCardsForLevel(12, 'B2')).toBe(12);
  });

  it('the store loads, updates optimistically and persists', async () => {
    const db = freshDb();
    await saveSetting(db, 'dailyMinutes', 90, NOW);
    await useSettingsStore.getState().init(db);
    expect(useSettingsStore.getState().ready).toBe(true);
    expect(useSettingsStore.getState().values.dailyMinutes).toBe(90);
    await useSettingsStore.getState().set('playbackSpeed', 0.8);
    expect(useSettingsStore.getState().values.playbackSpeed).toBe(0.8);
    expect((await loadSettings(db)).playbackSpeed).toBe(0.8);
    await expect(useSettingsStore.getState().set('dailyMinutes', 1)).rejects.toThrow();
  });
});

describe('schema version 3 (weekly reflection)', () => {
  it('upgrades a version 2 database without losing rows and adds the reflections table', async () => {
    const { default: Dexie } = await import('dexie');
    const { STORES_V2 } = await import('./stores');
    const name = 'upgrade-v3-test-db';
    const old = new Dexie(name);
    old.version(2).stores(STORES_V2);
    await old.open();
    await old.table('activity').put({
      date: '2026-11-30',
      minutes: 12,
      input: 3,
      output: 2,
      language: 6,
      fluency: 1,
    });
    old.close();
    const db = new NarDb(name);
    opened.push(db);
    await db.open();
    expect(await db.activity.count()).toBe(1);
    await db.reflections.put({
      week: '2026-W49',
      date: '2026-12-06',
      confidence: 4,
      focus: 'Yazı',
      updatedAt: '2026-12-06T10:00:00.000Z',
    });
    expect((await db.reflections.get('2026-W49'))?.confidence).toBe(4);
  });

  it('still reads a version 2 backup that has no reflections', async () => {
    const source = freshDb();
    await seedDatabase(source);
    const backup = await exportBackup(source, NOW);
    const legacy = { ...backup, schemaVersion: 2, tables: { ...backup.tables } };
    delete legacy.tables['reflections'];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.migratedFrom).toBe(2);
    const target = freshDb();
    await importBackup(target, parsed.backup, 'replace');
    expect(await target.reflections.count()).toBe(0);
    expect(await target.cards.count()).toBeGreaterThan(0);
  });

  it('keeps the newer answer when the same week is in both backups', () => {
    const def = tableDef('reflections');
    const older = {
      week: '2026-W49',
      date: '2026-12-06',
      confidence: 2,
      focus: 'a',
      updatedAt: '2026-12-06T08:00:00.000Z',
    };
    const newer = { ...older, confidence: 5, focus: 'b', updatedAt: '2026-12-06T09:00:00.000Z' };
    expect(mergeRows(def, [older], [newer])).toEqual([newer]);
    expect(mergeRows(def, [newer], [older])).toEqual([]);
  });
});

describe('schema version 2 (daily activity)', () => {
  it('upgrades a version 1 database without losing rows and adds the activity table', async () => {
    const { default: Dexie } = await import('dexie');
    const { STORES_V1 } = await import('./stores');
    const name = 'upgrade-test-db';
    const old = new Dexie(name);
    old.version(1).stores(STORES_V1);
    await old.open();
    await old
      .table('xpLedger')
      .add({ date: '2026-11-30', ts: '2026-11-30T10:00:00.000Z', source: 'lesson', amount: 12 });
    old.close();
    const db = new NarDb(name);
    opened.push(db);
    await db.open();
    expect(await db.xpLedger.count()).toBe(1);
    await db.activity.put({
      date: '2026-12-01',
      minutes: 15,
      input: 3,
      output: 2,
      language: 8,
      fluency: 2,
    });
    expect((await createRepos(db).activity.get('2026-12-01'))?.minutes).toBe(15);
  });

  it('still reads a version 1 backup and fills the new table with nothing', async () => {
    const source = freshDb();
    await seedDatabase(source);
    const backup = await exportBackup(source, NOW);
    const legacy = { ...backup, schemaVersion: 1, tables: { ...backup.tables } };
    delete legacy.tables['activity'];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.migratedFrom).toBe(1);
    const target = freshDb();
    await importBackup(target, parsed.backup, 'replace');
    expect(await target.activity.count()).toBe(0);
    expect(await target.cards.count()).toBeGreaterThan(0);
  });

  it('keeps the larger number for the same day when two backups are merged', () => {
    const def = tableDef('activity');
    const merged = def.combine?.(
      { date: '2026-12-01', minutes: 20, input: 5, output: 3, language: 10, fluency: 2 },
      { date: '2026-12-01', minutes: 30, input: 4, output: 6, language: 15, fluency: 5 },
    );
    expect(merged).toEqual({
      date: '2026-12-01',
      minutes: 30,
      input: 5,
      output: 6,
      language: 15,
      fluency: 5,
    });
  });
});
