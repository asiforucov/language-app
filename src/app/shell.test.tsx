import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DbProvider } from '@/data/db-context';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { useShortcutStore } from './shortcuts';
import { useShellStore } from './shell-store';
import { usePaletteStore } from '@/features/search/palette-store';
import { DEFAULT_PREFS, useUiStore } from './ui-store';
import { routes } from './routes';

let opened: OpenedDatabase;

beforeAll(async () => {
  opened = await openDatabase('shell-test');
  await opened.db.profile.put({
    id: 'me',
    createdAt: '2026-12-01T08:00:00.000Z',
    startLevel: 'A0',
    goals: [],
    interests: [],
    dailyMinutes: 60,
    onboardingDone: true,
  });
});

function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <DbProvider value={opened}>
      <RouterProvider router={router} />
    </DbProvider>,
  );
  return router;
}

afterEach(() => {
  useShellStore.setState({ level: 'A0', dueCount: 0, streakDays: 0 });
  useUiStore.setState({ ...DEFAULT_PREFS });
  usePaletteStore.setState({ open: false });
  useShortcutStore.setState({ helpOpen: false });
});

describe('app shell', () => {
  it('redirects the root to Today and shows the page heading', async () => {
    const router = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Bu gün' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/today');
  });

  it('marks the current section in the rail and offers a skip link first', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    const rail = screen.getByRole('navigation', { name: 'Əsas menyu' });
    expect(within(rail).getByRole('link', { name: 'Bu gün' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(rail).getByRole('link', { name: 'Yol xəritəsi' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(document.querySelector('a')?.getAttribute('href')).toBe('#main');
    expect(document.getElementById('main')).toHaveAttribute('tabindex', '-1');
  });

  it('keeps nested routes under their section and shows the due badge', async () => {
    useShellStore.setState({ dueCount: 62 });
    renderApp('/level/a1');
    const rail = await screen.findByRole('navigation', { name: 'Əsas menyu' });
    expect(within(rail).getByRole('link', { name: /Yol xəritəsi/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(rail).getByLabelText('Təkrar üçün 62 kart var')).toHaveTextContent('62');
  });

  it('sets the document title and lets the level change the navigation language', async () => {
    renderApp('/words');
    await screen.findByRole('heading', { level: 1, name: 'Sözlər' });
    expect(document.title).toBe('Sözlər | NarEnglish');
    act(() => {
      useShellStore.setState({ level: 'B1' });
    });
    expect(await screen.findByRole('heading', { level: 1, name: 'Words' })).toBeInTheDocument();
    expect(document.title).toBe('Words | NarEnglish');
  });

  it('shows the unknown route page', async () => {
    renderApp('/nowhere/at/all');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Belə səhifə yoxdur' }),
    ).toBeInTheDocument();
  });

  it('renders the hub pages with every destination', async () => {
    renderApp('/explore');
    await screen.findByRole('heading', { level: 1, name: 'Kəşf et' });
    const main = document.getElementById('main');
    expect(main).not.toBeNull();
    for (const name of [
      'Sözlər',
      'Qrammatika',
      'Laboratoriya',
      'Oyunlar',
      'Alətlər',
      'Media',
      'Səhv dəftəri',
    ]) {
      expect(
        within(main as HTMLElement).getByRole('link', { name: new RegExp(name) }),
      ).toBeInTheDocument();
    }
  });

  it('opens the focus layout routes without the app chrome', async () => {
    renderApp('/review');
    expect(await screen.findByRole('heading', { level: 1, name: 'Təkrar' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Əsas menyu' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Bağla' })).toBeInTheDocument();
  });
});

describe('keyboard', () => {
  it('Ctrl+K opens the palette, filters with folded letters and Enter navigates', async () => {
    const router = renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.keyboard('{Control>}k{/Control}');
    const box = await screen.findByRole('combobox', { name: 'Səhifə və ya əmr axtar' });
    await userEvent.type(box, 'sozler');
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Sözlər');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/words');
    });
    await waitFor(() => {
      expect(screen.queryByRole('combobox')).toBeNull();
    });
  });

  it('palette arrows move the active option and Escape closes it', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.keyboard('{Control>}k{/Control}');
    const box = await screen.findByRole('combobox');
    const first = screen.getAllByRole('option')[0];
    expect(first).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    expect(box.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1]?.id);
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(screen.getAllByRole('option').at(-1)).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('combobox')).toBeNull();
    });
  });

  it('palette explains an empty result', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(await screen.findByRole('combobox'), 'zzzzzz');
    expect(screen.getByText(/Heç nə tapılmadı/)).toBeInTheDocument();
  });

  it('chords navigate and the question mark lists the shortcuts', async () => {
    const router = renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.keyboard('gm');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/map');
    });
    await userEvent.keyboard('?');
    const dialog = await screen.findByRole('dialog', { name: 'Qısa yollar' });
    expect(within(dialog).getByText('Bu günə keç')).toBeInTheDocument();
    expect(within(dialog).getByText('Axtarışı aç')).toBeInTheDocument();
  });

  it('ignores plain shortcuts while typing in a field', async () => {
    const router = renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(await screen.findByRole('combobox'), 'gm');
    expect(router.state.location.pathname).toBe('/today');
  });

  it('toggles the appearance with the g d chord', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.keyboard('gd');
    await waitFor(() => {
      expect(useUiStore.getState().theme).toBe('dark');
    });
  });

  it('collapses the rail and remembers it', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { level: 1, name: 'Bu gün' });
    await userEvent.click(screen.getByRole('button', { name: 'Menyunu daralt' }));
    expect(useUiStore.getState().railCollapsed).toBe(true);
    expect(screen.getByRole('button', { name: 'Menyunu aç' })).toBeInTheDocument();
  });
});
