import { createContext, useContext, type ReactNode } from 'react';
import type { OpenedDatabase } from './db';

const DbContext = createContext<OpenedDatabase | null>(null);

export function DbProvider({ value, children }: { value: OpenedDatabase; children: ReactNode }) {
  return <DbContext.Provider value={value}>{children}</DbContext.Provider>;
}

export function useDatabase(): OpenedDatabase {
  const value = useContext(DbContext);
  if (!value) throw new Error('useDatabase must be used inside DbProvider');
  return value;
}
