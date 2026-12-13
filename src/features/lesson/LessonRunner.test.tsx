import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { DbProvider } from '@/data/db-context';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import type { Lesson } from '@/data/schemas';
import { goldenContext } from '@/test/golden';
import { LessonRunner } from './LessonRunner';

const ctx = goldenContext();
const real = ctx.unit.lessons[1];
if (!real) throw new Error('golden unit has no second lesson');

const lesson: Lesson = {
  ...real,
  id: 'l-a1-01-2',
  steps: [
    { type: 'intro-word', itemId: 'w-colleague#1' },
    { type: 'exercise', exerciseId: 'ex-a1-01-001' },
    { type: 'exercise', exerciseId: 'ex-a1-01-003' },
    { type: 'exercise', exerciseId: 'ex-a1-01-007' },
  ],
};

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`runner-test-${counter}`);
  useToastStore.getState().clear();
});

function mount(custom: Lesson = lesson) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <LessonRunner env={{ ctx, lesson: custom }} exitTo="/unit/u-a1-01" /> },
      { path: '/unit/:unitId', element: <p>unit page</p> },
      { path: '/learn/:lessonId', element: <p>next lesson</p> },
    ],
    { initialEntries: ['/'] },
  );
  const player = createRecordingPlayer();
  const user = userEvent.setup();
  const view = render(
    <DbProvider value={opened}>
      <AudioProvider player={player}>
        <TooltipProvider>
          <ShortcutHost />
          <Toaster />
          <RouterProvider router={router} />
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return { router, player, user, view };
}

async function ready(title = lesson.titleAz) {
  await screen.findByRole('heading', { name: title, level: 1 });
}

describe('playing a lesson', () => {
  it('can be finished with the keyboard only and saves what happened', async () => {
    const { user } = mount();
    await ready();
    expect(screen.getByText('Yeni söz')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Düzgün mənanı seç')).toBeInTheDocument();
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Düzdür')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('İngiliscəsini seç')).toBeInTheDocument();
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Boşluğa uyğun sözü seç')).toBeInTheDocument();
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Dərs tamamlandı')).toBeInTheDocument();
    await waitFor(async () => {
      expect(await opened.db.attempts.count()).toBe(3);
      expect(await opened.db.lessonState.count()).toBe(0);
      expect((await opened.db.unitProgress.get('u-a1-01'))?.lessonsDone).toContain('l-a1-01-2');
      expect(await opened.db.xpLedger.count()).toBeGreaterThan(0);
      const day = (await opened.db.activity.toArray())[0];
      expect(day?.minutes ?? 0).toBeGreaterThan(0);
    });
  });

  it('brings a missed item back later in a different format', async () => {
    const { user } = mount();
    await ready();
    await user.click(screen.getByRole('button', { name: 'Davam et' }));
    await user.click(await screen.findByRole('radio', { name: /dost/ }));
    await user.click(screen.getByRole('button', { name: 'Yoxla' }));
    expect(await screen.findByText('Hələ yox')).toBeInTheDocument();
    expect(screen.getByText('Bunu bir azdan başqa şəkildə yenə görəcəksən.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Növbəti' }));
    expect(screen.getByText('3/5')).toBeInTheDocument();
    await waitFor(async () => {
      expect(await opened.db.errorNotebook.count()).toBeGreaterThan(0);
    });
  });

  it('records hints and refuses to check an empty answer', async () => {
    const { user } = mount();
    await ready();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('button', { name: 'Yoxla' })).toBeDisabled();
    await user.keyboard('h');
    expect(
      screen.getAllByRole('radio').filter((radio) => radio.hasAttribute('disabled')),
    ).toHaveLength(1);
    await user.keyboard('1{Enter}{Enter}');
    await waitFor(async () => {
      const attempts = await opened.db.attempts.toArray();
      expect(attempts[0]?.hintsUsed).toBe(1);
    });
  });

  it('asks before leaving after progress and goes back when confirmed', async () => {
    const { user, router } = mount();
    await ready();
    await user.click(screen.getByRole('button', { name: 'Davam et' }));
    await user.click(screen.getByRole('button', { name: 'Bağla' }));
    expect(await screen.findByRole('dialog', { name: 'Dərsdən çıxırsan?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dərsdə qal' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Bağla' }));
    await user.click(await screen.findByRole('button', { name: 'Dərsdən çıx' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/unit/u-a1-01');
    });
  });

  it('leaves at once when nothing has been done yet', async () => {
    const { user, router } = mount();
    await ready();
    await user.click(screen.getByRole('button', { name: 'Bağla' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/unit/u-a1-01');
    });
  });

  it('resumes at the step where the learner stopped', async () => {
    const first = mount();
    await ready();
    await first.user.click(screen.getByRole('button', { name: 'Davam et' }));
    await screen.findByText('Düzgün mənanı seç');
    await waitFor(async () => {
      expect(await opened.db.lessonState.count()).toBe(1);
    });
    first.view.unmount();
    mount();
    expect(await screen.findByText('Düzgün mənanı seç')).toBeInTheDocument();
    expect(screen.queryByText('Yeni söz')).not.toBeInTheDocument();
    expect(await screen.findByText('Qaldığın yerdən davam edirsən')).toBeInTheDocument();
  });

  it('starts over when the stored progress no longer fits the lesson', async () => {
    await opened.db.lessonState.put({
      lessonId: lesson.id,
      unitId: 'u-a1-01',
      stepIndex: 2,
      results: [{ stepIndex: 0, event: { kind: 'teach', key: 'gone' } }],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    mount();
    await ready();
    expect(screen.getByText('Yeni söz')).toBeInTheDocument();
  });

  it('plays the prompt with Space and switches the accent with A', async () => {
    const { user, player } = mount();
    await ready();
    await user.keyboard('{Enter}');
    await screen.findByText('Düzgün mənanı seç');
    await act(async () => {
      await user.keyboard(' ');
    });
    expect(player.calls.at(-1)).toMatchObject({ text: 'colleague', accent: 'us', speed: 1 });
    await user.keyboard('a');
    await user.keyboard(' ');
    expect(player.calls.at(-1)).toMatchObject({ text: 'colleague', accent: 'uk' });
    await user.keyboard('{Shift>} {/Shift}');
    expect(player.calls.at(-1)).toMatchObject({ speed: 0.8 });
  });

  it('asks the learner to look first: the footer button reveals the discovery answer, then continues', async () => {
    const grammar: Lesson = {
      ...real,
      id: 'l-a1-01-3',
      titleAz: 'Qrammatika',
      steps: [
        { type: 'intro-grammar', grammarId: 'g-a1-be-present', part: 'discovery' },
        { type: 'exercise', exerciseId: 'ex-a1-01-007' },
      ],
    };
    const { user } = mount(grammar);
    await ready('Qrammatika');
    expect(screen.queryByRole('button', { name: 'Davam et' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cavabı göstər' }));
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Davam et' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Boşluğa uyğun sözü seç')).toBeInTheDocument();
  });

  it('shows the next lesson button on the summary', async () => {
    const { user, router } = mount();
    await ready();
    await user.keyboard('{Enter}');
    for (const choice of ['1', '1', '1']) {
      await screen.findByRole('button', { name: 'Yoxla' });
      await user.keyboard(`${choice}{Enter}{Enter}`);
    }
    const next = await screen.findByRole('button', { name: 'Növbəti dərs' });
    await waitFor(() => {
      expect(next).toBeEnabled();
    });
    await user.click(next);
    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/learn\/l-a1-01-3$/);
    });
  });
});
