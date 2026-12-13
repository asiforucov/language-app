import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Checkpoint, Exercise } from '@/data/schemas';
import { startSession, type Outcome } from '@/engine/lesson-session';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import { loadStamps } from '../passport/stamps';
import { buildSteps, checkpointId, loadCheckpointRun } from './checkpoint-data';
import { finishCheckpoint } from './checkpoint-service';
import { Component as CheckpointRoute } from './checkpoint.route';

const golden = goldenContext();
const ids = golden.unit.exercises.map((exercise) => exercise.id);
const small: Checkpoint = {
  level: 'A1',
  sections: [
    {
      id: 'vocabulary',
      titleAz: 'Söz ehtiyatı',
      exerciseIds: ['ex-a1-01-001', 'ex-a1-01-002', 'ex-a1-01-003'],
      minutes: 5,
    },
  ],
  writingTask: 'ex-a1-01-034',
  speakingTasks: ['ex-a1-01-029'],
  passRule: { overall: 0.7, perSection: 0.6 },
};

const holder = vi.hoisted((): { checkpoint: unknown } => ({ checkpoint: null }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent: make } = await import('@/test/content-stub');
  return {
    ...actual,
    content: { ...make(), checkpoint: () => Promise.resolve(holder.checkpoint) },
  };
});

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

const now = new Date('2026-12-10T10:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`checkpoint-${counter}`);
  holder.checkpoint = small;
});

describe('building the steps of a checkpoint', () => {
  it('puts a story before the first question about it and a dialogue before its questions, once each', () => {
    const exercises = new Map<string, Exercise>(
      golden.unit.exercises.map((exercise) => [exercise.id, exercise]),
    );
    const story = golden.story;
    const dialogue = golden.dialogues[0];
    if (!story || !dialogue) throw new Error('golden content has no story or dialogue');
    const about = (id: string, ref: string) => {
      const base = exercises.get(id);
      if (!base) throw new Error(`no ${id}`);
      return { ...base, refId: ref } as Exercise;
    };
    exercises.set('ex-a1-01-024', about('ex-a1-01-024', story.id));
    exercises.set('ex-a1-01-035', about('ex-a1-01-035', story.id));
    exercises.set('ex-a1-01-023', about('ex-a1-01-023', dialogue.id));
    const checkpoint: Checkpoint = {
      ...small,
      sections: [
        {
          id: 'reading',
          titleAz: 'Oxu',
          exerciseIds: ['ex-a1-01-024', 'ex-a1-01-035', 'ex-a1-01-023'],
          minutes: 5,
        },
      ],
    };
    const steps = buildSteps(
      checkpoint,
      exercises,
      new Map([[story.id, story]]),
      new Map([[dialogue.id, dialogue]]),
    );
    const types = steps.map((step) => step.type);
    expect(types.filter((type) => type === 'story-page')).toHaveLength(story.pages.length);
    expect(types.filter((type) => type === 'dialogue')).toHaveLength(1);
    const firstExercise = types.indexOf('exercise');
    expect(types.slice(0, story.pages.length).every((type) => type === 'story-page')).toBe(true);
    expect(firstExercise).toBe(story.pages.length);
    expect(steps.filter((step) => step.type === 'exercise')).toHaveLength(3 + 1 + 1);
  });
});

describe('loading a checkpoint', () => {
  it('returns nothing for a level without a checkpoint and the whole run for one with', async () => {
    holder.checkpoint = null;
    expect(await loadCheckpointRun(opened.db, stubContent(), 'A1')).toBeNull();
    const run = await loadCheckpointRun(
      opened.db,
      { ...stubContent(), checkpoint: () => Promise.resolve(small) },
      'A1',
    );
    expect(run?.id).toBe(checkpointId('A1'));
    expect(run?.city).toBe('London');
    expect(run?.exercises.map((exercise) => exercise.id)).toEqual([
      'ex-a1-01-001',
      'ex-a1-01-002',
      'ex-a1-01-003',
      'ex-a1-01-034',
      'ex-a1-01-029',
    ]);
    expect(run?.stored).toBeNull();
  });
});

