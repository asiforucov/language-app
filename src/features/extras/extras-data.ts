import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { loadPreferredThemes } from '@/data/learner-themes';
import type { Chunk, Fact, PhrasalVerb, Word } from '@/data/schemas';
import { localDateKey } from '@/engine/dates';
import { preferFitting } from '@/engine/interests';
import { hashSeed } from '@/engine/rng';
import { cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { currentUnit } from '../today/course-position';
import { addItemCards, findDuplicate } from '../words/words-data';

export type ExtrasLoader = Pick<
  ContentLoader,
  'unitSummaries' | 'words' | 'chunks' | 'phrasalVerbs' | 'facts'
>;

export interface WordExtra {
  itemId: string;
  word: Word;
  meaningAz: string;
  carded: boolean;
}

export interface PhraseExtra {
  chunk: Chunk;
  carded: boolean;
}

export interface PhrasalExtra {
  verb: PhrasalVerb;
  carded: boolean;
}

export interface Extras {
  level: CefrLevel;
  word: WordExtra | null;
  phrase: PhraseExtra | null;
  phrasal: PhrasalExtra | null;
  fact: Fact | null;
}

const FACT_THEMES: Readonly<Record<Fact['kind'], readonly string[]>> = {
  english: [],
  usuk: ['culture'],
  music: ['music'],
  tech: ['it'],
  culture: ['culture'],
};

export function pickDaily<T>(items: readonly T[], dateKey: string, salt: string): T | null {
  if (items.length === 0) return null;
  return items[hashSeed(`${dateKey}:${salt}`) % items.length] ?? null;
}

export async function learnerLevel(db: NarDb, loader: ExtrasLoader): Promise<CefrLevel> {
  const [profile, rows, summaries] = await Promise.all([
    db.profile.get('me'),
    db.unitProgress.toArray(),
    loader.unitSummaries(),
  ]);
  if (summaries.length === 0) return profile?.startLevel ?? 'A0';
  const progress = new Map(rows.map((row) => [row.unitId, row]));
  const current = currentUnit(summaries, progress, profile?.startUnitId);
  return (current?.level ?? summaries.at(-1)?.level ?? 'A0') as CefrLevel;
}

function upTo<T extends { level: CefrLevel }>(items: readonly T[], level: CefrLevel): T[] {
  const near = items.filter((item) => cefrIndex(item.level) <= cefrIndex(level) + 1);
  return near.length > 0 ? near : [...items];
}

async function isCarded(db: NarDb, itemId: string): Promise<boolean> {
  return (await db.cards.where('itemId').equals(itemId).count()) > 0;
}

export async function loadExtras(
  db: NarDb,
  loader: ExtrasLoader,
  now: Date = new Date(),
): Promise<Extras> {
  const today = localDateKey(now, localTimeZone());
  const level = await learnerLevel(db, loader);
  const [words, chunks, phrasalVerbs, facts, themes] = await Promise.all([
    loader.words(level),
    loader.chunks(level),
    loader.phrasalVerbs(),
    loader.facts(),
    loadPreferredThemes(db),
  ]);

  const word = pickDaily(
    preferFitting(
      words.filter((entry) => entry.senses.length > 0),
      (entry) => entry.themes,
      themes,
    ),
    today,
    'word',
  );
  const sense = word?.senses[0];
  const chunk = pickDaily(
    preferFitting(
      chunks.filter((entry) => !/\.\.\.|…/.test(entry.text)),
      (entry) => entry.themes,
      themes,
    ),
    today,
    'phrase',
  );
  const verb = pickDaily(
    preferFitting(upTo(phrasalVerbs, level), (entry) => [entry.topic], themes),
    today,
    'phrasal',
  );
  const fact = pickDaily(
    preferFitting(upTo(facts, level), (entry) => FACT_THEMES[entry.kind], themes),
    today,
    'fact',
  );

  const itemId = word && sense ? `${word.id}#${sense.n}` : null;
  return {
    level,
    word:
      word && sense && itemId
        ? {
            itemId,
            word,
            meaningAz: sense.meaningAz[0] ?? '',
            carded: await isCarded(db, itemId),
          }
        : null,
    phrase: chunk ? { chunk, carded: await isCarded(db, chunk.id) } : null,
    phrasal: verb
      ? {
          verb,
          carded:
            findDuplicate(await db.customItems.toArray(), 'sentence', verb.example.en) !==
            undefined,
        }
      : null,
    fact,
  };
}

export function addWordToCards(db: NarDb, extra: WordExtra, now: Date): Promise<number> {
  return addItemCards(db, extra.itemId, 'word', extra.word.cefr, now);
}

export function addPhraseToCards(db: NarDb, extra: PhraseExtra, now: Date): Promise<number> {
  return addItemCards(db, extra.chunk.id, 'chunk', extra.chunk.cefr, now);
}
