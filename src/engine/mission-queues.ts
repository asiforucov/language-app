import { dayDiff, localDateKey, type DateKey } from './dates';
import { createRng } from './rng';
import type {
  BlockPayload,
  DayType,
  InputItem,
  InputKind,
  OutputKind,
  OutputTask,
} from './session-builder';
import { CEFR_LEVELS, cefrIndex, type CefrLevel } from './taxonomy';

export const LISTENING_DRILLS = ['ls-dictation', 'ls-numbers', 'ls-pairs'] as const;
export const SAY_IT_ID = 'say-it';
export const TIMED_TALK_ID = 'timed-talk';

const DRILL_PREFIX: Readonly<Record<string, string>> = {
  'ls-dictation': 'lab-dictation-',
  'ls-numbers': 'lab-numbers-',
  'ls-pairs': 'lab-pairs-',
};

const DEFAULT_MINUTES = 6;
const DRILL_MINUTES = 5;
const ROLEPLAY_MINUTES = 6;
const WRITING_MINUTES = 8;
const SAY_IT_MINUTES = 5;
const TIMED_TALK_MINUTES = 5;
const REPEATABLE: ReadonlySet<string> = new Set(['listening', 'say-it', 'timed-talk']);

export interface Evidence {
  date: DateKey;
  xpSources: ReadonlySet<string>;
  exerciseIds: readonly string[];
  exerciseTypes: ReadonlySet<string>;
  stamped: ReadonlySet<CefrLevel>;
  reflected: boolean;
}

export function emptyEvidence(date: DateKey): Evidence {
  return {
    date,
    xpSources: new Set(),
    exerciseIds: [],
    exerciseTypes: new Set(),
    stamped: new Set(),
    reflected: false,
  };
}

type Item = Pick<InputItem | OutputTask, 'id' | 'kind'>;

export function itemDone(item: Item, evidence: Evidence): boolean {
  const started = (prefix: string) => evidence.exerciseIds.some((id) => id.startsWith(prefix));
  switch (item.kind) {
    case 'story':
      return evidence.xpSources.has(`story:${item.id}`);
    case 'reading':
      return evidence.xpSources.has(`reading:${item.id}`);
    case 'dialogue':
      return started(`lab-episode-${item.id}-`);
    case 'listening':
      return started(DRILL_PREFIX[item.id] ?? `lab-${item.id}-`);
    case 'roleplay':
      return started(`lab-roleplay-${item.id}-`);
    case 'say-it':
      return started('lab-say-');
    case 'timed-talk':
      return evidence.exerciseTypes.has('timed-talk');
    case 'writing':
      return evidence.exerciseIds.includes(item.id);
  }
}

export function blockDone(payload: BlockPayload, evidence: Evidence): boolean {
  switch (payload.kind) {
    case 'input':
      return itemDone(payload.item, evidence);
    case 'output':
      return itemDone(payload.task, evidence);
    case 'game':
      return evidence.xpSources.has(`game:${payload.gameId}:${evidence.date}`);
    case 'checkpoint':
      return evidence.stamped.has(payload.level);
    case 'reflection':
      return evidence.reflected;
    default:
      return false;
  }
}

export function pickByDate<T>(items: readonly T[], date: DateKey, salt: string): T | null {
  return items.length === 0 ? null : createRng(`${date}:${salt}`).pick(items);
}

export interface ContentItem {
  id: string;
  title: string;
  minutes?: number;
}

export interface QueueContent {
  stories: readonly ContentItem[];
  readings: readonly ContentItem[];
  dialogues: readonly ContentItem[];
  roleplays: readonly ContentItem[];
  writing: readonly ContentItem[];
  drills: readonly string[];
  sayIt: boolean;
  timedTalk: boolean;
}

export interface Planned {
  ids: ReadonlySet<string>;
  kinds: ReadonlySet<string>;
}

export interface QueueMemory {
  ever: Evidence;
  today: Evidence;
  yesterday: Planned;
}

export function plannedOf(blocks: readonly { payload: BlockPayload }[]): Planned {
  const ids = new Set<string>();
  const kinds = new Set<string>();
  for (const { payload } of blocks) {
    if (payload.kind === 'input') {
      ids.add(payload.item.id);
      kinds.add(payload.item.kind);
    } else if (payload.kind === 'output') {
      ids.add(payload.task.id);
      kinds.add(payload.task.kind);
    } else if (payload.kind === 'game') {
      ids.add(payload.gameId);
    }
  }
  return { ids, kinds };
}

function present<T>(value: T | null): value is T {
  return value !== null;
}

function isOpen(item: Item, memory: QueueMemory): boolean {
  return !itemDone(item, REPEATABLE.has(item.kind) ? memory.today : memory.ever);
}

