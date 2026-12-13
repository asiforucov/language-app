import { daysSince } from './backup';

export interface BackupReminder {
  due: boolean;
  days: number | null;
}

export function backupReminder(
  now: Date,
  lastBackupAt: string | null,
  startedAt: string | undefined,
  everyDays: number,
): BackupReminder {
  const days = daysSince(lastBackupAt ?? startedAt ?? undefined, now);
  return { due: days !== null && days >= everyDays, days: lastBackupAt ? days : null };
}
