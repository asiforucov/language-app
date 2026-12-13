import type { ContentLoader } from '@/data/content-loader';
import type { UnitSummary } from '@/data/content-types';
import type { NarDb } from '@/data/db';
import type { Card, Chunk, GrammarPoint, UnitProgress, Word } from '@/data/schemas';
import type { DateKey } from '@/engine/dates';
import {
  buildInputQueue,
  buildOutputQueue,
  chooseGame,
  checkpointRoom,
  dialogueMinutes,
  dueCheckpointLevel,
  emptyEvidence,
  finishedLevels,
  LISTENING_DRILLS,
  storyMinutes,
  pickByDate,
  type ContentItem,
  type Evidence,
  type Planned,
  type QueueContent,
} from '@/engine/mission-queues';
import type { DayType, InputItem, OutputTask, WarmupPhrase } from '@/engine/session-builder';
import { CEFR_LEVELS, cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { loadReachedUnits, type ReachedUnit } from '../course/reached';
import { GAMES } from '../games/game-core';
import { buildGameItems, isPlayable, type KnownInput } from '../games/game-items';
import { loadLabTexts, type LabTexts } from '../labs/lab-data';
import { templateTasks } from '../labs/write-data';
import { loadStamps } from '../passport/stamps';
import { buildReviewData } from '../review/review-data';
import { storyOpen } from './course-position';

export type PlanLoader = Pick<
  ContentLoader,
  | 'unitSummaries'
  | 'unit'
  | 'stories'
  | 'dialogues'
  | 'readings'
  | 'words'
  | 'chunks'
  | 'grammar'
  | 'minimalPairs'
  | 'checkpoint'
>;

export interface PlanContext {
  date: DateKey;
  level: CefrLevel;
  dayType: DayType;
  firstDay: boolean;
  finishedRecently: boolean;
  lessonsLeft: boolean;
  cards: readonly Card[];
  units: readonly UnitSummary[];
  progress: ReadonlyMap<string, UnitProgress>;
  today: Evidence;
  yesterday: Planned;
}

export interface PlanInputs {
  inputQueue: InputItem[];
  outputQueue: OutputTask[];
  gameId: string | null;
  checkpointLevel: CefrLevel | null;
  warmupPhrase: WarmupPhrase | null;
}

const NOTHING: PlanInputs = {
  inputQueue: [],
  outputQueue: [],
  gameId: null,
  checkpointLevel: null,
  warmupPhrase: null,
};

const PROBE_ITEMS = 12;

interface Library {
  words: Word[];
  chunks: Chunk[];
  grammar: GrammarPoint[];
}

function upTo(level: CefrLevel): CefrLevel[] {
  return CEFR_LEVELS.filter((candidate) => cefrIndex(candidate) <= cefrIndex(level));
}

async function loadLibrary(loader: PlanLoader, level: CefrLevel): Promise<Library> {
  const levels = upTo(level);
  const [words, chunks, grammar] = await Promise.all([
    Promise.all(levels.map((entry) => loader.words(entry))),
    Promise.all(levels.map((entry) => loader.chunks(entry))),
    Promise.all(levels.map((entry) => loader.grammar(entry))),
  ]);
  return { words: words.flat(), chunks: chunks.flat(), grammar: grammar.flat() };
}

async function storyItems(
  reached: readonly ReachedUnit[],
  loader: PlanLoader,
): Promise<ContentItem[]> {
  const open = reached.filter((unit) => storyOpen(unit.bundle, unit.finished, unit.doneLessons));
  const levels = [...new Set(open.map((unit) => unit.bundle.level))];
  const books = (await Promise.all(levels.map((level) => loader.stories(level)))).flat();
  const byId = new Map(books.map((story) => [story.id, story]));
  return open.flatMap((unit) => {
    const story = byId.get(unit.bundle.storyId ?? '');
    return story
      ? [{ id: story.id, title: story.titleAz, minutes: storyMinutes(story.pages.length) }]
      : [];
  });
}

async function readingItems(loader: PlanLoader, level: CefrLevel): Promise<ContentItem[]> {
  const books = await Promise.all(upTo(level).map((entry) => loader.readings(entry)));
  return books.flat().map((reading) => ({
    id: reading.id,
    title: reading.titleAz,
    minutes: Math.max(1, Math.round(reading.minutes)),
  }));
}

function writingItems(reached: readonly ReachedUnit[], level: CefrLevel): ContentItem[] {
  const unitTasks = reached.flatMap(({ bundle, exercises }) =>
    exercises.flatMap((exercise) =>
      exercise.type === 'free-write' && (bundle.writingTaskIds?.includes(exercise.id) ?? true)
        ? [{ id: exercise.id, title: bundle.titleAz }]
        : [],
    ),
  );
  const templates =
    cefrIndex(level) >= cefrIndex('A1')
      ? templateTasks().map((task) => ({ id: task.id, title: task.titleAz }))
      : [];
  return [...unitTasks, ...templates];
}

function drillsFor(texts: LabTexts, level: CefrLevel): string[] {
  return LISTENING_DRILLS.filter((id) => {
    if (id === 'ls-dictation') return texts.sentences.length > 0;
    if (id === 'ls-numbers') return cefrIndex(level) >= cefrIndex('A1');
    return texts.pairSets.some((set) => set.pairs.length > 0);
  });
}

function wordsIn(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

async function lifetimeEvidence(
  db: NarDb,
  date: DateKey,
  writingIds: readonly string[],
): Promise<Evidence> {
  const [stories, readings, labs, written] = await Promise.all([
    db.xpLedger.where('source').startsWith('story:').toArray(),
    db.xpLedger.where('source').startsWith('reading:').toArray(),
    db.attempts.where('exerciseId').startsWithAnyOf(['lab-episode-', 'lab-roleplay-']).toArray(),
    db.attempts
      .where('exerciseId')
      .anyOf([...writingIds])
      .toArray(),
  ]);
  return {
    ...emptyEvidence(date),
    xpSources: new Set([...stories, ...readings].map((row) => row.source)),
    exerciseIds: [...labs, ...written].map((attempt) => attempt.exerciseId),
  };
}

async function playableGames(
  db: NarDb,
  library: Library,
  texts: LabTexts,
  cards: readonly Card[],
): Promise<string[]> {
  const customs = await db.customItems.toArray();
  const review = buildReviewData(library.words, library.chunks, library.grammar, customs);
  const known: KnownInput = {
    cards,
    sources: review.sources,
    words: review.lookup.words,
    chunks: review.lookup.chunks,
    texts,
  };
  return GAMES.filter((game) =>
    isPlayable(game, buildGameItems(game, known, PROBE_ITEMS, 'probe')),
  ).map((game) => game.id);
}

function warmupPhraseOf(
  texts: LabTexts,
  chunks: readonly Chunk[],
  date: DateKey,
): WarmupPhrase | null {
  const known = new Set(texts.chunks.map((chunk) => chunk.id));
  const pool = chunks.flatMap((chunk) =>
    known.has(chunk.id) && !/\.\.\.|…/.test(chunk.text) && wordsIn(chunk.text) >= 2
      ? [{ id: chunk.id, en: chunk.text, az: chunk.meaningAz }]
      : [],
  );
  return pickByDate(pool, date, 'phrase');
}

async function dueLevel(
  loader: PlanLoader,
  context: PlanContext,
  stamped: ReadonlySet<CefrLevel>,
): Promise<CefrLevel | null> {
  const units = context.units.flatMap((unit) => {
    const level = CEFR_LEVELS.find((candidate) => candidate === unit.level);
    return level ? [{ level, done: context.progress.get(unit.id)?.completedAt !== undefined }] : [];
  });
  const banks = new Set<CefrLevel>();
  for (const level of finishedLevels(units, context.level)) {
    if (!stamped.has(level) && (await loader.checkpoint(level))) banks.add(level);
  }
  return dueCheckpointLevel({ units, current: context.level, stamped, banks });
}

export async function loadPlanInputs(
  db: NarDb,
  loader: PlanLoader,
  context: PlanContext,
): Promise<PlanInputs> {
  if (context.firstDay) return NOTHING;
  const [reached, texts, stamps] = await Promise.all([
    loadReachedUnits(db, loader),
    loadLabTexts(db, loader),
    loadStamps(db),
  ]);
  const level = reached.reduce<CefrLevel>(
    (best, unit) => (cefrIndex(unit.bundle.level) > cefrIndex(best) ? unit.bundle.level : best),
    context.level,
  );
  const stamped = new Set(CEFR_LEVELS.filter((entry) => stamps[entry] !== undefined));
  const [stories, readings, library, dueCheckpoint] = await Promise.all([
    storyItems(reached, loader),
    readingItems(loader, level),
    loadLibrary(loader, level),
    dueLevel(loader, context, stamped),
  ]);
  const checkpointLevel = checkpointRoom(context) ? dueCheckpoint : null;
  const writing = writingItems(reached, level);
  const spoken = texts.dialogues.map((dialogue) => ({
    id: dialogue.id,
    title: dialogue.scenarioAz,
    minutes: dialogueMinutes(dialogue.lines.length),
  }));
  const content: QueueContent = {
    stories,
    readings,
    dialogues: spoken,
    roleplays: texts.dialogues
      .filter((dialogue) => dialogue.roleplay !== undefined)
      .map((dialogue) => ({ id: dialogue.id, title: dialogue.scenarioAz })),
    writing,
    drills: drillsFor(texts, level),
    sayIt: texts.chunks.some((chunk) => wordsIn(chunk.text) >= 2),
    timedTalk: texts.pool.some((exercise) => exercise.type === 'timed-talk'),
  };
  const memory = {
    ever: await lifetimeEvidence(
      db,
      context.date,
      writing.map((task) => task.id),
    ),
    today: context.today,
    yesterday: context.yesterday,
  };
  const playable = await playableGames(db, library, texts, context.cards);
  return {
    inputQueue: buildInputQueue(content, memory, context.date, context.dayType),
    outputQueue: buildOutputQueue(content, memory, context.date),
    gameId: chooseGame(playable, context.yesterday.ids, context.date),
    checkpointLevel,
    warmupPhrase: warmupPhraseOf(texts, library.chunks, context.date),
  };
}
