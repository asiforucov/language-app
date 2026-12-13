import { createContext, useContext, type ReactNode } from 'react';

type FlagHandler = (key: string) => Promise<void>;

const ClipFlagContext = createContext<FlagHandler | null>(null);

export function ClipFlagProvider({ flag, children }: { flag: FlagHandler; children: ReactNode }) {
  return <ClipFlagContext.Provider value={flag}>{children}</ClipFlagContext.Provider>;
}

export function useClipFlag(): FlagHandler | null {
  return useContext(ClipFlagContext);
}
