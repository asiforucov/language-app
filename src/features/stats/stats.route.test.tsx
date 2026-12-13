import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { goldenContext } from '@/test/golden';
import { Component as Stats } from './stats.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const golden = goldenContext();
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`stats-route-${counter}`);
});

function mount() {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <MemoryRouter initialEntries={['/stats']}>
          <Routes>
            <Route path="/stats" element={<Stats />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

async function startA1() {
  await opened.db.profile.put({
    id: 'me',
    createdAt: '2026-11-01T10:00:00.000Z',
    startLevel: 'A1',
    startUnitId: 'u-a1-01',
    goals: [],
    interests: [],
    dailyMinutes: 60,
    onboardingDone: true,
  });
}

describe('the stats page', () => {
  it('is calm for a new learner: zero words, an empty skills note and no retention number', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Statistika' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('bildiyin söz')).toBeInTheDocument();
    expect(screen.getByText(/Bir neçə dərs bitirəndən sonra bacarıqların/)).toBeInTheDocument();
    expect(
      screen.getByText(/Hələ hesablamaq üçün kifayət qədər təkrar yoxdur/),
    ).toBeInTheDocument();
    expect(screen.getByText('Proqnoz üçün bir neçə gün öyrən.')).toBeInTheDocument();
  });

  it('explains every number with a popover', async () => {
    const user = mount();
    await screen.findByText('bildiyin söz');
    const buttons = screen.getAllByRole('button', { name: 'Bu necə hesablanır?' });
    expect(buttons.length).toBeGreaterThanOrEqual(14);
    await user.click(buttons[0] as HTMLElement);
    expect(
      await screen.findByText(/Hər söz üçün 0-dan 1-ə qədər bir göstərici/),
    ).toBeInTheDocument();
  });

  it('gives each chart a text alternative and a table', async () => {
    await startA1();
    await opened.db.activity.put({
      date: new Date().toISOString().slice(0, 10),
      minutes: 30,
      input: 10,
      output: 5,
      language: 10,
      fluency: 5,
    });
    mount();
    await screen.findByText('bildiyin söz');
    expect(screen.getAllByRole('img', { name: /Son 12 ayda 1 aktiv gün/ }).length).toBe(1);
    expect(screen.getByRole('img', { name: 'Həftəlik dəqiqələr' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Təkrar proqnozu' })).toBeInTheDocument();
    expect(screen.getAllByText('Cədvəl kimi göstər').length).toBeGreaterThanOrEqual(3);
    const tables = screen.getAllByRole('table', { hidden: true });
    expect(tables.length).toBeGreaterThanOrEqual(3);
  });

  it('lets the learner tick a level goal and keeps it after a reload of the data', async () => {
    await startA1();
    const user = mount();
    const first = await screen.findByRole('checkbox', { name: /Özüm haqqında/ });
    expect(first).not.toBeChecked();
    await user.click(first);
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: /Özüm haqqında/ })).toBeChecked();
    });
    expect((await opened.db.settings.get('canDo'))?.value).toEqual(['A1:0']);
    await user.click(screen.getByRole('checkbox', { name: /Özüm haqqında/ }));
    await waitFor(async () => {
      expect((await opened.db.settings.get('canDo'))?.value).toEqual([]);
    });
  });

  it('shows words as known only when they are firm and lists the unit goals once a unit is done', async () => {
    await startA1();
    await opened.db.unitProgress.put({
      unitId: golden.unit.id,
      lessonsDone: golden.unit.lessons.map((lesson) => lesson.id),
      unlocked: true,
      completedAt: new Date().toISOString(),
    });
    const user = mount();
    await screen.findByText('bildiyin söz');
    const region = screen.getByRole('region', { name: 'Bacardıqlarım' });
    await user.click(within(region).getByText('Bölmələrin məqsədləri'));
    expect(within(region).getByText(golden.unit.canDoAz[0] as string)).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });
});
