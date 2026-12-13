import { describe, expect, it } from 'vitest';
import type { ErrorNotebookRow, Exercise } from '@/data/schemas';
import { goldenContext } from '@/test/golden';
import {
  fixitCandidates,
  pickFixit,
  summariseErrors,
  tagsWithExercises,
  SPARK_DAYS,
} from './notebook';

const NOW = new Date('2026-12-10T10:00:00Z');
const ZONE = 'UTC';

function row(
  tag: ErrorNotebookRow['tag'],
  daysAgo: number,
  overrides: Partial<ErrorNotebookRow> = {},
): ErrorNotebookRow {
  const ts = new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();
  return { tag, ts, exerciseId: `ex-${tag}-${daysAgo}`, given: 'a', resolved: 0, ...overrides };
}

describe('summarising the notebook', () => {
  it('counts open mistakes per tag and orders the most frequent first', () => {
    const summaries = summariseErrors(
      [row('article', 0), row('article', 1), row('plural', 0), row('plural', 1), row('plural', 2)],
      NOW,
      ZONE,
    );
    expect(summaries.map((entry) => [entry.tag, entry.open])).toEqual([
      ['plural', 3],
      ['article', 2],
    ]);
  });

  it('compares this week with the week before and sorts days oldest first', () => {
    const [summary] = summariseErrors(
      [
        row('article', 0),
        row('article', 2),
        row('article', 8),
        row('article', 9),
        row('article', 10),
      ],
      NOW,
      ZONE,
    );
    expect(summary?.thisWeek).toBe(2);
    expect(summary?.lastWeek).toBe(3);
    expect(summary?.trend).toBe('down');
    expect(summary?.daily).toHaveLength(SPARK_DAYS);
    expect(summary?.daily.at(-1)).toBe(1);
    expect(summary?.daily[SPARK_DAYS - 3]).toBe(1);
  });

  it('reports up and flat trends', () => {
    expect(summariseErrors([row('plural', 0), row('plural', 1)], NOW, ZONE)[0]?.trend).toBe('up');
    expect(summariseErrors([row('plural', 0), row('plural', 8)], NOW, ZONE)[0]?.trend).toBe('flat');
  });

  it('hides tags whose mistakes are all understood, but still counts them in the trend', () => {
    const rows = [
      row('article', 0, { resolved: 1 }),
      row('plural', 0),
      row('plural', 9, { resolved: 1 }),
    ];
    const summaries = summariseErrors(rows, NOW, ZONE);
    expect(summaries.map((entry) => entry.tag)).toEqual(['plural']);
    expect(summaries[0]?.open).toBe(1);
    expect(summaries[0]?.lastWeek).toBe(1);
  });

  it('keeps the five newest open entries and ignores old rows in the daily bars', () => {
    const rows = Array.from({ length: 7 }, (_, index) => row('modal', index === 6 ? 40 : index));
    const [summary] = summariseErrors(rows, NOW, ZONE);
    expect(summary?.open).toBe(7);
    expect(summary?.latest).toHaveLength(5);
    const [newest, next] = summary?.latest ?? [];
    expect((newest?.ts ?? '') > (next?.ts ?? '')).toBe(true);
    expect(summary?.daily.reduce((a, b) => a + b, 0)).toBe(6);
  });

  it('ignores a tag the app does not know', () => {
    const odd = { ...row('article', 0), tag: 'not-a-tag' } as unknown as ErrorNotebookRow;
    expect(summariseErrors([odd], NOW, ZONE)).toEqual([]);
  });
});

describe('picking a fix-it drill', () => {
  const exercises = [...goldenContext().unit.exercises];
  const tagged: Exercise[] = exercises
    .filter((exercise) => exercise.type !== 'free-write')
    .slice(0, 12)
    .map((exercise) => ({ ...exercise, errorTags: ['article' as const] }));
  const selfRated = exercises.find((exercise) => exercise.type === 'free-write');
  const pool: Exercise[] = [
    ...tagged,
    ...(selfRated
      ? [{ ...selfRated, id: `${selfRated.id}`, errorTags: ['article' as const] }]
      : []),
    ...exercises.slice(12, 16).map((exercise) => ({ ...exercise, errorTags: ['plural' as const] })),
  ];

  it('offers only checkable exercises that carry the tag', () => {
    const found = fixitCandidates(pool, 'article');
    expect(found.every((exercise) => exercise.errorTags?.includes('article'))).toBe(true);
    expect(found.some((exercise) => exercise.type === 'free-write')).toBe(false);
    expect(tagsWithExercises(pool)).toEqual(new Set(['article', 'plural']));
  });

  it('puts exercises the learner got wrong first and caps the size', () => {
    const wanted = tagged.slice(8, 10).map((exercise) => exercise.id);
    const drill = pickFixit({ pool, tag: 'article', pastIds: wanted, seed: 'a', size: 5 });
    expect(drill).toHaveLength(5);
    for (const id of wanted) expect(drill.map((exercise) => exercise.id)).toContain(id);
    expect(new Set(drill.map((exercise) => exercise.id)).size).toBe(5);
  });

  it('is repeatable for one seed and varies between seeds', () => {
    const ids = (seed: string) =>
      pickFixit({ pool, tag: 'article', pastIds: [], seed, size: 6 }).map(
        (exercise) => exercise.id,
      );
    expect(ids('x')).toEqual(ids('x'));
    expect(new Set([ids('x').join(), ids('y').join(), ids('z').join()]).size).toBeGreaterThan(1);
  });

  it('returns an empty drill when nothing carries the tag', () => {
    expect(pickFixit({ pool, tag: 'modal', pastIds: [], seed: 's' })).toEqual([]);
  });
});
