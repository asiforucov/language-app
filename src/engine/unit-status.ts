export type UnitStatus = 'done' | 'current' | 'open' | 'locked' | 'planned';

export interface CourseUnit {
  id: string;
  authored: boolean;
}

export interface ProgressFacts {
  completedAt?: string | undefined;
  unlocked?: boolean | undefined;
}

export function unitStatuses(
  units: readonly CourseUnit[],
  progress: ReadonlyMap<string, ProgressFacts>,
  startUnitId?: string,
): Map<string, UnitStatus> {
  const start = startUnitId
    ? Math.max(
        0,
        units.findIndex((unit) => unit.id === startUnitId),
      )
    : 0;
  const result = new Map<string, UnitStatus>();
  let currentTaken = false;
  units.forEach((unit, index) => {
    const facts = progress.get(unit.id);
    const done = facts?.completedAt !== undefined;
    if (!unit.authored) {
      result.set(unit.id, 'planned');
      return;
    }
    if (done) {
      result.set(unit.id, 'done');
      return;
    }
    if (index < start) result.set(unit.id, 'open');
    else if (!currentTaken) {
      result.set(unit.id, 'current');
      currentTaken = true;
    } else result.set(unit.id, 'open');
  });
  return result;
}

export function canSkipTest(status: UnitStatus): boolean {
  return status === 'current' || status === 'open' || status === 'locked';
}

export function lessonFraction(done: readonly string[] | undefined, total: number): number {
  return total === 0 ? 0 : Math.min(1, (done?.length ?? 0) / total);
}
