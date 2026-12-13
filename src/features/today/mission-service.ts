import { z } from '@/lib/zod';
import type { NarDb } from '@/data/db';
import type { Card, Mission as MissionRow } from '@/data/schemas';
import { loadSettings, newCardsForLevel } from '@/data/settings';
import { addDays, dayDiff, localDateKey, localHour, weekdayOf, type DateKey } from '@/engine/dates';
import { ERROR_TAGS, type ErrorTag } from '@/engine/error-tags';
import { preferredThemes } from '@/engine/interests';
import { unitIdOfLesson } from '@/engine/lesson-session';
import {
  blockDone,
  finishedRecently,
  plannedOf,
  type Evidence,
  type Planned,
} from '@/engine/mission-queues';
import {
  BLOCK_KINDS,
  BLOCK_STATUSES,
  buildMission,
  DAY_TYPES,
  inferDayType,
  isFirstDay,
  REASON_CODES,
  type BlockPayload,
  type BlockStatus,
  type CardSummary,
  type Mission,
  type MissionBlock,
  type MissionInput,
  type StrandMinutes,
} from '@/engine/session-builder';
import {
  createScheduler,
  forecastLoad,
  retrievability,
  reviewQueue,
  type Scheduler,
} from '@/engine/srs';
import {
  emptyStreak,
  planWeeklyRest,
  settle,
  streakStatus,
  type StreakState,
  type StreakStatus,
} from '@/engine/streak';
import { CEFR_LEVELS, STRANDS, type CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { tagsWithExercises } from '../errors/notebook';
import { loadFixitPool } from '../errors/notebook-data';
import { BOSS_PASS } from '../lesson/lesson-persistence';
import type { ForecastDay } from '../review/ForecastBars';
import { inputHref, outputHref } from './block-links';
import { currentUnit, endOfLevelState, lessonIsDone, unitStateOf } from './course-position';
import { loadEvidence } from './day-evidence';
import type { PlanContext, PlanInputs, PlanLoader } from './mission-inputs';
import { loadSide, type SideLoader, type TodaySide } from './today-side';

const DAY_MS = 86_400_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const blockSchema = z.object({
  id: z.string(),
  kind: z.enum(BLOCK_KINDS),
  strand: z.enum(STRANDS),
  minutes: z.number().nonnegative(),
  payload: z.custom<BlockPayload>((value) => isRecord(value) && typeof value.kind === 'string'),
  status: z.enum(BLOCK_STATUSES),
});

const missionSchema = z.object({
  date: z.string(),
  dayType: z.enum(DAY_TYPES),
  estimatedMinutes: z.number().nonnegative(),
  reasons: z.array(
    z.object({
      code: z.enum(REASON_CODES),
      params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
    }),
  ),
  blocks: z.array(blockSchema),
});

export function missionToRow(mission: Mission): MissionRow {
  return {
    date: mission.date,
    dayType: mission.dayType,
    estimatedMinutes: mission.estimatedMinutes,
    reasons: mission.reasons.map((reason) => ({ ...reason })),
    blocks: mission.blocks.map((block) => ({ ...block })),
  };
}

export function missionFromRow(row: MissionRow | undefined): Mission | null {
  const parsed = missionSchema.safeParse(row);
  return parsed.success ? parsed.data : null;
}

export interface TodayBlock extends MissionBlock {
  href: string;
  titles: string[];
}

export interface TodayData {
  date: string;
  mission: Mission;
  blocks: TodayBlock[];
  goalMinutes: number;
  minutesToday: number;
  streak: { current: number; status: StreakStatus; freezes: number };
  due: number;
  forecast: ForecastDay[];
  unit: { id: string; titleAz: string } | null;
  next: { lessonId: string; titleAz: string; unitId: string; started: boolean } | null;
  name: string | null;
  side: TodaySide;
}

export type TodayLoader = PlanLoader & SideLoader;

export interface TodayOptions {
  asked?: 'short';
}

function parseHour(time: string): number {
  return Number(time.slice(0, 2));
}

function cardSummaries(cards: readonly Card[], now: Date, scheduler: Scheduler): CardSummary[] {
  return reviewQueue(cards, now, scheduler, Number.POSITIVE_INFINITY).map((card) => ({
    id: card.id,
    itemId: card.itemId,
    retrievability: retrievability(card, now, scheduler),
    overdueDays: Math.max(0, (now.getTime() - new Date(card.due).getTime()) / DAY_MS),
  }));
}

function sumStrands(
  rows: readonly { input: number; output: number; language: number; fluency: number }[],
): StrandMinutes {
  return rows.reduce<StrandMinutes>(
    (sum, row) => ({
      input: sum.input + row.input,
      output: sum.output + row.output,
      language: sum.language + row.language,
      fluency: sum.fluency + row.fluency,
    }),
    { input: 0, output: 0, language: 0, fluency: 0 },
  );
}

const TAGS: ReadonlySet<string> = new Set(ERROR_TAGS);

function isErrorTag(value: string): value is ErrorTag {
  return TAGS.has(value);
}

type ProgressRows = ReadonlyMap<
  string,
  { lessonsDone: readonly string[]; bossScore?: number | undefined }
>;

function settled(finished: boolean, block: MissionBlock): BlockStatus {
  return finished ? 'done' : block.status === 'done' ? 'todo' : block.status;
}

export function derivedStatus(
  block: MissionBlock,
  progress: ProgressRows,
  evidence?: Evidence,
): BlockStatus {
  const payload = block.payload;
  if (payload.kind === 'lesson') {
    return settled(
      payload.lessonIds.every((id) => {
        const unitId = unitIdOfLesson(id);
        return unitId !== null && progress.get(unitId)?.lessonsDone.includes(id) === true;
      }),
      block,
    );
  }
  if (payload.kind === 'boss') {
    return settled((progress.get(payload.unitId)?.bossScore ?? 0) >= BOSS_PASS, block);
  }
  return evidence && blockDone(payload, evidence) ? 'done' : block.status;
}

export function withDerivedStatuses(
  mission: Mission,
  progress: ProgressRows,
  evidence?: Evidence,
): Mission {
  return {
    ...mission,
    blocks: mission.blocks.map((block) => ({
      ...block,
      status: derivedStatus(block, progress, evidence),
    })),
  };
}

export function playable(mission: Mission): Mission {
  const warmup = mission.blocks.find((block) => block.kind === 'warmup');
  if (!warmup || warmup.payload.kind !== 'warmup') return mission;
  if (warmup.payload.cardIds.length > 0) return mission;
  const rest = mission.blocks.filter((block) => block !== warmup);
  const heir = rest.find((block) => block.kind === 'lesson' || block.kind === 'boss') ?? rest[0];
  return {
    ...mission,
    blocks: rest.map((block) =>
      block === heir ? { ...block, minutes: block.minutes + warmup.minutes } : block,
    ),
  };
}

async function viewOf(
  block: MissionBlock,
  done: ReadonlySet<string>,
  titleOf: (lessonId: string) => Promise<string>,
): Promise<TodayBlock> {
  const payload = block.payload;
  switch (payload.kind) {
    case 'warmup':
      return {
        ...block,
        titles: [],
        href: `/review?warmup=1&limit=${Math.max(1, payload.cardIds.length)}&block=${block.id}`,
      };
    case 'review':
      return {
        ...block,
        titles: [],
        href: `/review?limit=${Math.max(1, payload.cardIds.length)}&block=${block.id}`,
      };
    case 'lesson': {
      const open = payload.lessonIds.find((id) => !done.has(id)) ?? payload.lessonIds[0] ?? '';
      return {
        ...block,
        titles: await Promise.all(payload.lessonIds.map(titleOf)),
        href: `/learn/${open}`,
      };
    }
    case 'boss':
      return {
        ...block,
        titles: [await titleOf(payload.lessonId)],
        href: `/learn/${payload.lessonId}`,
      };
    case 'fixit':
      return { ...block, titles: [], href: `/fixit/${payload.tag}?block=${block.id}` };
    case 'input':
      return {
        ...block,
        titles: payload.item.title ? [payload.item.title] : [],
        href: inputHref(payload.item),
      };
    case 'output':
      return {
        ...block,
        titles: payload.task.title ? [payload.task.title] : [],
        href: outputHref(payload.task),
      };
    case 'game':
      return { ...block, titles: [], href: `/games/${payload.gameId}` };
    case 'checkpoint':
      return { ...block, titles: [], href: `/checkpoint/${payload.level.toLowerCase()}` };
    case 'reflection':
      return { ...block, titles: [], href: '/stats' };
  }
}

const NO_PLAN: PlanInputs = {
  inputQueue: [],
  outputQueue: [],
  gameId: null,
  checkpointLevel: null,
  warmupPhrase: null,
};

async function planInputs(
  db: NarDb,
  loader: TodayLoader,
  context: PlanContext,
): Promise<PlanInputs> {
  try {
    const { loadPlanInputs } = await import('./mission-inputs');
    return await loadPlanInputs(db, loader, context);
  } catch {
    return NO_PLAN;
  }
}

async function yesterdayPlan(db: NarDb, date: DateKey): Promise<Planned> {
  const day = addDays(date, -1);
  const [row, xp] = await Promise.all([
    db.missions.get(day),
    db.xpLedger.where('date').equals(day).toArray(),
  ]);
  const planned = plannedOf(missionFromRow(row)?.blocks ?? []);
  const played = xp.flatMap((entry) =>
    entry.source.startsWith('game:') ? [entry.source.split(':')[1] ?? ''] : [],
  );
  return { ids: new Set([...planned.ids, ...played]), kinds: planned.kinds };
}

async function keepRestDay(
  db: NarDb,
  row: StreakState | undefined,
  date: DateKey,
  weekday: number,
): Promise<void> {
  const before = row ?? emptyStreak();
  const after = planWeeklyRest(before, date, weekday);
  if (after !== before) await db.streak.put(after);
}

export async function loadToday(
  db: NarDb,
  loader: TodayLoader,
  now: Date,
  options: TodayOptions = {},
): Promise<TodayData> {
  const timeZone = localTimeZone();
  const date = localDateKey(now, timeZone);
  const [settings, profile, cards, units, progressRows, started, streakRow, evidence] =
    await Promise.all([
      loadSettings(db),
      db.profile.get('me'),
      db.cards.toArray(),
      loader.unitSummaries(),
      db.unitProgress.toArray(),
      db.lessonState.toArray(),
      db.streak.get('me'),
      loadEvidence(db, date, timeZone),
    ]);
  const progress = new Map(progressRows.map((row) => [row.unitId, row]));
  const scheduler = createScheduler({
    desiredRetention: settings.desiredRetention,
    maxIntervalDays: settings.maxIntervalDays,
  });
  const streak = settle(streakRow ?? emptyStreak(), now, timeZone);
  if (settings.restWeekday !== null) {
    await keepRestDay(db, streakRow, date, settings.restWeekday);
  }

  const position = currentUnit(units, progress, profile?.startUnitId);
  const bundle = position ? await loader.unit(position.id) : null;
  const startedIds = new Set(started.map((row) => row.lessonId));
  const level: CefrLevel =
    CEFR_LEVELS.find((candidate) => candidate === (bundle?.level ?? profile?.startLevel)) ?? 'A0';

  const stored = missionFromRow(await db.missions.get(date));
  let mission = stored && options.asked === undefined ? stored : null;
  if (!mission) {
    const [recent, errors, yesterday] = await Promise.all([
      db.activity.where('date').between(addDays(date, -7), addDays(date, -1), true, true).toArray(),
      db.errorNotebook
        .where('ts')
        .above(new Date(now.getTime() - 7 * DAY_MS).toISOString())
        .toArray(),
      yesterdayPlan(db, date),
    ]);
    const counted: Partial<Record<ErrorTag, number>> = {};
    for (const row of errors) {
      if (row.resolved === 0 && isErrorTag(row.tag)) {
        counted[row.tag] = (counted[row.tag] ?? 0) + 1;
      }
    }
    const fixable =
      Object.keys(counted).length > 0
        ? tagsWithExercises(await loadFixitPool(db, loader))
        : new Set<ErrorTag>();
    const errorStats7d: Partial<Record<ErrorTag, number>> = {};
    for (const tag of ERROR_TAGS) {
      const count = counted[tag];
      if (count !== undefined && fixable.has(tag)) errorStats7d[tag] = count;
    }
    const missed = streak.lastActiveDate
      ? Math.max(0, dayDiff(streak.lastActiveDate, date) - 1)
      : 0;
    const dayType = inferDayType({
      hour: localHour(now, timeZone),
      eveningHour: parseHour(settings.eveningTime),
      weekday: weekdayOf(date),
      restWeekday: settings.restWeekday,
      missedDays: missed,
      ...(options.asked ? { asked: options.asked } : {}),
    });
    const strandHistory7d = sumStrands(recent);
    const dueCards = cardSummaries(cards, now, scheduler);
    const plan = await planInputs(db, loader, {
      date,
      level,
      dayType,
      firstDay: isFirstDay(strandHistory7d, dueCards.length),
      finishedRecently: finishedRecently(
        progressRows.flatMap((row) => (row.completedAt ? [row.completedAt] : [])),
        date,
        timeZone,
      ),
      lessonsLeft:
        bundle?.lessons.some((lesson) => !lessonIsDone(lesson, progress.get(bundle.id))) ?? false,
      cards,
      units,
      progress,
      today: evidence,
      yesterday,
    });
    const unit = bundle
      ? unitStateOf(bundle, progress.get(bundle.id), startedIds, plan.checkpointLevel)
      : plan.checkpointLevel
        ? endOfLevelState(units.at(-1)?.id ?? '', plan.checkpointLevel)
        : null;
    const input: MissionInput = {
      date,
      goalMinutes: settings.dailyMinutes,
      level,
      dayType,
      strandHistory7d,
      dueCards,
      reviewBatch: settings.reviewBatchSize,
      newCardBudget: newCardsForLevel(settings.newCardsPerBatch, level),
      unit,
      errorStats7d,
      available: {
        fixit: Object.keys(errorStats7d).length > 0,
        game: plan.gameId !== null,
        checkpoint: plan.checkpointLevel !== null,
      },
      inputQueue: plan.inputQueue,
      outputQueue: plan.outputQueue,
      gameId: plan.gameId,
      warmupPhrase: plan.warmupPhrase,
    };
    mission = playable(buildMission(input));
    await db.missions.put(missionToRow(mission));
  }

  const synced = withDerivedStatuses(mission, progress, evidence);
  if (synced.blocks.some((block, index) => block.status !== mission.blocks[index]?.status)) {
    await db.missions.put(missionToRow(synced));
  }

  const doneLessons = new Set(progressRows.flatMap((row) => row.lessonsDone));
  const titleOf = async (lessonId: string): Promise<string> => {
    const unitId = unitIdOfLesson(lessonId);
    const owner = unitId === bundle?.id ? bundle : unitId ? await loader.unit(unitId) : null;
    return owner?.lessons.find((lesson) => lesson.id === lessonId)?.titleAz ?? lessonId;
  };
  const [blocks, side] = await Promise.all([
    Promise.all(synced.blocks.map((block) => viewOf(block, doneLessons, titleOf))),
    loadSide(db, loader, {
      date,
      level,
      units,
      progress,
      current: bundle,
      themes: preferredThemes(profile?.goals ?? [], profile?.interests ?? []),
    }),
  ]);

  const activity = await db.activity.get(date);
  const due = reviewQueue(cards, now, scheduler, Number.POSITIVE_INFINITY).length;
  const nextLesson = bundle?.lessons.find(
    (lesson) => !lessonIsDone(lesson, progress.get(bundle.id)),
  );
  return {
    date,
    mission: synced,
    blocks,
    goalMinutes: settings.dailyMinutes,
    minutesToday: activity?.minutes ?? 0,
    streak: {
      current: streak.current,
      status: streakStatus(streakRow ?? emptyStreak(), now, timeZone),
      freezes: streak.freezes,
    },
    due,
    forecast: forecastLoad(cards, now, timeZone, 7),
    unit: position ? { id: position.id, titleAz: position.titleAz } : null,
    next:
      bundle && nextLesson
        ? {
            lessonId: nextLesson.id,
            titleAz: nextLesson.titleAz,
            unitId: bundle.id,
            started: startedIds.has(nextLesson.id),
          }
        : null,
    name: profile?.name ?? null,
    side,
  };
}

export async function markBlock(
  db: NarDb,
  date: string,
  blockId: string,
  status: BlockStatus,
): Promise<void> {
  const mission = missionFromRow(await db.missions.get(date));
  if (!mission) return;
  await db.missions.put(
    missionToRow({
      ...mission,
      blocks: mission.blocks.map((block) => (block.id === blockId ? { ...block, status } : block)),
    }),
  );
}
