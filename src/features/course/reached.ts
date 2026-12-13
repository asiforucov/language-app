import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Exercise, UnitBundle } from '@/data/schemas';
import { unitStatuses } from '@/engine/unit-status';

export type ReachedLoader = Pick<ContentLoader, 'unitSummaries' | 'unit'>;

export interface ReachedUnit {
  bundle: UnitBundle;
  finished: boolean;
  doneLessons: string[];
  exercises: Exercise[];
}

function studied(
  bundle: UnitBundle,
  finished: boolean,
  doneLessons: readonly string[],
): Exercise[] {
  if (finished) return bundle.exercises;
  const allowed = new Set(
    bundle.lessons
      .filter((lesson) => doneLessons.includes(lesson.id))
      .flatMap((lesson) =>
        lesson.steps.flatMap((step) => (step.type === 'exercise' ? [step.exerciseId] : [])),
      ),
  );
  return bundle.exercises.filter((exercise) => allowed.has(exercise.id));
}

export async function loadReachedUnits(db: NarDb, loader: ReachedLoader): Promise<ReachedUnit[]> {
  const [summaries, progressRows, profile] = await Promise.all([
    loader.unitSummaries(),
    db.unitProgress.toArray(),
    db.profile.get('me'),
  ]);
  const progress = new Map(progressRows.map((row) => [row.unitId, row]));
  const statuses = unitStatuses(
    summaries.map((unit) => ({ id: unit.id, authored: true })),
    progress,
    profile?.startUnitId,
  );
  const reached = summaries.filter((unit) => {
    const status = statuses.get(unit.id);
    return (
      status === 'done' ||
      status === 'current' ||
      (progress.get(unit.id)?.lessonsDone.length ?? 0) > 0
    );
  });
  const bundles = await Promise.all(reached.map((unit) => loader.unit(unit.id)));
  return bundles.flatMap((bundle) => {
    if (!bundle) return [];
    const finished = statuses.get(bundle.id) === 'done';
    const doneLessons = progress.get(bundle.id)?.lessonsDone ?? [];
    return [{ bundle, finished, doneLessons, exercises: studied(bundle, finished, doneLessons) }];
  });
}
