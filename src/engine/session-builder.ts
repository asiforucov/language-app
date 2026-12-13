import type { DateKey } from './dates';
import type { ErrorTag } from './error-tags';
import { createRng } from './rng';
import type { CefrLevel, Strand } from './taxonomy';

export const DAY_TYPES = ['normal', 'short', 'weekly', 'evening', 'catch-up'] as const;
export type DayType = (typeof DAY_TYPES)[number];

export const BLOCK_KINDS = [
  'warmup',
  'review',
  'lesson',
  'input',
  'output',
  'game',
  'fixit',
  'boss',
  'checkpoint',
  'reflection',
] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

export const BLOCK_STATUSES = ['todo', 'doing', 'done', 'skipped'] as const;
export type BlockStatus = (typeof BLOCK_STATUSES)[number];

export type StrandShare = Record<Strand, number>;
export type StrandMinutes = Record<Strand, number>;

export const STRAND_TARGETS: Record<CefrLevel, StrandShare> = {
  A0: { input: 0.25, output: 0.15, language: 0.45, fluency: 0.15 },
  A1: { input: 0.25, output: 0.15, language: 0.45, fluency: 0.15 },
  A2: { input: 0.25, output: 0.2, language: 0.35, fluency: 0.2 },
  B1: { input: 0.3, output: 0.25, language: 0.25, fluency: 0.2 },
  B2: { input: 0.3, output: 0.25, language: 0.2, fluency: 0.25 },
  C1: { input: 0.3, output: 0.3, language: 0.15, fluency: 0.25 },
};

export interface PaceStats {
  reviewCardSec: number;
  exerciseSec: number;
  introSec: number;
  storyPageSec: number;
  gameRoundSec: number;
}

export const DEFAULT_PACE: PaceStats = {
  reviewCardSec: 8,
  exerciseSec: 20,
  introSec: 25,
  storyPageSec: 60,
  gameRoundSec: 90,
};

export interface CardSummary {
  id: string;
  itemId: string;
  retrievability: number;
  overdueDays: number;
}

export interface LessonRef {
  id: string;
  unitId: string;
  kind: 'hook' | 'words' | 'grammar' | 'listen' | 'read' | 'use' | 'fluency' | 'boss';
  minutes: number;
  started: boolean;
}

export interface UnitState {
  unitId: string;
  nextLessons: LessonRef[];
  levelCheckpointDue: boolean;
  checkpointLevel?: CefrLevel;
}

export type InputKind = 'story' | 'dialogue' | 'reading' | 'listening';
export type OutputKind = 'roleplay' | 'timed-talk' | 'writing' | 'say-it';

export interface InputItem {
  id: string;
  kind: InputKind;
  minutes: number;
  done: boolean;
  title?: string;
}

export interface OutputTask {
  id: string;
  kind: OutputKind;
  minutes: number;
  done: boolean;
  title?: string;
}

export interface WarmupPhrase {
  id: string;
  en: string;
  az: string;
}

export interface Availability {
  game: boolean;
  fixit: boolean;
  checkpoint: boolean;
}

export interface MissionInput {
  date: DateKey;
  goalMinutes: number;
  level: CefrLevel;
  dayType: DayType;
  strandTargets?: StrandShare;
  strandHistory7d: StrandMinutes;
  dueCards: readonly CardSummary[];
  reviewBatch: number;
  newCardBudget: number;
  unit: UnitState | null;
  errorStats7d: Partial<Record<ErrorTag, number>>;
  inputQueue: readonly InputItem[];
  outputQueue: readonly OutputTask[];
  pace?: PaceStats;
  available?: Partial<Availability>;
  gameId?: string | null;
  warmupPhrase?: WarmupPhrase | null;
}

export type BlockPayload =
  | {
      kind: 'warmup';
      phraseId: string | null;
      phrase?: Omit<WarmupPhrase, 'id'>;
      cardIds: string[];
    }
  | { kind: 'review'; cardIds: string[]; rounds: number }
  | { kind: 'lesson'; lessonIds: string[]; newCards: number }
  | { kind: 'boss'; unitId: string; lessonId: string }
  | { kind: 'input'; item: InputItem }
  | { kind: 'output'; task: OutputTask }
  | { kind: 'game'; gameId: string }
  | { kind: 'fixit'; tag: ErrorTag; count: number }
  | { kind: 'checkpoint'; level: CefrLevel }
  | { kind: 'reflection' };

