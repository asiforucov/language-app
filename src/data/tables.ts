import type { ZodType } from '@/lib/zod';
import { STORES } from './stores';
import {
  achievementEarnedSchema,
  activitySchema,
  attemptSchema,
  audioCacheSchema,
  cardSchema,
  clipFlagSchema,
  customItemSchema,
  diagnosticSchema,
  errorNotebookSchema,
  immersionLogSchema,
  journalSchema,
  lessonStateSchema,
  listItemSchema,
  listSchema,
  missionSchema,
  noteSchema,
  profileSchema,
  questProgressSchema,
  reflectionSchema,
  reviewLogSchema,
  settingSchema,
  snapshotSchema,
  streakSchema,
  unitProgressSchema,
  writingDraftSchema,
  xpLedgerSchema,
} from './schemas';

export type Row = Record<string, unknown>;

export type Strategy = 'newer' | 'local' | 'append' | 'union' | 'custom';

export interface TableDef {
  name: string;
  stores: string;
  schema: ZodType;
  backup: boolean;
  strategy: Strategy;
  key: (row: Row) => string;
  updated?: (row: Row) => string;
  combine?: (local: Row, incoming: Row) => Row;
}

interface DefInput<T> {
  name: string;
  schema: ZodType<T>;
  backup?: boolean;
  strategy: Strategy;
  key: (row: T) => string;
  updated?: (row: T) => string;
  combine?: (local: T, incoming: T) => T;
}

function def<T>(input: DefInput<T>): TableDef {
  const { key, updated, combine, backup = true, ...rest } = input;
  return {
    ...rest,
    stores: STORES[input.name as keyof typeof STORES],
    backup,
    key: (row) => key(row as T),
    ...(updated ? { updated: (row: Row) => updated(row as T) } : {}),
    ...(combine
      ? { combine: (local: Row, incoming: Row) => combine(local as T, incoming as T) as Row }
      : {}),
  };
}

const maxString = (a: string, b: string) => (a >= b ? a : b);

