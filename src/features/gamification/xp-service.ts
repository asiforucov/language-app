import type { NarDb } from '@/data/db';
import { localDateKey } from '@/engine/dates';
import { awardXp, type XpEvent } from '@/engine/xp';
import { localTimeZone } from '@/lib/time-zone';

export async function recordXp(
  db: NarDb,
  event: XpEvent,
  source: string,
  now: Date,
  once?: 'day' | 'ever',
): Promise<number> {
  const date = localDateKey(now, localTimeZone());
  if (once) {
    const rows = await db.xpLedger.where('source').equals(source).toArray();
    if (once === 'ever' ? rows.length > 0 : rows.some((row) => row.date === date)) return 0;
  }
  const amount = Math.round(awardXp(event).amount);
  if (amount > 0) await db.xpLedger.add({ date, ts: now.toISOString(), source, amount });
  return amount;
}