describe('finishing a checkpoint', () => {
  async function run() {
    const loaded = await loadCheckpointRun(
      opened.db,
      { ...stubContent(), checkpoint: () => Promise.resolve(small) },
      'A1',
    );
    if (!loaded) throw new Error('no run');
    return loaded;
  }

  function answered(score: number): { key: string; outcome: Outcome }[] {
    return [
      ...small.sections.flatMap((section) => section.exerciseIds),
      small.writingTask,
      ...small.speakingTasks,
    ].map((id) => ({
      key: id,
      outcome: {
        exerciseId: id,
        type: 'mcq-meaning',
        correct: score >= 1,
        almost: false,
        skipped: false,
        score,
        selfRated: false,
        hints: 0,
        peeks: 0,
        ms: 1000,
        tags: [],
        given: '',
      },
    }));
  }

  it('stamps the passport, pays 300 XP once and clears the saved progress when passed', async () => {
    const checkpointRun = await run();
    await opened.db.lessonState.put({
      lessonId: checkpointRun.id,
      stepIndex: 1,
      results: [],
      startedAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    const state = {
      ...startSession({
        lesson: {
          id: checkpointRun.id,
          kind: 'words',
          titleAz: 'x',
          estimatedMinutes: 10,
          steps: checkpointRun.steps,
        },
        bank: checkpointRun.bank,
        pool: { exercises: checkpointRun.exercises, sense: () => undefined, neighbours: () => [] },
        exam: true,
      }),
      history: answered(1),
    };
    const done = await finishCheckpoint({ db: opened.db, run: checkpointRun, state, now });
    expect(done.bossPassed).toBe(true);
    expect(done.xp).toBe(300);
    expect((await loadStamps(opened.db)).A1).toMatchObject({ date: '2026-12-10', score: 1 });
    expect(await opened.db.lessonState.get(checkpointRun.id)).toBeUndefined();
    const again = await finishCheckpoint({ db: opened.db, run: checkpointRun, state, now });
    expect(again.xp).toBe(0);
    expect(await opened.db.xpLedger.where('source').equals('checkpoint:A1').count()).toBe(1);
  });

  it('leaves the passport alone when the score is too low', async () => {
    const checkpointRun = await run();
    const state = {
      ...startSession({
        lesson: {
          id: checkpointRun.id,
          kind: 'words',
          titleAz: 'x',
          estimatedMinutes: 10,
          steps: checkpointRun.steps,
        },
        bank: checkpointRun.bank,
        pool: { exercises: checkpointRun.exercises, sense: () => undefined, neighbours: () => [] },
        exam: true,
      }),
      history: answered(0.2),
    };
    const done = await finishCheckpoint({ db: opened.db, run: checkpointRun, state, now });
    expect(done.bossPassed).toBe(false);
    expect(done.xp).toBe(0);
    expect(await loadStamps(opened.db)).toEqual({});
  });
});

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <ShortcutHost />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/checkpoint/:level" element={<CheckpointRoute />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('the checkpoint page', () => {
  it('explains the checkpoint, lists its parts and starts the first question', async () => {
    const user = mount('/checkpoint/a1');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'A1 səviyyə yoxlaması' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Təxminən 16 dəqiqə/)).toBeInTheDocument();
    expect(screen.getByText('Söz ehtiyatı')).toBeInTheDocument();
    expect(
      screen.getByText(/ən azı 70 faiz, hər yoxlanan bölmədə isə ən azı 60 faiz/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yoxlamaya başla' }));
    expect(await screen.findAllByRole('radio')).not.toHaveLength(0);
  });

  it('resumes where the learner stopped', async () => {
    await opened.db.lessonState.put({
      lessonId: checkpointId('A1'),
      stepIndex: 0,
      results: [],
      startedAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    mount('/checkpoint/a1');
    expect(
      await screen.findByRole('button', { name: 'Qaldığın yerdən davam et' }),
    ).toBeInTheDocument();
  });

  it('says so when the level has no checkpoint or does not exist', async () => {
    holder.checkpoint = null;
    mount('/checkpoint/a1');
    expect(await screen.findByText('Bu səviyyənin yoxlaması hələ hazır deyil')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pasporta qayıt' })).toHaveAttribute(
      'href',
      '/passport',
    );
  });

  it('keeps ids of the checkpoint exercises that exist in the golden unit', () => {
    for (const id of [
      ...small.sections.flatMap((section) => section.exerciseIds),
      small.writingTask,
      ...small.speakingTasks,
    ]) {
      expect(ids).toContain(id);
    }
  });
});
