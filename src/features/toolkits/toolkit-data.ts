import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { CustomItem, Exercise, Toolkit, ToolkitPhrase, ToolkitSection } from '@/data/schemas';
import { makeReviewExercise } from '@/engine/review-format';
import { createRng } from '@/engine/rng';
import { createItemCards } from '@/engine/srs';
import { loadReviewData, type ReviewData } from '../review/review-data';
import { findDuplicate, mineSentence } from '../words/words-data';

export type ToolkitLoader = Pick<ContentLoader, 'toolkits'>;

export const PRACTICE_SIZE = 10;

export function slugOf(toolkit: Pick<Toolkit, 'id'>): string {
  return toolkit.id.replace(/^tk-/, '');
}

export function findSection(
  toolkits: readonly Toolkit[],
  sectionId: string,
): { toolkit: Toolkit; section: ToolkitSection } | null {
  for (const toolkit of toolkits) {
    const section = toolkit.sections.find((candidate) => candidate.id === sectionId);
    if (section) return { toolkit, section };
  }
  return null;
}

function asCustom(phrase: ToolkitPhrase, now: Date): CustomItem {
  return { id: phrase.id, front: phrase.en, back: phrase.az, createdAt: now.toISOString() };
}

const FORMATS = [
  { cardKind: 'build', stability: 0 },
  { cardKind: 'cloze', stability: 0 },
  { cardKind: 'build', stability: 12 },
] as const;

export interface ToolkitPractice {
  toolkit: Toolkit;
  section: ToolkitSection;
  exercises: Exercise[];
  data: ReviewData;
  phraseIds: string[];
}

export async function loadToolkitPractice(
  db: NarDb,
  loader: ToolkitLoader,
  sectionId: string,
  seed: string,
  now: Date = new Date(),
): Promise<ToolkitPractice | null> {
  const found = findSection(await loader.toolkits(), sectionId);
  if (!found) return null;
  const { toolkit, section } = found;
  const rng = createRng(seed);
  const chosen = rng.sample(section.phrases, PRACTICE_SIZE);
  const customs = [
    ...(await db.customItems.toArray()),
    ...chosen.map((phrase) => asCustom(phrase, now)),
  ];
  const data = await loadReviewData(customs);
  const exercises: Exercise[] = [];
  for (const phrase of chosen) {
    const base = createItemCards(phrase.id, 'sentence', phrase.level, now)[0];
    if (!base) continue;
    const format = rng.pick(FORMATS);
    const card = {
      ...base,
      cardKind: format.cardKind,
      fsrs: { ...base.fsrs, state: 0, stability: format.stability },
    };
    const exercise = makeReviewExercise(card, data.sources, rng.fork(phrase.id));
    if (exercise) exercises.push(exercise);
  }
  return { toolkit, section, exercises, data, phraseIds: chosen.map((phrase) => phrase.id) };
}

export async function cardedPhrases(
  db: NarDb,
  phrases: readonly ToolkitPhrase[],
): Promise<Set<string>> {
  const customs = await db.customItems.toArray();
  return new Set(
    phrases
      .filter((phrase) => findDuplicate(customs, 'sentence', phrase.en))
      .map((phrase) => phrase.id),
  );
}

export async function addPhrasesToCards(
  db: NarDb,
  phrases: readonly ToolkitPhrase[],
  now: Date,
): Promise<number> {
  let added = 0;
  for (const phrase of phrases) {
    const outcome = await mineSentence(db, { en: phrase.en, az: phrase.az }, phrase.level, now);
    if (outcome === 'added') added += 1;
  }
  return added;
}
