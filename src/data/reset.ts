import type { NarDb } from './db';
import { TABLES } from './tables';

export async function resetAllData(db: NarDb): Promise<void> {
  await db.transaction(
    'rw',
    TABLES.map((table) => table.name),
    async () => {
      for (const table of TABLES) await db.table(table.name).clear();
    },
  );
}
