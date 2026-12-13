import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { ErrorNotebookRow, Exercise } from '@/data/schemas';
import { goldenContext } from '@/test/golden';
import { choiceKey, reviewData } from '../review/review-fixtures';
import { Component as Errors } from './errors.route';
import { FixitRunner } from './FixitRunner';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const unit = goldenContext().unit;
const now = new Date();

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`errors-ui-${counter}`);
  useToastStore.getState().clear();
});

function wrong(
  tag: ErrorNotebookRow['tag'],
  index: number,
  overrides: Partial<ErrorNotebookRow> = {},
): ErrorNotebookRow {
  return {
    tag,
    ts: new Date(now.getTime() - index * 3_600_000).toISOString(),
    exerciseId: `ex-${tag}-${index}`,
    given: `wrong ${tag} ${index}`,
    expected: `right ${tag} ${index}`,
    resolved: 0,
    ...overrides,
  };
}

function mountNotebook() {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <Toaster />
        <MemoryRouter initialEntries={['/errors']}>
          <Routes>
            <Route path="/errors" element={<Errors />} />
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('the mistake notebook', () => {
  it('invites the learner back when nothing has gone wrong yet', async () => {
    mountNotebook();
    expect(await screen.findByRole('heading', { name: 'Səhv dəftəri boşdur' })).toBeInTheDocument();
  });

  it('puts the most frequent mistake first with its counts and trend', async () => {
    await opened.db.errorNotebook.bulkAdd([
      wrong('plural', 1),
      wrong('article', 1),
      wrong('article', 2),
      wrong('article', 3),
    ]);
    mountNotebook();
    const headings = await screen.findAllByRole('heading', { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Artikl: a, an, the',
      'Cəm forması',
    ]);
    expect(screen.getByText('3 səhv')).toBeInTheDocument();
    expect(screen.getAllByText(/Bu həftə 3, keçən həftə 0/)).toHaveLength(1);
    expect(screen.getAllByText('Artır').length).toBeGreaterThan(0);
  });

  it('shows what was written and the right answer, and removes one understood entry', async () => {
    await opened.db.errorNotebook.bulkAdd([wrong('article', 1), wrong('article', 2)]);
    const user = mountNotebook();
    await user.click(await screen.findByRole('button', { name: 'Nümunələrə bax' }));
    expect(screen.getByText('wrong article 1')).toBeInTheDocument();
    expect(screen.getByText('right article 1')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Anladım, çıxar' })[0] as HTMLElement);
    await waitFor(async () => {
      expect(await opened.db.errorNotebook.where('resolved').equals(1).count()).toBe(1);
    });
    expect(await screen.findByText('1 səhv')).toBeInTheDocument();
  });

  it('removes a whole topic when the learner says they understand it', async () => {
    await opened.db.errorNotebook.bulkAdd([wrong('article', 1), wrong('plural', 1)]);
    const user = mountNotebook();
    await user.click(
      await screen.findByRole('button', { name: 'Mövzunu çıxar: Artikl: a, an, the' }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Artikl: a, an, the' })).toBeNull();
    });
    expect(screen.getByRole('heading', { name: 'Cəm forması' })).toBeInTheDocument();
  });

  it('lets the learner undo removing a topic', async () => {
    await opened.db.errorNotebook.bulkAdd([wrong('article', 1), wrong('plural', 1)]);
    const user = mountNotebook();
    await user.click(
      await screen.findByRole('button', { name: 'Mövzunu çıxar: Artikl: a, an, the' }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Artikl: a, an, the' })).toBeNull();
    });
    await user.click(await screen.findByRole('button', { name: 'Geri al' }));
    expect(await screen.findByRole('heading', { name: 'Artikl: a, an, the' })).toBeInTheDocument();
    expect(await opened.db.errorNotebook.where('resolved').equals(1).count()).toBe(0);
  });

  it('offers a fix-it drill only for a topic that has exercises in the finished content', async () => {
    await opened.db.errorNotebook.bulkAdd([wrong('article', 1), wrong('article', 2)]);
    mountNotebook();
    await screen.findByRole('heading', { name: 'Artikl: a, an, the' });
    expect(screen.queryByRole('link', { name: /^Düzəlt/ })).toBeNull();
  });
});

describe('the fix-it drill', () => {
  const choices: Exercise[] = unit.exercises
    .filter((exercise) => exercise.type === 'mcq-meaning')
    .slice(0, 3)
    .map((exercise) => ({ ...exercise, errorTags: ['article' as const] }));

  function mountDrill() {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <FixitRunner exercises={choices} tag="article" data={reviewData} blockId={null} />
          ),
        },
        { path: '/errors', element: <p>notebook page</p> },
        { path: '/today', element: <p>today page</p> },
      ],
      { initialEntries: ['/'] },
    );
    const user = userEvent.setup();
    render(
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
    return { user, router };
  }

  async function seedRows() {
    await opened.db.errorNotebook.bulkAdd(
      choices.map((exercise, index) => wrong('article', index + 1, { exerciseId: exercise.id })),
    );
  }

  it('clears every mistake that is answered right at the first try', async () => {
    expect(choices.length).toBe(3);
    await seedRows();
    const { user } = mountDrill();
    for (const exercise of choices) {
      await screen.findByRole('button', { name: 'Yoxla' });
      await user.keyboard(`${choiceKey(exercise, true)}{Enter}`);
      await user.keyboard('{Enter}');
    }
    expect(await screen.findByText('Düzəliş tamamlandı')).toBeInTheDocument();
    expect(await screen.findByText('səhv düzəldildi')).toBeInTheDocument();
    expect(await screen.findByText('3', { selector: 'p' })).toBeInTheDocument();
    const rows = await opened.db.errorNotebook.toArray();
    expect(rows.every((row) => row.resolved === 1)).toBe(true);
    expect(screen.getByRole('button', { name: 'Səhv dəftərinə qayıt' })).toBeEnabled();
  });

  it('keeps a mistake open when the first answer is wrong again', async () => {
    await seedRows();
    const { user } = mountDrill();
    const first = choices[0];
    if (!first) throw new Error('no exercise');
    await screen.findByRole('button', { name: 'Yoxla' });
    await user.keyboard(`${choiceKey(first, false)}{Enter}`);
    await user.keyboard('{Enter}');
    await waitFor(async () => {
      expect((await opened.db.attempts.toArray()).filter((a) => !a.correct)).toHaveLength(1);
    });
    const rows = await opened.db.errorNotebook.toArray();
    expect(rows.filter((row) => row.resolved === 1)).toHaveLength(0);
    expect(rows.some((row) => row.exerciseId === first.id && row.resolved === 0)).toBe(true);
  });
});
