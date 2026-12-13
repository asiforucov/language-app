import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useShellStore } from '@/app/shell-store';
import { ShortcutHost } from '@/app/shortcuts';
import { DEFAULT_PREFS, useUiStore } from '@/app/ui-store';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Profile } from '@/data/schemas';
import { loadPlacementSession, savePlacementSession } from './onboarding-data';
import { Component } from './level-check.route';
import { playedSession, realPlacementBank } from './placement-bank';

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { realPlacementBank: bank } = await import('./placement-bank');
  const unit = (id: string, level: string, titleAz: string) => ({
    id,
    level,
    order: Number(id.slice(-2)),
    titleAz,
    titleEn: titleAz,
    canDoAz: '',
    canDoEn: '',
    themes: [],
    estimatedMinutes: 240,
    wordCount: 20,
    chunkCount: 10,
    exerciseCount: 30,
    hasStory: true,
  });
  return {
    ...actual,
    content: {
      ...actual.content,
      unitSummaries: () =>
        Promise.resolve([
          unit('u-a0-01', 'A0', 'Səslər və hərflər 1'),
          unit('u-a0-02', 'A0', 'Səslər və hərflər 2'),
          unit('u-a1-01', 'A1', 'Salam, mən Kamranam'),
          unit('u-a1-02', 'A1', 'Mənim ailəm'),
          unit('u-a1-03', 'A1', 'Şəhərdə'),
        ]),
      placement: () => Promise.resolve(bank()),
    },
  };
});

const NOW = '2026-12-01T10:00:00.000Z';
const bank = realPlacementBank();
let opened: OpenedDatabase;
let counter = 0;

function profile(patch: Partial<Profile> = {}): Profile {
  return {
    id: 'me',
    createdAt: NOW,
    startLevel: 'A0',
    startUnitId: 'u-a0-01',
    goals: ['speaking'],
    interests: ['music'],
    dailyMinutes: 60,
    onboardingDone: true,
    ...patch,
  };
}

async function finish(...unitIds: string[]) {
  for (const unitId of unitIds) {
    await opened.db.unitProgress.put({
      unitId,
      lessonsDone: [`l-${unitId.slice(2)}-1`],
      unlocked: true,
      completedAt: NOW,
    });
  }
}

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`level-check-route-${counter}`);
  await opened.db.profile.put(profile());
  useToastStore.getState().clear();
  useUiStore.setState({ ...DEFAULT_PREFS });
  useShellStore.setState({ level: 'A1' });
});

