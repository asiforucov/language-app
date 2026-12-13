import { backupSchema, type Backup } from './schemas';
import { CURRENT_SCHEMA_VERSION, type NarDb } from './db';
import { TABLES, type Row, type TableDef } from './tables';

export type BackupErrorCode = 'not-json' | 'not-backup' | 'too-new' | 'invalid-rows';

export interface BackupProblem {
  table: string;
  index: number;
  message: string;
}

export type ParseResult =
  | {
      ok: true;
      backup: Backup;
      migratedFrom?: number;
      skipped: BackupProblem[];
      unknownTables: string[];
    }
  | { ok: false; code: BackupErrorCode; problems: BackupProblem[] };

export type Migration = (backup: Backup) => Backup;
export type Migrations = Record<number, Migration>;

export const MIGRATIONS: Migrations = {
  1: (backup) => backup,
  2: (backup) => backup,
};

const BACKED_UP = TABLES.filter((table) => table.backup);

export async function exportBackup(db: NarDb, now: Date): Promise<Backup> {
  const tables: Record<string, unknown[]> = {};
  for (const table of BACKED_UP) {
    tables[table.name] = await db.table(table.name).toArray();
  }
  return {
    app: 'narenglish',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    tables,
  };
}

export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup);
}

export function backupFileName(now: Date): string {
  return `narenglish-backup-${now.toISOString().slice(0, 10)}.json`;
}

export function migrateBackup(
  backup: Backup,
  migrations: Migrations = MIGRATIONS,
  target: number = CURRENT_SCHEMA_VERSION,
): Backup {
  let current = backup;
  while (current.schemaVersion < target) {
    const step = migrations[current.schemaVersion];
    if (!step) throw new Error(`No migration from schema version ${current.schemaVersion}`);
    const next = step(current);
    current = { ...next, schemaVersion: current.schemaVersion + 1 };
  }
  return current;
}

function validateRows(
  backup: Backup,
  skipInvalid: boolean,
): { backup: Backup; problems: BackupProblem[]; unknownTables: string[] } {
  const problems: BackupProblem[] = [];
  const tables: Record<string, unknown[]> = {};
  const known = new Set(BACKED_UP.map((table) => table.name));
  const unknownTables = Object.keys(backup.tables).filter((name) => !known.has(name));
  for (const table of BACKED_UP) {
    const rows = backup.tables[table.name] ?? [];
    const valid: unknown[] = [];
    rows.forEach((row, index) => {
      const parsed = table.schema.safeParse(row);
      if (parsed.success) valid.push(parsed.data);
      else {
        problems.push({
          table: table.name,
          index,
          message: parsed.error.issues[0]?.message ?? 'Invalid row',
        });
      }
    });
    tables[table.name] = skipInvalid ? valid : rows;
  }
  return { backup: { ...backup, tables }, problems, unknownTables };
}

export function parseBackup(
  text: string,
  options: { skipInvalid?: boolean; migrations?: Migrations; target?: number } = {},
): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, code: 'not-json', problems: [] };
  }
  const shape = backupSchema.safeParse(raw);
  if (!shape.success) return { ok: false, code: 'not-backup', problems: [] };
  const target = options.target ?? CURRENT_SCHEMA_VERSION;
  if (shape.data.schemaVersion > target) return { ok: false, code: 'too-new', problems: [] };
  const originalVersion = shape.data.schemaVersion;
  const migrated = migrateBackup(shape.data, options.migrations, target);
  const checked = validateRows(migrated, options.skipInvalid === true);
  if (checked.problems.length > 0 && options.skipInvalid !== true) {
    return { ok: false, code: 'invalid-rows', problems: checked.problems };
  }
  return {
    ok: true,
    backup: checked.backup,
    ...(originalVersion !== target ? { migratedFrom: originalVersion } : {}),
    skipped: options.skipInvalid === true ? checked.problems : [],
    unknownTables: checked.unknownTables,
  };
}

export interface TablePreview {
  table: string;
  incoming: number;
  existing: number;
}

