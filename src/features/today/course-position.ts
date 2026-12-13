import type { UnitSummary } from '@/data/content-types';
import type { UnitBundle, UnitProgress } from '@/data/schemas';
import type { UnitState } from '@/engine/session-builder';
import { cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { BOSS_PASS } from '../lesson/lesson-persistence';

export function courseOrder(units: readonly UnitSummary[]): UnitSummary[] {
  return [...units].sort(
    (a, b) =>
      cefrIndex(a.level as CefrLevel) - cefrIndex(b.level as CefrLevel) || a.order - b.order,
  );
}

export function currentUnit(
  units: readonly UnitSummary[],
  progress: ReadonlyMap<string, UnitProgress>,
  startUnitId?: string,
): UnitSummary | null {
  const ordered = courseOrder(units);
  const from = startUnitId
    ? Math.max(
        0,
        ordered.findIndex((unit) => unit.id === startUnitId),
      )
    : 0;
  return ordered.slice(from).find((unit) => !progress.get(unit.id)?.completedAt) ?? null;
}

export function lessonIsDone(
  lesson: { id: string; kind: string },
  progress: UnitProgress | undefined,
): boolean {
  if (!progress?.lessonsDone.includes(lesson.id)) return false;
  return lesson.kind !== 'boss' || (progress.bossScore ?? 0) >= BOSS_PASS;
}

export function storyOpen(
  unit: UnitBundle,
  finished: boolean,
  doneLessons: readonly string[],
): boolean {
  if (unit.storyId === undefined) return false;
  return (
    finished ||
    unit.lessons.some((lesson) => lesson.kind === 'read' && doneLessons.includes(lesson.id))
  );
}

export function endOfLevelState(unitId: string, checkpointLevel: CefrLevel): UnitState {
  return { unitId, levelCheckpointDue: true, checkpointLevel, nextLessons: [] };
}

export function unitStateOf(
  unit: UnitBundle,
  progress: UnitProgress | undefined,
  started: ReadonlySet<string>,
  checkpointLevel: CefrLevel | null = null,
): UnitState {
  return {
    unitId: unit.id,
    levelCheckpointDue: checkpointLevel !== null,
    ...(checkpointLevel === null ? {} : { checkpointLevel }),
    nextLessons: unit.lessons
      .filter((lesson) => !lessonIsDone(lesson, progress))
      .map((lesson) => ({
        id: lesson.id,
        unitId: unit.id,
        kind: lesson.kind,
        minutes: lesson.estimatedMinutes,
        started: started.has(lesson.id),
      })),
  };
}