function choose<T extends Item>(
  items: readonly T[],
  memory: QueueMemory,
  date: DateKey,
  salt: string,
  newest = false,
): T | null {
  const open = items.filter((item) => isOpen(item, memory));
  const fresh = open.filter((item) => !memory.yesterday.ids.has(item.id));
  const pool = fresh.length > 0 ? fresh : open;
  return newest ? (pool.at(-1) ?? null) : pickByDate(pool, date, salt);
}

function varied<T extends { kind: string }>(items: readonly T[], memory: QueueMemory): T[] {
  const others = items.filter((item) => !memory.yesterday.kinds.has(item.kind));
  return others.length > 0 ? others : [...items];
}

export function storyMinutes(pages: number): number {
  return Math.min(15, Math.max(5, pages));
}

export function dialogueMinutes(lines: number): number {
  return Math.min(8, Math.max(3, Math.round(lines * 0.6)));
}

export function buildInputQueue(
  content: QueueContent,
  memory: QueueMemory,
  date: DateKey,
  dayType: DayType,
): InputItem[] {
  const asItem =
    (kind: InputKind) =>
    (entry: ContentItem): InputItem => ({
      id: entry.id,
      kind,
      minutes: entry.minutes ?? DEFAULT_MINUTES,
      title: entry.title,
      done: false,
    });
  const drills = content.drills.map((id): InputItem => ({
    id,
    kind: 'listening',
    minutes: DRILL_MINUTES,
    done: false,
  }));
  const reading = [
    choose(content.stories.map(asItem('story')), memory, date, 'story', true),
    choose(content.readings.map(asItem('reading')), memory, date, 'reading', true),
  ].filter(present);
  const listening = [
    choose(content.dialogues.map(asItem('dialogue')), memory, date, 'dialogue'),
    choose(drills, memory, date, 'drill'),
  ].filter(present);
  if (dayType === 'weekly' && reading.length > 0) return reading;
  return [...varied(listening, memory), ...reading];
}

export function buildOutputQueue(
  content: QueueContent,
  memory: QueueMemory,
  date: DateKey,
): OutputTask[] {
  const asTask =
    (kind: OutputKind, minutes: number) =>
    (entry: ContentItem): OutputTask => ({
      id: entry.id,
      kind,
      minutes,
      title: entry.title,
      done: false,
    });
  const repeatable: OutputTask[] = [
    ...(content.sayIt
      ? [{ id: SAY_IT_ID, kind: 'say-it' as const, minutes: SAY_IT_MINUTES, done: false }]
      : []),
    ...(content.timedTalk
      ? [
          {
            id: TIMED_TALK_ID,
            kind: 'timed-talk' as const,
            minutes: TIMED_TALK_MINUTES,
            done: false,
          },
        ]
      : []),
  ];
  const tasks = [
    choose(content.roleplays.map(asTask('roleplay', ROLEPLAY_MINUTES)), memory, date, 'roleplay'),
    choose(content.writing.map(asTask('writing', WRITING_MINUTES)), memory, date, 'writing'),
    ...repeatable.filter((task) => isOpen(task, memory)),
  ].filter(present);
  return varied(tasks, memory);
}

export function chooseGame(
  playable: readonly string[],
  yesterday: ReadonlySet<string>,
  date: DateKey,
): string | null {
  const fresh = playable.filter((id) => !yesterday.has(id));
  return pickByDate(fresh.length > 0 ? fresh : playable, date, 'game');
}

export interface UnitDone {
  level: CefrLevel;
  done: boolean;
}

export function finishedLevels(units: readonly UnitDone[], current: CefrLevel): CefrLevel[] {
  return CEFR_LEVELS.filter((level) => {
    if (cefrIndex(level) < cefrIndex(current) - 1) return false;
    const own = units.filter((unit) => unit.level === level);
    return own.length > 0 && own.every((unit) => unit.done);
  });
}

export function dueCheckpointLevel(input: {
  units: readonly UnitDone[];
  current: CefrLevel;
  stamped: ReadonlySet<CefrLevel>;
  banks: ReadonlySet<CefrLevel>;
}): CefrLevel | null {
  const { units, current, stamped, banks } = input;
  return (
    finishedLevels(units, current).find((level) => !stamped.has(level) && banks.has(level)) ?? null
  );
}

export function finishedRecently(
  completedAt: readonly string[],
  date: DateKey,
  timeZone: string,
): boolean {
  return completedAt.some((stamp) => dayDiff(localDateKey(new Date(stamp), timeZone), date) <= 1);
}

export function checkpointRoom(input: {
  finishedRecently: boolean;
  dayType: DayType;
  lessonsLeft: boolean;
}): boolean {
  return input.finishedRecently || input.dayType === 'weekly' || !input.lessonsLeft;
}
