import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { DEFAULT_PREFS, useUiStore } from '@/app/ui-store';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { loadSettings } from '@/data/settings';
import { loadPlacementSession } from './onboarding-data';
import { Component } from './welcome.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { realPlacementBank } = await import('./placement-bank');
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
        ]),
      placement: () => Promise.resolve(realPlacementBank()),
    },
  };
});

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`welcome-${counter}`);
  useToastStore.getState().clear();
  useUiStore.setState({ ...DEFAULT_PREFS });
});

function mount(path = '/welcome') {
  const router = createMemoryRouter(
    [
      { path: '/welcome/*', element: <Component /> },
      { path: '/learn/:lessonId', element: <p>lesson page</p> },
    ],
    { initialEntries: [path] },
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

async function heading(name: string) {
  expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
}

describe('onboarding from zero', () => {
  it('asks one question per screen, saves the answers and lands on the first lesson of the first unit', async () => {
    const { user, router } = mount();
    await heading('Xoş gəldin');
    await user.click(screen.getByRole('button', { name: 'Başla' }));

    await heading('Adın nədir?');
    await user.type(screen.getByRole('textbox', { name: 'Adın' }), 'Aysel');
    await user.click(screen.getByRole('button', { name: 'Davam et' }));

    await heading('Hansı tələffüzü dinləmək istəyirsən?');
    await user.click(screen.getByRole('radio', { name: /Britaniya/ }));
    expect(useUiStore.getState().accent).toBe('uk');
    await user.click(screen.getByRole('button', { name: 'Davam et' }));

    await heading('Gündə nə qədər öyrənmək istəyirsən?');
    await user.click(screen.getByRole('radio', { name: /45 dəqiqə/ }));
    await user.click(screen.getByRole('button', { name: 'Davam et' }));

    await heading('Nə üçün öyrənirsən?');
    expect(screen.getByRole('button', { name: 'Danışmaq' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Təhsil' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Təhsil' }));
    await user.click(screen.getByRole('button', { name: 'Davam et' }));

    await heading('Nə ilə maraqlanırsan?');
    await user.click(screen.getByRole('button', { name: 'Yemək' }));
    await user.click(screen.getByRole('button', { name: 'Davam et' }));

    await heading('Haradan başlayaq?');
    expect(screen.getByRole('radio', { name: /Sıfırdan başla/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Davam et' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/learn/l-a0-01-1');
    });
    const profile = await opened.db.profile.get('me');
    expect(profile).toMatchObject({
      name: 'Aysel',
      startLevel: 'A0',
      startUnitId: 'u-a0-01',
      dailyMinutes: 45,
      onboardingDone: true,
    });
    expect(profile?.goals).toContain('study');
    expect(profile?.interests).toContain('food');
    expect(profile?.levelCheck).toBeUndefined();
    expect((await loadSettings(opened.db)).dailyMinutes).toBe(45);
    expect(await opened.db.settings.get('onboardingDraft')).toBeUndefined();
  });

  it('remembers the answers after a reload and returns to the same step', async () => {
    const first = mount('/welcome/name');
    await first.user.type(await screen.findByRole('textbox', { name: 'Adın' }), 'Rauf');
    await waitFor(async () => {
      expect((await opened.db.settings.get('onboardingDraft'))?.value).toMatchObject({
        name: 'Rauf',
      });
    });
    first.view.unmount();
    mount('/welcome/name');
    expect(await screen.findByRole('textbox', { name: 'Adın' })).toHaveValue('Rauf');
  });

  it('goes back one step with the back button and has no back button on the first screen', async () => {
    const { user } = mount();
    await heading('Xoş gəldin');
    expect(screen.queryByRole('button', { name: 'Geri' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    await heading('Adın nədir?');
    await user.click(screen.getByRole('button', { name: 'Geri' }));
    await heading('Xoş gəldin');
  });

  it('is never a dead end: the study time is optional and every step has a way forward', async () => {
    const { user } = mount('/welcome/goal');
    await heading('Gündə nə qədər öyrənmək istəyirsən?');
    expect(screen.getByLabelText('Adətən nə vaxt öyrənirsən?')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Davam et' }));
    await heading('Nə üçün öyrənirsən?');
  });
});

describe('onboarding with the level check', () => {
  async function toPlacement() {
    const view = mount('/welcome/level');
    await heading('Haradan başlayaq?');
    await view.user.click(screen.getByRole('radio', { name: /Səviyyəmi yoxla/ }));
    await view.user.click(screen.getByRole('button', { name: 'Davam et' }));
    await screen.findByRole('progressbar', { name: 'Yoxlamanın gedişi' });
    return view;
  }

  it('a learner who knows nothing is placed at A0 after a few answers and can start there', async () => {
    const { user, router } = await toPlacement();
    for (let answered = 0; answered < 5; answered += 1) {
      await waitFor(() => {
        expect(screen.getByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
          'aria-valuenow',
          String(answered),
        );
      });
      await user.keyboard('b');
    }
    expect(await screen.findByRole('heading', { level: 1, name: 'Nəticə' })).toBeInTheDocument();
    expect(screen.getByText('A0')).toBeInTheDocument();
    expect(screen.getByText('Təxmini səviyyən')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bu bölmədən başla' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/learn/l-a0-01-1');
    });
    expect((await opened.db.profile.get('me'))?.startUnitId).toBe('u-a0-01');
    expect((await opened.db.profile.get('me'))?.levelCheck).toMatchObject({ level: 'A0' });
    expect(await loadPlacementSession(opened.db)).toBeNull();
  });

  it('keeps the answers when the learner leaves and continues from the same place', async () => {
    const first = await toPlacement();
    await first.user.keyboard('b');
    await waitFor(async () => {
      expect((await loadPlacementSession(opened.db))?.answers).toHaveLength(1);
    });
    await first.user.click(screen.getByRole('button', { name: 'Bağla' }));
    expect(
      await screen.findByRole('dialog', { name: 'Yoxlamanı dayandırırsan?' }),
    ).toBeInTheDocument();
    await first.user.click(screen.getByRole('button', { name: 'Yoxlamada qal' }));
    first.view.unmount();

    mount('/welcome/placement');
    expect(await screen.findByRole('progressbar', { name: 'Yoxlamanın gedişi' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
  });

  it('sends the learner back to the level step when there is no test to show a result for', async () => {
    const { router } = mount('/welcome/result');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/welcome/level');
    });
  });
});