export const TABLES: readonly TableDef[] = [
  def({
    name: 'cards',
    schema: cardSchema,
    strategy: 'newer',
    key: (row) => row.id,
    updated: (row) => row.fsrs.last_review ?? row.createdAt,
  }),
  def({
    name: 'reviewLogs',
    schema: reviewLogSchema,
    strategy: 'append',
    key: (row) => `${row.cardId}|${row.ts}`,
  }),
  def({
    name: 'attempts',
    schema: attemptSchema,
    strategy: 'append',
    key: (row) => `${row.exerciseId}|${row.ts}`,
  }),
  def({
    name: 'unitProgress',
    schema: unitProgressSchema,
    strategy: 'custom',
    key: (row) => row.unitId,
    combine: (local, incoming) => ({
      unitId: local.unitId,
      lessonsDone: [...new Set([...local.lessonsDone, ...incoming.lessonsDone])],
      unlocked: local.unlocked || incoming.unlocked,
      ...(Math.max(local.bossScore ?? -1, incoming.bossScore ?? -1) >= 0
        ? { bossScore: Math.max(local.bossScore ?? 0, incoming.bossScore ?? 0) }
        : {}),
      ...((local.startedAt ?? incoming.startedAt)
        ? { startedAt: [local.startedAt, incoming.startedAt].filter(Boolean).sort()[0] }
        : {}),
      ...((local.completedAt ?? incoming.completedAt)
        ? {
            completedAt: [local.completedAt, incoming.completedAt].filter(Boolean).sort()[0],
          }
        : {}),
    }),
  }),
  def({
    name: 'lessonState',
    schema: lessonStateSchema,
    strategy: 'newer',
    key: (row) => row.lessonId,
    updated: (row) => row.updatedAt,
  }),
  def({
    name: 'missions',
    schema: missionSchema,
    strategy: 'local',
    key: (row) => row.date,
  }),
  def({
    name: 'settings',
    schema: settingSchema,
    strategy: 'newer',
    key: (row) => row.key,
    updated: (row) => row.updatedAt,
  }),
  def({
    name: 'profile',
    schema: profileSchema,
    strategy: 'local',
    key: (row) => row.id,
  }),
  def({
    name: 'activity',
    schema: activitySchema,
    strategy: 'custom',
    key: (row) => row.date,
    combine: (local, incoming) => ({
      date: local.date,
      minutes: Math.max(local.minutes, incoming.minutes),
      input: Math.max(local.input, incoming.input),
      output: Math.max(local.output, incoming.output),
      language: Math.max(local.language, incoming.language),
      fluency: Math.max(local.fluency, incoming.fluency),
    }),
  }),
  def({
    name: 'reflections',
    schema: reflectionSchema,
    strategy: 'newer',
    key: (row) => row.week,
    updated: (row) => row.updatedAt,
  }),
  def({
    name: 'xpLedger',
    schema: xpLedgerSchema,
    strategy: 'append',
    key: (row) => `${row.date}|${row.ts}|${row.source}|${row.amount}`,
  }),
  def({
    name: 'streak',
    schema: streakSchema,
    strategy: 'custom',
    key: (row) => row.id,
    combine: (local, incoming) => {
      const last = [local.lastActiveDate, incoming.lastActiveDate].filter(Boolean).sort().at(-1);
      const newest = local.lastActiveDate === last ? local : incoming;
      return {
        id: 'me' as const,
        current: newest.current,
        longest: Math.max(local.longest, incoming.longest, newest.current),
        freezes: Math.max(local.freezes, incoming.freezes),
        restDays: [...new Set([...local.restDays, ...incoming.restDays])].sort(),
        ...(last ? { lastActiveDate: last } : {}),
      };
    },
  }),
  def({
    name: 'quests',
    schema: questProgressSchema,
    strategy: 'custom',
    key: (row) => row.id,
    combine: (local, incoming) => {
      if (local.periodKey !== incoming.periodKey) {
        return maxString(local.periodKey, incoming.periodKey) === local.periodKey
          ? local
          : incoming;
      }
      return incoming.progress > local.progress ? incoming : local;
    },
  }),
  def({
    name: 'achievements',
    schema: achievementEarnedSchema,
    strategy: 'custom',
    key: (row) => row.id,
    combine: (local, incoming) => (local.earnedAt <= incoming.earnedAt ? local : incoming),
  }),
  def({
    name: 'immersionLog',
    schema: immersionLogSchema,
    strategy: 'append',
    key: (row) =>
      `${row.date}|${row.resourceId ?? ''}|${row.kind}|${row.minutes}|${row.note ?? ''}`,
  }),
  def({
    name: 'notes',
    schema: noteSchema,
    strategy: 'append',
    key: (row) => `${row.targetId}|${row.updatedAt}|${row.text}`,
  }),
  def({
    name: 'journal',
    schema: journalSchema,
    strategy: 'append',
    key: (row) => `${row.date}|${row.lang}|${row.text}`,
  }),
  def({
    name: 'errorNotebook',
    schema: errorNotebookSchema,
    strategy: 'append',
    key: (row) => `${row.tag}|${row.ts}|${row.exerciseId}|${row.given}`,
  }),
  def({
    name: 'customItems',
    schema: customItemSchema,
    strategy: 'local',
    key: (row) => row.id,
  }),
  def({
    name: 'lists',
    schema: listSchema,
    strategy: 'local',
    key: (row) => row.id,
  }),
  def({
    name: 'listItems',
    schema: listItemSchema,
    strategy: 'union',
    key: (row) => `${row.listId}|${row.itemId}`,
  }),
  def({
    name: 'writingDrafts',
    schema: writingDraftSchema,
    strategy: 'newer',
    key: (row) => row.taskId,
    updated: (row) => row.updatedAt,
  }),
  def({
    name: 'clipFlags',
    schema: clipFlagSchema,
    strategy: 'union',
    key: (row) => row.clipId,
  }),
  def({
    name: 'snapshots',
    schema: snapshotSchema,
    backup: false,
    strategy: 'local',
    key: (row) => String(row.id ?? row.ts),
  }),
  def({
    name: 'audioCache',
    schema: audioCacheSchema,
    backup: false,
    strategy: 'local',
    key: (row) => row.packId,
  }),
  def({
    name: 'diagnostics',
    schema: diagnosticSchema,
    backup: false,
    strategy: 'local',
    key: (row) => String(row.id ?? row.ts),
  }),
];

export const TABLE_NAMES = TABLES.map((table) => table.name);

export function tableDef(name: string): TableDef {
  const found = TABLES.find((table) => table.name === name);
  if (!found) throw new Error(`Unknown table: ${name}`);
  return found;
}