export interface MissionBlock {
  id: string;
  kind: BlockKind;
  strand: Strand;
  minutes: number;
  payload: BlockPayload;
  status: BlockStatus;
}

export const REASON_CODES = [
  'first-day',
  'review-due',
  'review-capped',
  'catch-up',
  'resume-lesson',
  'next-lesson',
  'boss-ready',
  'weekly',
  'evening',
  'short',
  'strand-boost',
  'fixit',
  'checkpoint',
  'no-review',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

export interface MissionReason {
  code: ReasonCode;
  params?: Record<string, number | string>;
}

export interface Mission {
  date: DateKey;
  dayType: DayType;
  blocks: MissionBlock[];
  estimatedMinutes: number;
  reasons: MissionReason[];
}

const STRAND_OF: Record<BlockKind, Strand> = {
  warmup: 'fluency',
  review: 'language',
  lesson: 'language',
  boss: 'language',
  input: 'input',
  output: 'output',
  game: 'fluency',
  fixit: 'language',
  checkpoint: 'language',
  reflection: 'language',
};

const ORDER: readonly BlockKind[] = [
  'warmup',
  'review',
  'checkpoint',
  'boss',
  'lesson',
  'input',
  'output',
  'game',
  'fixit',
  'reflection',
];

const BASE_WEIGHTS: Record<Exclude<DayType, 'short'>, Partial<Record<BlockKind, number>>> = {
  normal: {
    lesson: 0.28,
    boss: 0.3,
    input: 0.16,
    output: 0.11,
    game: 0.08,
    fixit: 0.07,
    checkpoint: 0.3,
  },
  evening: {
    lesson: 0.14,
    boss: 0.3,
    input: 0.27,
    output: 0.11,
    game: 0.06,
    fixit: 0.07,
    checkpoint: 0.3,
  },
  weekly: { boss: 0.3, input: 0.24, output: 0.15, game: 0.08, reflection: 0.03, checkpoint: 0.3 },
  'catch-up': {
    lesson: 0.22,
    boss: 0.3,
    input: 0.14,
    output: 0.09,
    game: 0.06,
    fixit: 0.06,
    checkpoint: 0.3,
  },
};

const REVIEW_LIMIT: Record<Exclude<DayType, 'short'>, number> = {
  normal: 0.3,
  evening: 0.35,
  weekly: 0.2,
  'catch-up': 0.45,
};

export const REVIEW_SHARE_CAP = 0.3;
export const CATCH_UP_SHARE_CAP = 0.45;
export const CATCH_UP_FACTOR = 1.5;
export const FIXIT_THRESHOLD = 5;
export const MIN_BLOCK_MINUTES = 2;
export const SHORT_DAY_MINUTES = 12;
export const STRAND_BOOST_CAP = 0.5;
export const WARMUP_SHARE = 0.05;
export const MAX_LESSONS = 4;
export const LESSON_FIT = 1.25;
export const DEFAULT_GAME_ID = 'speed';

function mainBlockOf(strand: Strand, present: ReadonlySet<BlockKind>): BlockKind | null {
  const candidates: Record<Strand, BlockKind[]> = {
    input: ['input'],
    output: ['output'],
    language: ['lesson', 'boss'],
    fluency: ['game'],
  };
  return candidates[strand].find((kind) => present.has(kind)) ?? null;
}

export function strandDeficits(
  target: StrandShare,
  history: StrandMinutes,
): Record<Strand, number> {
  const total = Object.values(history).reduce((sum, minutes) => sum + minutes, 0);
  const strands = Object.keys(target) as Strand[];
  return Object.fromEntries(
    strands.map((strand) => [
      strand,
      total === 0 ? 0 : Math.max(0, target[strand] - history[strand] / total),
    ]),
  ) as Record<Strand, number>;
}

function distribute(
  weights: ReadonlyMap<BlockKind, number>,
  total: number,
): Map<BlockKind, number> {
  const sum = [...weights.values()].reduce((a, b) => a + b, 0);
  const result = new Map<BlockKind, number>();
  if (sum === 0 || total <= 0) return result;
  const parts = [...weights.entries()].map(([kind, weight]) => {
    const raw = (weight / sum) * total;
    return { kind, whole: Math.floor(raw), rest: raw - Math.floor(raw) };
  });
  let left = total - parts.reduce((acc, part) => acc + part.whole, 0);
  for (const part of parts) result.set(part.kind, part.whole);
  for (const part of [...parts].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    result.set(part.kind, (result.get(part.kind) ?? 0) + 1);
    left -= 1;
  }
  return result;
}

function enforceMinimum(minutes: Map<BlockKind, number>): Map<BlockKind, number> {
  const result = new Map(minutes);
  for (const [kind, value] of minutes) {
    if (value >= MIN_BLOCK_MINUTES) continue;
    const donor = [...result.entries()].sort((a, b) => b[1] - a[1])[0];
    const need = MIN_BLOCK_MINUTES - value;
    if (!donor || donor[0] === kind || donor[1] - need < MIN_BLOCK_MINUTES) continue;
    result.set(donor[0], donor[1] - need);
    result.set(kind, MIN_BLOCK_MINUTES);
  }
  return result;
}

function pickRotating<T extends { id: string; done: boolean }>(
  items: readonly T[],
  seed: string,
): T | null {
  const open = items.filter((item) => !item.done);
  if (open.length === 0) return null;
  return createRng(seed).pick(open);
}

export function fitLessons(lessons: readonly LessonRef[], minutes: number): LessonRef[] {
  const picked: LessonRef[] = [];
  let total = 0;
  for (const lesson of lessons) {
    if (picked.length > 0 && total + lesson.minutes > minutes * LESSON_FIT) break;
    picked.push(lesson);
    total += lesson.minutes;
  }
  return picked;
}

function topError(
  stats: Partial<Record<ErrorTag, number>>,
): { tag: ErrorTag; count: number } | null {
  const entries = Object.entries(stats) as [ErrorTag, number][];
  const best = entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best && best[1] >= FIXIT_THRESHOLD ? { tag: best[0], count: best[1] } : null;
}

interface Plan {
  present: Set<BlockKind>;
  reviewCards: CardSummary[];
  warmupCards: CardSummary[];
  lessons: LessonRef[];
  bossLesson: LessonRef | null;
  input: InputItem | null;
  output: OutputTask | null;
  fixit: { tag: ErrorTag; count: number } | null;
}

function plan(input: MissionInput): Plan {
  const available: Availability = {
    game: false,
    fixit: false,
    checkpoint: false,
    ...input.available,
  };
  const dayType = input.dayType;
  const short = dayType === 'short';
  const sorted = [...input.dueCards].sort(
    (a, b) => a.retrievability - b.retrievability || a.id.localeCompare(b.id),
  );
  const cap = Math.max(
    0,
    Math.round(input.reviewBatch * (dayType === 'catch-up' ? CATCH_UP_FACTOR : 1)),
  );
  const easy = [...input.dueCards]
    .sort((a, b) => b.retrievability - a.retrievability || a.id.localeCompare(b.id))
    .slice(0, short ? 3 : 5);
  const easyIds = new Set(easy.map((card) => card.id));
  const reviewCards = sorted.filter((card) => !easyIds.has(card.id)).slice(0, short ? 12 : cap);

  const next = input.unit?.nextLessons ?? [];
  const first = next[0];
  const bossLesson = first?.kind === 'boss' ? first : null;
  const lessons = bossLesson ? [] : next.slice(0, short ? 1 : MAX_LESSONS);

  const openInput = input.inputQueue.filter((item) => !item.done);
  const listening = openInput.filter(
    (item) => item.kind === 'listening' || item.kind === 'dialogue',
  );
  const chosenInput = pickRotating(
    listening.length > 0 ? listening : openInput,
    `${input.date}:input`,
  );
  const chosenOutput = pickRotating(input.outputQueue, `${input.date}:output`);

  const present = new Set<BlockKind>(['warmup']);
  if (reviewCards.length > 0) present.add('review');
  if (lessons.length > 0 && dayType !== 'weekly') present.add('lesson');
  if (bossLesson) present.add('boss');
  if (!short && chosenInput) present.add('input');
  if (!short && chosenOutput) present.add('output');
  if (available.game && (!short || lessons.length === 0)) present.add('game');
  const fixit = available.fixit ? topError(input.errorStats7d) : null;
  if (fixit && !short) present.add('fixit');
  if (dayType === 'weekly') present.add('reflection');
  if (available.checkpoint && input.unit?.levelCheckpointDue && !short) present.add('checkpoint');

  return {
    present,
    reviewCards,
    warmupCards: easy,
    lessons,
    bossLesson,
    input: chosenInput,
    output: chosenOutput,
    fixit,
  };
}

function allocate(
  input: MissionInput,
  chosen: Plan,
  pace: PaceStats,
  total: number,
  reasons: MissionReason[],
): Map<BlockKind, number> {
  const minutes = new Map<BlockKind, number>();
  const dayType = input.dayType;
  const needed = (chosen.reviewCards.length * pace.reviewCardSec) / 60;

  if (dayType === 'short') {
    minutes.set('warmup', 2);
    let left = total - 2;
    if (chosen.present.has('review')) {
      const review = Math.min(left, Math.min(6, Math.max(MIN_BLOCK_MINUTES, Math.ceil(needed))));
      minutes.set('review', review);
      left -= review;
    }
    const filler: BlockKind | null = chosen.present.has('lesson')
      ? 'lesson'
      : chosen.present.has('game')
        ? 'game'
        : null;
    if (filler && left > 0) minutes.set(filler, left);
    else if (left > 0)
      minutes.set(
        chosen.present.has('review') ? 'review' : 'warmup',
        (minutes.get(chosen.present.has('review') ? 'review' : 'warmup') ?? 0) + left,
      );
    return minutes;
  }

  const warmup = Math.max(MIN_BLOCK_MINUTES, Math.round(total * WARMUP_SHARE));
  minutes.set('warmup', warmup);
  let remaining = total - warmup;
  if (chosen.present.has('review')) {
    const limit = total * REVIEW_LIMIT[dayType];
    const review = Math.min(
      remaining,
      Math.max(MIN_BLOCK_MINUTES, Math.ceil(Math.min(needed, limit))),
    );
    minutes.set('review', review);
    remaining -= review;
    if (needed > limit)
      reasons.push({ code: 'review-capped', params: { cards: chosen.reviewCards.length } });
  }

  const base = BASE_WEIGHTS[dayType];
  const weights = new Map<BlockKind, number>();
  for (const kind of chosen.present) {
    if (kind === 'warmup' || kind === 'review') continue;
    weights.set(kind, base[kind] ?? 0.1);
  }
  const target = input.strandTargets ?? STRAND_TARGETS[input.level];
  const deficits = strandDeficits(target, input.strandHistory7d);
  const worst = (Object.entries(deficits) as [Strand, number][]).sort((a, b) => b[1] - a[1])[0];
  if (worst && worst[1] > 0.05) {
    const block = mainBlockOf(worst[0], chosen.present);
    const current = block ? weights.get(block) : undefined;
    if (block && current !== undefined) {
      weights.set(block, current * (1 + STRAND_BOOST_CAP * Math.min(1, worst[1] / 0.2)));
      reasons.push({ code: 'strand-boost', params: { strand: worst[0] } });
    }
  }

  if (weights.size === 0) {
    const sink: BlockKind = chosen.present.has('review') ? 'review' : 'warmup';
    minutes.set(sink, (minutes.get(sink) ?? 0) + remaining);
    return minutes;
  }
  for (const [kind, value] of enforceMinimum(distribute(weights, remaining)))
    minutes.set(kind, value);
  return minutes;
}

export function buildMission(input: MissionInput): Mission {
  const pace = input.pace ?? DEFAULT_PACE;
  const dayType = input.dayType;
  const total = dayType === 'short' ? SHORT_DAY_MINUTES : input.goalMinutes;
  const chosen = plan(input);
  const reasons: MissionReason[] = [];
  const minutes = allocate(input, chosen, pace, total, reasons);

  const blocks: MissionBlock[] = [];
  const push = (kind: BlockKind, payload: BlockPayload) => {
    const value = minutes.get(kind);
    if (value === undefined || value <= 0) return;
    blocks.push({
      id: `${input.date}-${kind}-${blocks.length + 1}`,
      kind,
      strand: STRAND_OF[kind],
      minutes: value,
      payload,
      status: 'todo',
    });
  };

  for (const kind of ORDER) {
    if (!chosen.present.has(kind)) continue;
    switch (kind) {
      case 'warmup':
        push(kind, {
          kind,
          phraseId: input.warmupPhrase?.id ?? null,
          ...(input.warmupPhrase
            ? { phrase: { en: input.warmupPhrase.en, az: input.warmupPhrase.az } }
            : {}),
          cardIds: chosen.warmupCards.map((card) => card.id),
        });
        break;
      case 'review':
        push(kind, {
          kind,
          cardIds: chosen.reviewCards.map((card) => card.id),
          rounds: Math.max(1, Math.round((minutes.get('review') ?? 5) / 5)),
        });
        break;
      case 'lesson':
        push(kind, {
          kind,
          lessonIds: fitLessons(chosen.lessons, minutes.get('lesson') ?? 0).map(
            (lesson) => lesson.id,
          ),
          newCards: input.newCardBudget,
        });
        break;
      case 'boss':
        if (chosen.bossLesson) {
          push(kind, { kind, unitId: chosen.bossLesson.unitId, lessonId: chosen.bossLesson.id });
          reasons.push({ code: 'boss-ready', params: { unit: chosen.bossLesson.unitId } });
        }
        break;
      case 'input':
        if (chosen.input) push(kind, { kind, item: chosen.input });
        break;
      case 'output':
        if (chosen.output) push(kind, { kind, task: chosen.output });
        break;
      case 'game':
        push(kind, { kind, gameId: input.gameId ?? DEFAULT_GAME_ID });
        break;
      case 'fixit':
        if (chosen.fixit) {
          push(kind, { kind, tag: chosen.fixit.tag, count: chosen.fixit.count });
          reasons.push({
            code: 'fixit',
            params: { tag: chosen.fixit.tag, count: chosen.fixit.count },
          });
        }
        break;
      case 'checkpoint': {
        const level = input.unit?.checkpointLevel ?? input.level;
        push(kind, { kind, level });
        reasons.push({ code: 'checkpoint', params: { level } });
        break;
      }
      case 'reflection':
        push(kind, { kind });
        break;
    }
  }

  const first = chosen.lessons[0];
  if (first)
    reasons.push({
      code: first.started ? 'resume-lesson' : 'next-lesson',
      params: { lesson: first.id },
    });
  reasons.push(
    chosen.present.has('review')
      ? { code: 'review-due', params: { cards: chosen.reviewCards.length } }
      : { code: 'no-review' },
  );
  if (isFirstDay(input.strandHistory7d, input.dueCards.length)) reasons.push({ code: 'first-day' });
  if (dayType === 'catch-up')
    reasons.push({ code: 'catch-up', params: { cards: input.dueCards.length } });
  if (dayType !== 'normal') reasons.push({ code: dayType });

  return {
    date: input.date,
    dayType,
    blocks,
    estimatedMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
    reasons,
  };
}

export function isFirstDay(history: StrandMinutes, dueCount: number): boolean {
  return dueCount === 0 && Object.values(history).every((value) => value === 0);
}

export interface DayTypeInput {
  hour: number;
  eveningHour: number;
  weekday: number;
  restWeekday: number | null;
  missedDays: number;
  asked?: 'short' | undefined;
}

export function inferDayType(input: DayTypeInput): DayType {
  if (input.asked === 'short') return 'short';
  if (input.missedDays >= 2) return 'catch-up';
  if (input.weekday === input.restWeekday) return 'weekly';
  if (input.hour >= input.eveningHour) return 'evening';
  return 'normal';
}
