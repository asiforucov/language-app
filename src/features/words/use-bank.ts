import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useReload } from '@/data/use-reload';
import { loadBank } from './words-data';

export function useBank() {
  const { db } = useDatabase();
  return useReload(() => loadBank(db, content), [db]);
}
