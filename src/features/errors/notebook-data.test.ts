import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import {
  loadFixitPool,
  loadRows,
  reopenRows,
  resolveEntry,
  resolveForExercise,
  resolveTag,
} from './notebook-data';

let opened: OpenedDatabase;
let counter = 0;
const now = new Date('2026-12-10T10:00:00Z');
const unit = goldenContext().unit;
const loader = stubContent();

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`notebook-${counter}`);
});

function row(tag: 'article' | 'plural', exerciseId: string) {
  return {
    tag,
    ts: now.toISOString(),
    exerciseId,
    given: 'x',
    resolved: 0 as const,
  };
}

describe('resolving mistakes', () => {
  it('marks one entry, a whole tag, or the rows of one exercise as understood', async () => {
    await opened.db.errorNotebook.bulkAdd([
      row('article', 'ex-1'),
      row('article', 'ex-2'),
      row('plural', 'ex-1'),
    ]);
    const [first] = await loadRows(opened.db);
    if (first?.id === undefined) throw new Error('no row');
    await resolveEntry(opened.db, first.id);
    expect((await loadRows(opened.db)).filter((entry) => entry.resolved === 1)).toHaveLength(1);

    expect(await resolveForExercise(opened.db, 'plural', 'ex-1')).toBe(1);
    expect(await resolveForExercise(opened.db, 'plural', 'ex-1')).toBe(0);

    const closed = await resolveTag(opened.db, 'article');
    expect(closed).toHaveLength(1);
    const left = (await loadRows(opened.db)).filter((entry) => entry.resolved === 0);
    expect(left).toEqual([]);
    await reopenRows(opened.db, closed);
    expect((await loadRows(opened.db)).filter((entry) => entry.resolved === 0)).toHaveLength(1);
  });
});

describe('the pool of exercises for fix-it drills', () => {
  it('is empty before any unit is reached', async () => {
    expect(await loadFixitPool(opened.db, loader)).toEqual([]);
  });

  it('holds the whole bank of a finished unit', async () => {
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      unlocked: true,
      completedAt: now.toISOString(),
    });
    const pool = await loadFixitPool(opened.db, loader);
    expect(pool).toHaveLength(unit.exercises.length);
  });

  it('holds only the exercises of finished lessons while a unit is in progress', async () => {
    const first = unit.lessons[0];
    if (!first) throw new Error('no lesson');
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: [first.id],
      unlocked: true,
    });
    const pool = await loadFixitPool(opened.db, loader);
    const wanted = new Set(
      first.steps.flatMap((step) => (step.type === 'exercise' ? [step.exerciseId] : [])),
    );
    expect(pool.map((exercise) => exercise.id).sort()).toEqual(
      unit.exercises
        .filter((exercise) => wanted.has(exercise.id))
        .map((exercise) => exercise.id)
        .sort(),
    );
    expect(pool.length).toBeLessThan(unit.exercises.length);
  });
});
