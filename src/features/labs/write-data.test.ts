import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { checkWriting } from '@/engine/error-patterns';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import {
  loadDraft,
  loadStatuses,
  loadTask,
  loadUnitTasks,
  saveDraft,
  submitWriting,
  templateTasks,
  TEMPLATE_PREFIX,
} from './write-data';
import { WRITE_TEMPLATES } from './write-templates';

let opened: OpenedDatabase;
let counter = 0;
const now = new Date('2026-12-10T10:00:00Z');
const loader = stubContent();
const unit = goldenContext().unit;
const exercise = unit.exercises.find((entry) => entry.type === 'free-write');
if (exercise?.type !== 'free-write') throw new Error('the golden unit has no writing task');

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`write-${counter}`);
});

describe('the writing templates', () => {
  it('give every template a frame, a model and a checklist, and the model passes the local checks', () => {
    expect(templateTasks()).toHaveLength(WRITE_TEMPLATES.length);
    for (const template of WRITE_TEMPLATES) {
      expect(template.frame).toContain('___');
      expect(template.checklistAz.length).toBeGreaterThanOrEqual(3);
      const report = checkWriting(template.model, {
        minWords: template.minWords,
        maxWords: template.maxWords,
        requiredChunks: [],
        level: 'A1',
      });
      expect(report.findings.map((finding) => finding.match)).toEqual([]);
      expect(report.words).toBeGreaterThanOrEqual(template.minWords);
      expect(report.words).toBeLessThanOrEqual(template.maxWords);
    }
  });
});

describe('writing tasks', () => {
  it('lists the task of the current unit and keeps it after the unit is finished', async () => {
    const before = await loadUnitTasks(opened.db, loader);
    expect(before.map((task) => task.id)).toEqual([exercise.id]);
    expect(before[0]).toMatchObject({
      kind: 'unit',
      titleAz: unit.titleAz,
      promptAz: exercise.promptAz,
    });
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      unlocked: true,
      completedAt: now.toISOString(),
    });
    expect((await loadUnitTasks(opened.db, loader)).map((task) => task.id)).toEqual([exercise.id]);
  });

  it('finds a task by an exercise id or a template id and rejects anything else', async () => {
    expect((await loadTask(loader, exercise.id))?.kind).toBe('unit');
    expect((await loadTask(loader, `${TEMPLATE_PREFIX}intro-email`))?.kind).toBe('template');
    expect(await loadTask(loader, `${TEMPLATE_PREFIX}nope`)).toBeNull();
    expect(await loadTask(loader, 'ex-a1-99-001')).toBeNull();
    expect(await loadTask(loader, 'rubbish')).toBeNull();
  });
});

describe('drafts', () => {
  it('saves, reloads and clears a draft', async () => {
    expect(await loadDraft(opened.db, 't-intro-email')).toBeNull();
    await saveDraft(opened.db, 't-intro-email', 'Hello, my name is', now);
    expect(await loadDraft(opened.db, 't-intro-email')).toBe('Hello, my name is');
    await saveDraft(opened.db, 't-intro-email', '   ', now);
    expect(await loadDraft(opened.db, 't-intro-email')).toBeNull();
  });
});

describe('finishing a piece of writing', () => {
  const task = templateTasks()[0];
  if (!task) throw new Error('no template');

  it('records a self-rated attempt, the minutes and each error pattern once', async () => {
    const text = 'I am agree. I am agree with my friend. It is more better.';
    await submitWriting(opened.db, task, text, 2, 140, now);
    const [attempt] = await opened.db.attempts.toArray();
    expect(attempt).toMatchObject({ exerciseId: task.id, correct: false });
    expect(attempt?.partial).toBeCloseTo(1 / 3);
    expect(attempt?.ms).toBe(120_000);
    const rows = await opened.db.errorNotebook.toArray();
    expect(rows.map((row) => row.given.toLowerCase()).sort()).toEqual([
      'i am agree',
      'more better',
    ]);
    expect((await opened.db.activity.toArray())[0]).toMatchObject({ output: 2 });
  });

  it('turns the rating into a status per task, newest attempt winning', async () => {
    await saveDraft(opened.db, task.id, 'Hello', now);
    await submitWriting(
      opened.db,
      task,
      'Hello, I am Kamran.',
      1,
      30,
      new Date(now.getTime() - 1000),
    );
    await submitWriting(opened.db, task, 'Hello, I am Kamran. I am from Baku.', 4, 30, now);
    const statuses = await loadStatuses(opened.db, [task.id, 't-other']);
    expect(statuses.get(task.id)).toEqual({ draft: true, rating: 4 });
    expect(statuses.get('t-other')).toEqual({ draft: false, rating: null });
  });

  it('counts at least one minute and never more than thirty', async () => {
    await submitWriting(opened.db, task, 'Hello.', 3, 5, now);
    await submitWriting(opened.db, task, 'Hello.', 3, 99_999, now);
    expect((await opened.db.attempts.toArray()).map((row) => row.ms)).toEqual([60_000, 1_800_000]);
  });
});
