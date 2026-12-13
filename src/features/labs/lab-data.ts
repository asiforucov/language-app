import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Dialogue, Exercise, MinimalPairSet } from '@/data/schemas';
import { CEFR_LEVELS, cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { loadReachedUnits, type ReachedUnit } from '../course/reached';
import { loadSentences } from '../lexicon/lexicon-data';
import { minedPairs } from '../reader/mine-sentences';

export type LabLoader = Pick<
  ContentLoader,
  'unitSummaries' | 'unit' | 'dialogues' | 'stories' | 'words' | 'chunks' | 'minimalPairs'
>;

export interface LabText {
  id: string;
  group: string;
  unitId: string;
  level: CefrLevel;
  en: string;
  az: string;
}

export interface LabWord {
  lemma: string;
  az: string;
  level: CefrLevel;
}

export interface LabChunk {
  id: string;
  text: string;
  az: string;
  level: CefrLevel;
}

export interface LabTexts {
  level: CefrLevel;
  sentences: LabText[];
  words: LabWord[];
  chunks: LabChunk[];
  dialogues: Dialogue[];
  pool: Exercise[];
  pairSets: MinimalPairSet[];
}

const WORDS_DONE = 2;
const TEXTS_DONE = 4;
const MIN_WORDS = 3;
const MAX_WORDS = 18;
const OPEN_UNITS = 4;
const OPEN_SENTENCES = 60;
const OPEN_EXTRA = 400;

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export interface LabOptions {
  open?: boolean;
}

async function openUnits(loader: LabLoader, reached: ReachedUnit[]): Promise<ReachedUnit[]> {
  if (reached.length >= OPEN_UNITS) return reached;
  const have = new Set(reached.map((unit) => unit.bundle.id));
  const summaries = await loader.unitSummaries();
  const extra = await Promise.all(
    summaries
      .filter((summary) => !have.has(summary.id))
      .slice(0, OPEN_UNITS - reached.length)
      .map((summary) => loader.unit(summary.id)),
  );
  return [
    ...reached,
    ...extra.flatMap((bundle) =>
      bundle ? [{ bundle, finished: true, doneLessons: [], exercises: bundle.exercises }] : [],
    ),
  ];
}

export async function loadLabTexts(
  db: NarDb,
  loader: LabLoader,
  options: LabOptions = {},
): Promise<LabTexts> {
  const base = await loadReachedUnits(db, loader);
  const reached = options.open ? await openUnits(loader, base) : base;
  const levels = CEFR_LEVELS.filter((level) => reached.some((unit) => unit.bundle.level === level));
  const [dialogues, stories, words, chunks, pairSets] = await Promise.all([
    Promise.all(levels.map((level) => loader.dialogues(level))),
    Promise.all(levels.map((level) => loader.stories(level))),
    Promise.all(levels.map((level) => loader.words(level))),
    Promise.all(levels.map((level) => loader.chunks(level))),
    loader.minimalPairs(),
  ]);
  const dialogueById = new Map(dialogues.flat().map((dialogue) => [dialogue.id, dialogue]));
  const storyById = new Map(stories.flat().map((story) => [story.id, story]));
  const wordUnits = new Set(
    reached
      .filter((unit) => unit.finished || unit.doneLessons.length >= WORDS_DONE)
      .map((unit) => unit.bundle.id),
  );
  const textUnits = reached.filter(
    (unit) => unit.finished || unit.doneLessons.length >= TEXTS_DONE,
  );

  const sentences: LabText[] = [];
  const spoken: Dialogue[] = [];
  for (const { bundle } of textUnits) {
    for (const id of bundle.dialogueIds) {
      const dialogue = dialogueById.get(id);
      if (!dialogue) continue;
      spoken.push(dialogue);
      for (const line of dialogue.lines) {
        const count = wordCount(line.en);
        if (count < MIN_WORDS || count > MAX_WORDS) continue;
        sentences.push({
          id: line.id,
          group: dialogue.id,
          unitId: bundle.id,
          level: bundle.level,
          en: line.en,
          az: line.az,
        });
      }
    }
    const story = bundle.storyId ? storyById.get(bundle.storyId) : undefined;
    for (const page of story?.pages ?? []) {
      for (const paragraph of page.paragraphs) {
        minedPairs(paragraph.en, paragraph.az).forEach((pair, index) => {
          const count = wordCount(pair.en);
          if (count < MIN_WORDS || count > MAX_WORDS) return;
          sentences.push({
            id: `${paragraph.id}-${index + 1}`,
            group: `${bundle.storyId ?? bundle.id}-${paragraph.id}`,
            unitId: bundle.id,
            level: bundle.level,
            en: pair.en,
            az: pair.az,
          });
        });
      }
    }
  }

  const bank = options.open && sentences.length < OPEN_SENTENCES ? await loadSentences().catch(() => []) : [];
  for (const row of bank.filter((entry) => entry.c === 'A1' || entry.c === 'A2').slice(0, OPEN_EXTRA)) {
    const count = wordCount(row.en);
    if (count < MIN_WORDS || count > MAX_WORDS) continue;
    sentences.push({
      id: `tat-${row.id}`,
      group: `tat-${row.id}`,
      unitId: 'tatoeba',
      level: row.c === 'A1' ? 'A1' : 'A2',
      en: row.en,
      az: row.az,
    });
  }

  return {
    level: levels.at(-1) ?? 'A0',
    sentences,
    dialogues: spoken,
    chunks: chunks
      .flat()
      .filter((chunk) => chunk.introducedIn !== undefined && wordUnits.has(chunk.introducedIn))
      .map((chunk) => ({
        id: chunk.id,
        text: chunk.text.replace(/\s*(\.\.\.|…)\s*/g, ' ').trim(),
        az: chunk.meaningAz,
        level: chunk.cefr,
      })),
    words: words
      .flat()
      .filter((word) => word.introducedIn !== undefined && wordUnits.has(word.introducedIn))
      .map((word) => ({
        lemma: word.lemma,
        az: word.senses[0]?.meaningAz.join(', ') ?? '',
        level: word.cefr,
      })),
    pool: reached.flatMap((unit) => unit.exercises),
    pairSets: pairSets.filter((set) => cefrIndex(set.cefr) <= cefrIndex(levels.at(-1) ?? 'A0')),
  };
}
