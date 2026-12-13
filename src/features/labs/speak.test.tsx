import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { createItemCards } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { buildPractice } from './builders';
import { loadLabTexts } from './lab-data';
import { Component as Practice } from './practice.route';
import { applyChunkRating, ratingOfScore } from './speak-cards';
import { Component as Speak } from './speak.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const golden = goldenContext();
const unit = golden.unit;
const now = new Date('2026-12-10T10:00:00Z');

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`speak-${counter}`);
});

async function finishUnit() {
  await opened.db.unitProgress.put({
    unitId: unit.id,
    lessonsDone: unit.lessons.map((lesson) => lesson.id),
    unlocked: true,
    completedAt: now.toISOString(),
  });
}

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <ShortcutHost />
          <Toaster />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/lab/speak" element={<Speak />} />
              <Route path="/practice/:lab/:tool" element={<Practice />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('rating from a self-assessment', () => {
  it('maps a score of the four-step scale back to the rating', () => {
    expect([0, 1 / 3, 2 / 3, 1].map(ratingOfScore)).toEqual([1, 2, 3, 4]);
  });
});

describe('role-play ratings and chunk cards', () => {
  it('reviews the recall card of a linked chunk and ignores items that are not chunks', async () => {
    const cards = createItemCards('ch-hi-im', 'chunk', 'A1', now);
    await opened.db.cards.bulkAdd(cards);
    const before = cards.find((card) => card.cardKind === 'recall');
    expect(await applyChunkRating(opened.db, ['ch-hi-im', 'w-door#1', 'ch-no-cards'], 4, now)).toBe(
      1,
    );
    const after = await opened.db.cards.get(before?.id ?? '');
    expect(after?.fsrs.reps).toBe(1);
    expect(await opened.db.reviewLogs.count()).toBe(1);
  });
});

describe('speaking practice builders', () => {
  it('serve nothing when no dialogue, chunk or talk is available', () => {
    const empty = {
      level: 'A1' as const,
      sentences: [],
      words: [],
      chunks: [],
      dialogues: [],
      pool: [],
      pairSets: [],
    };
    expect(buildPractice('speak', 'roleplay', null, empty, 's')?.exercises).toEqual([]);
    expect(buildPractice('speak', 'say', null, empty, 's')?.exercises).toEqual([]);
    expect(buildPractice('speak', 'talk', null, empty, 's')?.exercises).toEqual([]);
    expect(buildPractice('speak', 'nothing', null, empty, 's')).toBeNull();
  });

  it('build a role-play of the chosen dialogue with the learner lines and their chunks', async () => {
    await finishUnit();
    const texts = await loadLabTexts(
      opened.db,
      (await import('@/test/content-stub')).stubContent(),
    );
    const built = buildPractice('speak', 'roleplay', 'dl-a1-01-2', texts, 'seed');
    const exercise = built?.exercises[0];
    if (exercise?.type !== 'shadow') throw new Error('expected a shadow exercise');
    const dialogue = golden.dialogues.find((entry) => entry.id === 'dl-a1-01-2');
    const mine = dialogue?.lines.filter((line) => line.speaker === 'kamran') ?? [];
    expect(exercise.lineIds).toEqual(mine.map((line) => line.id));
    expect(exercise.targets).toContain('ch-im-fine-thanks');
    expect(built?.steps?.map((step) => step.type)).toEqual(['dialogue', 'exercise']);
    expect(built?.steps?.[0]).toMatchObject({ mode: 'roleplay', dialogueId: 'dl-a1-01-2' });
  });

  it('turn chunks into say-before-you-see items with the reveal flag', async () => {
    await finishUnit();
    const texts = await loadLabTexts(
      opened.db,
      (await import('@/test/content-stub')).stubContent(),
    );
    const built = buildPractice('speak', 'say', null, texts, 'seed');
    expect(built?.exercises.length).toBeGreaterThan(0);
    for (const exercise of built?.exercises ?? []) {
      if (exercise.type !== 'speak-aloud') throw new Error('expected speak-aloud');
      expect(exercise.reveal).toBe(true);
      expect(exercise.chunkIds?.[0]).toMatch(/^ch-/);
    }
  });
});

describe('the speaking studio', () => {
  it('holds every tool back until a unit has been worked through', async () => {
    mount('/lab/speak');
    expect(await screen.findByRole('heading', { level: 2, name: 'Rol oyunu' })).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: 'Başla' })).toEqual([]);
    expect(
      screen.getAllByText('Bir neçə dərs bitirəndən sonra bura material gələcək.').length,
    ).toBeGreaterThan(2);
  });

  it('links the role-play and the other tools after a finished unit', async () => {
    await finishUnit();
    mount('/lab/speak');
    await waitFor(() => {
      expect(screen.getAllByRole('link', { name: 'Başla' }).length).toBeGreaterThanOrEqual(3);
    });
    const hrefs = screen
      .getAllByRole('link', { name: 'Başla' })
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toContain('/practice/speak/roleplay?kind=dl-a1-01-1');
    expect(hrefs).toContain('/practice/speak/say');
    expect(hrefs).toContain('/practice/speak/shadow?kind=dl-a1-01-1');
  });

  it('plays a role-play: the dialogue step first, then the rating of your own lines', async () => {
    await finishUnit();
    await opened.db.cards.bulkAdd(createItemCards('ch-im-fine-thanks', 'chunk', 'A1', now));
    const user = mount('/practice/speak/roleplay?kind=dl-a1-01-2');
    expect(
      await screen.findByText('Hissələri düzgün sıraya düz', { exact: false }).catch(() => null),
    ).toBeNull();
    const next = await screen.findByRole('button', { name: /Davam et|Növbəti/ });
    await user.click(next);
    expect(await screen.findByText('Dinlə və dərhal təkrarla')).toBeInTheDocument();
  });
});
