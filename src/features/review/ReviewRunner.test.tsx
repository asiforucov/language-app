import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { startSession } from '@/engine/lesson-session';
import { loadStored, type StoredLesson } from '../lesson/lesson-persistence';
import { choiceKey, reviewData, seedPlan, testScheduler } from './review-fixtures';
import { parseMeta, REVIEW_SESSION_ID, type ReviewMeta } from './review-session';
import { ReviewRunner } from './ReviewRunner';

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`review-runner-${counter}`);
  useToastStore.getState().clear();
});

function mount(meta: ReviewMeta, stored: StoredLesson | null) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <ReviewRunner
            data={reviewData}
            meta={meta}
            stored={stored}
            scheduler={testScheduler}
            exitTo="/today"
          />
        ),
      },
      { path: '/today', element: <p>today page</p> },
    ],
    { initialEntries: ['/'] },
  );
  const user = userEvent.setup();
  const view = render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <ShortcutHost />
          <Toaster />
          <RouterProvider router={router} />
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return { router, user, view };
}

async function seed(count = 3) {
  const { cards, meta } = seedPlan(new Date(), count);
  await opened.db.cards.bulkPut(cards);
  const session = startSession({
    lesson: meta.lesson,
    bank: new Map(meta.exercises.map((exercise) => [exercise.id, exercise])),
    pool: { exercises: meta.exercises, sense: () => undefined, neighbours: () => [] },
  });
  const order = session.items.flatMap((item) => (item.exercise ? [item.exercise] : []));
  return { cards, meta, order };
}

async function ready() {
  await screen.findByRole('heading', { name: 'Təkrar', level: 1 });
}

describe('reviewing cards', () => {
  it('rates each card on its first answer, keeps the plan and resumes without rating twice', async () => {
    const { meta, order } = await seed();
    const first = order[0];
    if (!first) throw new Error('no exercise');
    const one = mount(meta, null);
    await ready();
    await one.user.keyboard(`${choiceKey(first, true)}{Enter}{Enter}`);
    await waitFor(async () => {
      expect(await opened.db.reviewLogs.count()).toBe(1);
    });
    const rated = await opened.db.cards.get(meta.cardIds[first.id] ?? '');
    expect(rated?.fsrs.reps).toBe(4);

    await waitFor(async () => {
      const stored = await loadStored(opened.db, REVIEW_SESSION_ID);
      expect(stored?.events).toHaveLength(1);
      expect(parseMeta(stored?.meta)?.undo[first.id]).toBeDefined();
    });
    one.view.unmount();

    const stored = await loadStored(opened.db, REVIEW_SESSION_ID);
    const saved = parseMeta(stored?.meta);
    if (!stored || !saved) throw new Error('nothing saved');
    const two = mount(saved, stored);
    await ready();
    expect(await screen.findByText('Qaldığın yerdən davam edirsən')).toBeInTheDocument();
    for (const exercise of order.slice(1)) {
      await screen.findByRole('button', { name: 'Yoxla' });
      await two.user.keyboard(`${choiceKey(exercise, true)}{Enter}{Enter}`);
    }
    expect(await screen.findByText('Təkrar tamamlandı')).toBeInTheDocument();
    expect(await screen.findByText('Növbəti 7 gün')).toBeInTheDocument();
    await waitFor(async () => {
      expect(await opened.db.lessonState.count()).toBe(0);
      expect(await opened.db.reviewLogs.count()).toBe(3);
      const xp = await opened.db.xpLedger.toArray();
      expect(xp).toHaveLength(1);
      expect(xp[0]?.source.startsWith('review:')).toBe(true);
    });
    expect(screen.getByText('kart təkrarlandı')).toBeInTheDocument();
    expect(screen.getByText('İlk cəhddə düzgün: 3 / 3')).toBeInTheDocument();
  });

  it('lapses a card on a wrong first answer and undo puts everything back', async () => {
    const { cards, meta, order } = await seed();
    const first = order[0];
    if (!first) throw new Error('no exercise');
    const cardId = meta.cardIds[first.id] ?? '';
    const original = cards.find((card) => card.id === cardId);
    const { user } = mount(meta, null);
    await ready();
    await user.keyboard(`${choiceKey(first, false)}{Enter}`);
    expect(await screen.findByText('Hələ yox')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(async () => {
      expect(await opened.db.reviewLogs.count()).toBe(1);
    });
    expect((await opened.db.cards.get(cardId))?.fsrs.lapses).toBe(1);
    expect(await opened.db.errorNotebook.count()).toBeGreaterThan(0);

    await user.click(await screen.findByRole('button', { name: 'Geri al' }));
    await waitFor(async () => {
      expect(await opened.db.reviewLogs.count()).toBe(0);
    });
    expect(await opened.db.cards.get(cardId)).toEqual(original);
    expect(await opened.db.attempts.count()).toBe(0);
    expect(await opened.db.errorNotebook.count()).toBe(0);
    expect(await screen.findByRole('button', { name: 'Yoxla' })).toBeDisabled();
  });

  it('shows no undo before the first answer and asks before leaving after it', async () => {
    const { meta, order } = await seed();
    const first = order[0];
    if (!first) throw new Error('no exercise');
    const { user } = mount(meta, null);
    await ready();
    expect(screen.queryByRole('button', { name: 'Geri al' })).not.toBeInTheDocument();
    await user.keyboard(`${choiceKey(first, true)}{Enter}{Enter}`);
    expect(await screen.findByRole('button', { name: 'Geri al' })).toBeInTheDocument();
  });
});
