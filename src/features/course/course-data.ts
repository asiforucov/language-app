import type { ContentLoader } from '@/data/content-loader';
import type { UnitSummary } from '@/data/content-types';
import type { NarDb } from '@/data/db';
import type { Level, UnitProgress } from '@/data/schemas';
import { cefrIndex } from '@/engine/taxonomy';
import { unitStatuses, type CourseUnit, type UnitStatus } from '@/engine/unit-status';

export interface CourseData {
  levels: Level[];
  summaries: Map<string, UnitSummary>;
  progress: Map<string, UnitProgress>;
  statuses: Map<string, UnitStatus>;
  courseUnits: CourseUnit[];
}

export async function loadCourse(
  db: NarDb,
  loader: Pick<ContentLoader, 'levels' | 'unitSummaries'>,
): Promise<CourseData> {
  const [levelList, units, progressRows, profile] = await Promise.all([
    loader.levels(),
    loader.unitSummaries(),
    db.unitProgress.toArray(),
    db.profile.get('me'),
  ]);
  const levels = [...levelList].sort((a, b) => cefrIndex(a.id) - cefrIndex(b.id));
  const summaries = new Map(units.map((unit) => [unit.id, unit]));
  const progress = new Map(progressRows.map((row) => [row.unitId, row]));
  const courseUnits = levels.flatMap((level) =>
    level.unitIds.map((id) => ({ id, authored: summaries.has(id) })),
  );
  return {
    levels,
    summaries,
    progress,
    statuses: unitStatuses(courseUnits, progress, profile?.startUnitId),
    courseUnits,
  };
}

export function levelCounts(
  level: Level,
  statuses: ReadonlyMap<string, UnitStatus>,
): { done: number; authored: number; planned: number } {
  let done = 0;
  let authored = 0;
  for (const id of level.unitIds) {
    const status = statuses.get(id);
    if (status === undefined || status === 'planned') continue;
    authored += 1;
    if (status === 'done') done += 1;
  }
  return { done, authored, planned: level.unitIds.length - authored };
}