function mount(path = '/level-check') {
  const router = createMemoryRouter(
    [
      { path: '/level-check/*', element: <Component /> },
      { path: '/settings/learning', element: <p>settings page</p> },
      { path: '/today', element: <p>today page</p> },
      { path: '/welcome', element: <p>welcome page</p> },
    ],
    { initialEntries: [path] },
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
  return { router, user };
}

async function heading(name: string) {
  expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
}

describe('the level check from settings', () => {
  it('sends a learner who has not finished onboarding to the welcome screen', async () => {
    await opened.db.profile.clear();
    const { router } = mount();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/welcome');
    });
  });

  it('shows the current level, says nothing is deleted and starts the questions', async () => {
    const { user, router } = mount();
    await heading('Səviyyəni yoxla');
    expect(screen.getByText('İndiki səviyyən')).toBeInTheDocument();
    expect(screen.getByText('A1')).toBeInTheDocument();
    expect(screen.getByText(/Heç nə silinmir\. Bölmələrin, kartların və xalların/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Yoxlamaya başla' }));
    expect(
      await screen.findByRole('progressbar', { name: 'Yoxlamanın gedişi' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/level-check/test');
    await waitFor(async () => {
      expect(await loadPlacementSession(opened.db)).not.toBeNull();
    });
  });

  it('goes back to the settings from the first screen', async () => {
    const { user, router } = mount();
    await heading('Səviyyəni yoxla');
    await user.click(screen.getByRole('button', { name: 'Geri' }));
    expect(router.state.location.pathname).toBe('/settings/learning');
  });

  it('continues an unfinished check from the same question', async () => {
    const played = playedSession(bank, false);
    await savePlacementSession(opened.db, { ...played, answers: played.answers.slice(0, 1) });
    const { user } = mount();
    await heading('Səviyyəni yoxla');
    await user.click(screen.getByRole('button', { name: 'Davam et' }));
    expect(await screen.findByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
  });

  it('starts over when the saved check was already finished', async () => {
    await savePlacementSession(opened.db, playedSession(bank, false));
    const { user } = mount();
    await heading('Səviyyəni yoxla');
    await user.click(screen.getByRole('button', { name: 'Yoxlamaya başla' }));
    expect(await screen.findByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
  });

  it('stops at the result by itself when the questions run out', async () => {
    const { user, router } = mount();
    await heading('Səviyyəni yoxla');
    await user.click(screen.getByRole('button', { name: 'Yoxlamaya başla' }));
    for (let answered = 0; answered < 5; answered += 1) {
      await waitFor(() => {
        expect(screen.getByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
          'aria-valuenow',
          String(answered),
        );
      });
      await user.keyboard('b');
    }
    await heading('Nəticə');
    expect(router.state.location.pathname).toBe('/level-check/result');
  });
});

describe('the result of a level check', () => {
  async function toResult(known: boolean, patch: Partial<Profile> = {}) {
    await opened.db.profile.put(profile(patch));
    await savePlacementSession(opened.db, playedSession(bank, known));
    const view = mount('/level-check/result');
    await heading('Nəticə');
    return view;
  }

  it('moves a learner whose English has grown to the closest ready unit and keeps all progress', async () => {
    await finish('u-a0-01');
    const before = await opened.db.unitProgress.toArray();
    const { user, router } = await toResult(true);
    expect(screen.getByText('A2')).toBeInTheDocument();
    expect(screen.getByText(/Səni «Şəhərdə» bölməsinə keçiririk/)).toBeInTheDocument();
    expect(screen.getByText(/Bitirdiyin bölmələr olduğu kimi qalır/)).toBeInTheDocument();
    expect(screen.getByText(/A2 səviyyəsindən yuxarı sual hələ yoxdur/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Hansı bölmədən davam edək?' })).toHaveTextContent(
      'A1 Şəhərdə',
    );
    await user.click(screen.getByRole('button', { name: 'Bu bölməyə keç' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/today');
    });
    expect(await opened.db.profile.get('me')).toMatchObject({
      startUnitId: 'u-a1-03',
      startLevel: 'A1',
      levelCheck: { level: 'A2' },
    });
    expect(await opened.db.unitProgress.toArray()).toEqual(before);
    expect(await loadPlacementSession(opened.db)).toBeNull();
    expect(await screen.findByText('Yeni yerin: «Şəhərdə».')).toBeInTheDocument();
  });

  it('keeps the place of a learner who scores below it and says why', async () => {
    await finish('u-a0-01', 'u-a0-02');
    const { user, router } = await toResult(false, { startUnitId: 'u-a1-01', startLevel: 'A1' });
    expect(screen.getByText('A0')).toBeInTheDocument();
    expect(screen.getByText(/Olduğun yerdən davam edirsən/)).toBeInTheDocument();
    expect(screen.getByText(/Qısa yoxlama hər şeyi göstərmir/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yerimdə qal' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/today');
    });
    expect(await opened.db.profile.get('me')).toMatchObject({
      startUnitId: 'u-a1-01',
      startLevel: 'A1',
      levelCheck: { level: 'A0' },
    });
    expect(await screen.findByText('Yoxlama yadda saxlandı.')).toBeInTheDocument();
  });

  it('asks before going back, says nothing is deleted and does nothing when the learner declines', async () => {
    await finish('u-a0-01', 'u-a0-02');
    const { user, router } = await toResult(false, { startUnitId: 'u-a1-01', startLevel: 'A1' });
    await user.click(screen.getByRole('combobox', { name: 'Hansı bölmədən davam edək?' }));
    await user.click(await screen.findByRole('option', { name: 'A0 Səslər və hərflər 2' }));
    expect(screen.getByText(/«Səslər və hərflər 2» bölməsinə qayıdırsan/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Geri qayıt' }));

    const dialog = await screen.findByRole('dialog', { name: 'Geri qayıdırsan?' });
    expect(within(dialog).getByText(/Heç nə silinmir: bitirdiyin bölmələr/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'İmtina et' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect((await opened.db.profile.get('me'))?.startUnitId).toBe('u-a1-01');
    expect(router.state.location.pathname).toBe('/level-check/result');

    await user.click(screen.getByRole('button', { name: 'Geri qayıt' }));
    const again = await screen.findByRole('dialog', { name: 'Geri qayıdırsan?' });
    await user.click(within(again).getByRole('button', { name: 'Geri qayıt' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/today');
    });
    expect(await opened.db.profile.get('me')).toMatchObject({
      startUnitId: 'u-a0-02',
      startLevel: 'A0',
      levelCheck: { level: 'A0' },
    });
    expect(await opened.db.unitProgress.count()).toBe(2);
  });

  it('starts a fresh check when the learner retakes it and returns to the first screen with the arrow', async () => {
    const { user, router } = await toResult(true);
    await user.click(screen.getByRole('button', { name: 'Yoxlamanı təkrarla' }));
    expect(await screen.findByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
    expect(router.state.location.pathname).toBe('/level-check/test');
  });

  it('forgets the unit chosen on an earlier result when a new check is started', async () => {
    await finish('u-a0-01', 'u-a0-02');
    const { user } = await toResult(false, { startUnitId: 'u-a1-01', startLevel: 'A1' });
    const select = () => screen.getByRole('combobox', { name: 'Hansı bölmədən davam edək?' });
    await user.click(select());
    await user.click(await screen.findByRole('option', { name: 'A0 Səslər və hərflər 2' }));
    expect(select()).toHaveTextContent('A0 Səslər və hərflər 2');
    await user.click(screen.getByRole('button', { name: 'Geri' }));
    await user.click(await screen.findByRole('button', { name: 'Yoxlamaya başla' }));
    for (let answered = 0; answered < 5; answered += 1) {
      await waitFor(() => {
        expect(screen.getByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
          'aria-valuenow',
          String(answered),
        );
      });
      await user.keyboard('b');
    }
    await heading('Nəticə');
    expect(select()).toHaveTextContent('A1 Salam, mən Kamranam');
  });

  it('sends a visit to the result without a check back to the first screen', async () => {
    const { router } = mount('/level-check/result');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/level-check');
    });
  });
});
