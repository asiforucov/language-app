import { createContext, useContext } from 'react';
import type { Chunk, Dialogue, GrammarPoint, Sense, Story, UnitNote, Word } from '@/data/schemas';

export interface ContentLookup {
  words: ReadonlyMap<string, Word>;
  chunks: ReadonlyMap<string, Chunk>;
  grammar: ReadonlyMap<string, GrammarPoint>;
  story: Story | null;
  stories?: readonly Story[];
  dialogues: readonly Dialogue[];
  notes: readonly UnitNote[];
  sense(id: string): { word: Word; sense: Sense } | undefined;
}

export interface LessonEnv {
  ctx: ContentLookup;
  lesson: { id: string; titleAz: string };
}

export const LessonEnvContext = createContext<LessonEnv | null>(null);

export function useLessonEnv(): LessonEnv {
  const value = useContext(LessonEnvContext);
  if (!value) throw new Error('useLessonEnv must be used inside a lesson');
  return value;
}

export function useOptionalLessonEnv(): LessonEnv | null {
  return useContext(LessonEnvContext);
}