export async function previewBackup(db: NarDb, backup: Backup): Promise<TablePreview[]> {
  const preview: TablePreview[] = [];
  for (const table of BACKED_UP) {
    preview.push({
      table: table.name,
      incoming: backup.tables[table.name]?.length ?? 0,
      existing: await db.table(table.name).count(),
    });
  }
  return preview.filter((entry) => entry.incoming > 0 || entry.existing > 0);
}

export function mergeRows(table: TableDef, local: Row[], incoming: Row[]): Row[] {
  const byKey = new Map(local.map((row) => [table.key(row), row]));
  const writes: Row[] = [];
  for (const row of incoming) {
    const key = table.key(row);
    const existing = byKey.get(key);
    if (table.strategy === 'append' || table.strategy === 'union') {
      if (existing === undefined) {
        const { id: _id, ...withoutId } = row;
        writes.push(table.strategy === 'append' ? withoutId : row);
        byKey.set(key, row);
      }
      continue;
    }
    if (existing === undefined) {
      writes.push(row);
      byKey.set(key, row);
    } else if (table.strategy === 'newer' && table.updated) {
      if (table.updated(row) > table.updated(existing)) writes.push(row);
    } else if (table.strategy === 'custom' && table.combine) {
      const combined = table.combine(existing, row);
      writes.push(combined);
      byKey.set(key, combined);
    }
  }
  return writes;
}

export type ImportMode = 'replace' | 'merge';

export async function importBackup(db: NarDb, backup: Backup, mode: ImportMode): Promise<void> {
  const names = BACKED_UP.map((table) => table.name);
  await db.transaction('rw', names, async () => {
    for (const table of BACKED_UP) {
      const target = db.table(table.name);
      const incoming = (backup.tables[table.name] ?? []) as Row[];
      if (mode === 'replace') {
        await target.clear();
        if (incoming.length > 0) await target.bulkPut(incoming);
      } else {
        const local = (await target.toArray()) as Row[];
        const writes = mergeRows(table, local, incoming);
        if (writes.length > 0) await target.bulkPut(writes);
      }
    }
  });
}

export function hashText(text: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

export async function tablesHash(db: NarDb): Promise<string> {
  const parts: string[] = [];
  for (const table of BACKED_UP) {
    const rows = (await db.table(table.name).toArray()) as Row[];
    const normalised = rows
      .map((row) => {
        const { id: _id, ...rest } = row;
        return JSON.stringify(rest, Object.keys(rest).sort());
      })
      .sort();
    parts.push(`${table.name}:${normalised.join(',')}`);
  }
  return hashText(parts.join('\n'));
}

const SNAPSHOT_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
export const SNAPSHOTS_KEPT = 4;

export async function takeSnapshot(db: NarDb, now: Date): Promise<number> {
  const backup = await exportBackup(db, now);
  const id = await db.snapshots.add({
    ts: now.toISOString(),
    schemaVersion: backup.schemaVersion,
    data: serializeBackup(backup),
  });
  const all = await db.snapshots.orderBy('ts').toArray();
  const stale = all.slice(0, Math.max(0, all.length - SNAPSHOTS_KEPT));
  await db.snapshots.bulkDelete(stale.flatMap((snapshot) => (snapshot.id ? [snapshot.id] : [])));
  return id;
}

export async function takeSnapshotIfDue(db: NarDb, now: Date): Promise<number | null> {
  const latest = await db.snapshots.orderBy('ts').last();
  if (latest && now.getTime() - new Date(latest.ts).getTime() < SNAPSHOT_INTERVAL_MS) return null;
  return takeSnapshot(db, now);
}

export async function restoreSnapshot(db: NarDb, id: number): Promise<boolean> {
  const snapshot = await db.snapshots.get(id);
  if (!snapshot) return false;
  const parsed = parseBackup(snapshot.data);
  if (!parsed.ok) return false;
  await importBackup(db, parsed.backup, 'replace');
  return true;
}

export function daysSince(iso: string | undefined, now: Date): number | null {
  if (!iso) return null;
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
}
