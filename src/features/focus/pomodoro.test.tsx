import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusLayout } from '@/app/layouts/FocusLayout';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/data/settings';
import { BREAK_MS, initialPomodoro, WORK_MS } from '@/engine/pomodoro';
import { usePomodoroStore } from './pomodoro-store';

function Layout() {
  return (
    <TooltipProvider>
      <MemoryRouter>
        <FocusLayout
          onClose={() => undefined}
          progress={<span>progress</span>}
          primary={<button type="button">Növbəti</button>}
        >
          <p>stage</p>
        </FocusLayout>
      </MemoryRouter>
    </TooltipProvider>
  );
}

function enable(on: boolean) {
  useSettingsStore.setState({ values: { ...DEFAULT_SETTINGS, pomodoro: on }, ready: true });
}

function nearBreak() {
  usePomodoroStore.setState({ state: { ...initialPomodoro(), workedMs: WORK_MS - 2000 } });
}

async function run(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T10:00:00Z') });
  usePomodoroStore.getState().reset();
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(document, 'visibilityState');
});

describe('pomodoro mode in the focus layout', () => {
  it('shows nothing when the mode is off', async () => {
    enable(false);
    render(<Layout />);
    await run(60_000);
    expect(screen.queryByTitle('Fasiləyə qalan vaxt')).not.toBeInTheDocument();
  });

  it('counts down to the break and stays out of the way until then', async () => {
    enable(true);
    render(<Layout />);
    expect(screen.getByTitle('Fasiləyə qalan vaxt')).toHaveTextContent('25:00');
    await run(60_000);
    expect(screen.getByTitle('Fasiləyə qalan vaxt')).toHaveTextContent('24:00');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('offers a break after twenty-five minutes and starts a new sitting when it ends', async () => {
    enable(true);
    nearBreak();
    render(<Layout />);
    await run(3000);
    const dialog = screen.getByRole('dialog', { name: 'Fasilə vaxtıdır' });
    expect(dialog).toHaveTextContent('Qalan vaxt: 4:5');
    vi.setSystemTime(Date.now() + BREAK_MS);
    await run(1000);
    expect(dialog).toHaveTextContent('Fasilə bitdi.');
    expect(screen.queryByRole('button', { name: 'Fasiləni keç' })).not.toBeInTheDocument();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: 'Davam et' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTitle('Fasiləyə qalan vaxt')).toHaveTextContent('25:00');
  });

  it('lets the learner skip a break that is still running', async () => {
    enable(true);
    nearBreak();
    render(<Layout />);
    await run(3000);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: 'Fasiləni keç' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(usePomodoroStore.getState().state.phase).toBe('work');
  });

  it('closes the break with Escape too', async () => {
    enable(true);
    nearBreak();
    render(<Layout />);
    await run(3000);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('runs a thirty second stretch with a countdown', async () => {
    enable(true);
    nearBreak();
    render(<Layout />);
    await run(3000);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: 'Uzanmanı başlat' }));
    expect(screen.getByRole('timer')).toHaveTextContent('30 saniyə');
    await run(10_000);
    expect(screen.getByRole('timer')).toHaveTextContent('20 saniyə');
    await run(20_000);
    expect(screen.getByRole('timer')).toHaveTextContent('Əla, bitdi.');
  });

  it('links to the songs in a new window', async () => {
    enable(true);
    nearBreak();
    render(<Layout />);
    await run(3000);
    const link = screen.getByRole('link', { name: /Mahnılara bax/ });
    expect(link).toHaveAttribute('href', '/media');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('does not count the time a hidden tab spends', async () => {
    enable(true);
    render(<Layout />);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    await run(10 * 60_000);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    await run(1000);
    expect(screen.getByTitle('Fasiləyə qalan vaxt')).toHaveTextContent('24:5');
  });

  it('keeps the count across two focus screens that follow each other', async () => {
    enable(true);
    const first = render(<Layout />);
    await run(5 * 60_000);
    first.unmount();
    await run(60_000);
    render(<Layout />);
    expect(screen.getByTitle('Fasiləyə qalan vaxt').textContent).toMatch(/^(19:5|20:0)/);
  });
});
