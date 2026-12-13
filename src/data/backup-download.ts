import { downloadText } from '@/lib/download';
import { backupFileName, exportBackup, serializeBackup } from './backup';
import type { NarDb } from './db';
import { saveSetting } from './settings';

export async function downloadBackup(db: NarDb, now: Date = new Date()): Promise<string> {
  const name = backupFileName(now);
  downloadText(name, serializeBackup(await exportBackup(db, now)), 'application/json');
  await saveSetting(db, 'lastBackupAt', now.toISOString(), now);
  return name;
}
