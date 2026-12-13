import type { Backup } from './schemas';
import {
  importBackup,
  parseBackup,
  previewBackup,
  takeSnapshot,
  type BackupErrorCode,
  type BackupProblem,
  type ImportMode,
  type TablePreview,
} from './backup';
import type { NarDb } from './db';

export type Inspected =
  | {
      ok: true;
      backup: Backup;
      exportedAt: string;
      migratedFrom: number | null;
      skipped: BackupProblem[];
      preview: TablePreview[];
    }
  | { ok: false; code: BackupErrorCode; problems: BackupProblem[] };

export async function inspectBackup(
  db: NarDb,
  text: string,
  skipInvalid = false,
): Promise<Inspected> {
  const parsed = parseBackup(text, { skipInvalid });
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    backup: parsed.backup,
    exportedAt: parsed.backup.exportedAt,
    migratedFrom: parsed.migratedFrom ?? null,
    skipped: parsed.skipped,
    preview: await previewBackup(db, parsed.backup),
  };
}

export async function applyImport(
  db: NarDb,
  backup: Backup,
  mode: ImportMode,
  now: Date,
): Promise<number> {
  const snapshotId = await takeSnapshot(db, now);
  await importBackup(db, backup, mode);
  return snapshotId;
}
