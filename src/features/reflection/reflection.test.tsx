import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { ReflectionCard } from './ReflectionCard';
import { ReflectionPanel } from './ReflectionPanel';
import {
  loadReflections,
  reflectionDay,
  reflectionDue,
  saveReflection,
  SNOOZE_KEY,
  weekdayOf,
} from './reflection-data';

const SUNDAY = new Date('2026-12-06T12:00:00Z');
const TUESDAY = new Date('2026-12-01T12:00:00Z');

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`reflection-${counter}`);
  window.sessionStorage.removeItem(SNOOZE_KEY);
  useToastStore.getState().clear();
});

afterEach(() => {
  vi.useRealTimers();
  window.sessionStorage.removeItem(SNOOZE_KEY);
});

describe('the reflection day', () => {
  it('knows the weekday of a date key and the ISO week', () => {
    expect(weekdayOf('2026-12-06')).toBe(0);
    expect(weekdayOf('2026-12-07')).toBe(1);
    expect(reflectionDay(SUNDAY, 'UTC')).toEqual({
      date: '2026-12-06',
      week: '2026-W49',
      sunday: true,
    });
    expect(reflectionDay(TUESDAY, 'UTC').sunday).toBe(false);
  });

  it('is due on a Sunday until that week is answered', () => {
    const day = reflectionDay(SUNDAY, 'UTC');
    expect(reflectionDue(day, [])).toBe(true);
    expect(
      reflectionDue(day, [
        {
          week: '2026-W49',
          date: '2026-12-06',
          confidence: 3,
          focus: '',
          updatedAt: SUNDAY.toISOString(),
        },
      ]),
    ).toBe(false);
    expect(
      reflectionDue(day, [
        {
          week: '2026-W48',
          date: '2026-11-29',
          confidence: 3,
          focus: '',
          updatedAt: SUNDAY.toISOString(),
        },
      ]),
    ).toBe(true);
    expect(reflectionDue(reflectionDay(TUESDAY, 'UTC'), [])).toBe(false);
  });
});

describe('saving a reflection', () => {
  it('keeps one answer per week and the latest wins', async () => {
    await saveReflection(opened.db, { confidence: 2, focus: 'a' }, SUNDAY, 'UTC');
    await saveReflection(opened.db, { confidence: 5, focus: '  b  ' }, SUNDAY, 'UTC');
    const rows = await loadReflections(opened.db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ week: '2026-W49', confidence: 5, focus: 'b' });
  });

  it('lists the newest week first and cuts a very long answer', async () => {
    await saveReflection(opened.db, { confidence: 3, focus: 'x'.repeat(500) }, SUNDAY, 'UTC');
    await saveReflection(
      opened.db,
      { confidence: 4, focus: 'y' },
      new Date('2026-11-29T12:00:00Z'),
      'UTC',
    );
    const rows = await loadReflections(opened.db);
    expect(rows.map((row) => row.week)).toEqual(['2026-W49', '2026-W48']);
    expect(rows[0]?.focus).toHaveLength(300);
  });
});

function mount(node: React.ReactNode) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <Toaster />
        {node}
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('the reflection card on Today', () => {
  it('asks two questions on Sunday and goes away once answered', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: SUNDAY });
    const user = mount(<ReflectionCard />);
    const card = await screen.findByRole('region', { name: 'Həftəlik refleksiya' });
    const save = within(card).getByRole('button', { name: 'Yadda saxla' });
    expect(save).toBeDisabled();
    await user.click(within(card).getByRole('radio', { name: '4' }));
    await user.type(within(card).getByLabelText('Gələn həftə nəyə diqqət edəcəksən?'), 'Dinləmə');
    await user.click(save);
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Həftəlik refleksiya' })).not.toBeInTheDocument();
    });
    const rows = await loadReflections(opened.db);
    expect(rows[0]).toMatchObject({ confidence: 4, focus: 'Dinləmə' });
    expect(await screen.findByText('Refleksiya saxlanıldı')).toBeInTheDocument();
  });

  it('can be put off for the rest of the session', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: SUNDAY });
    const user = mount(<ReflectionCard />);
    await user.click(await screen.findByRole('button', { name: 'Sonra' }));
    expect(screen.queryByRole('region', { name: 'Həftəlik refleksiya' })).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem(SNOOZE_KEY)).not.toBeNull();
  });

  it('stays away on other days and when the week is answered', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: TUESDAY });
    mount(<ReflectionCard />);
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Həftəlik refleksiya' })).not.toBeInTheDocument();
    });
  });

  it('stays away on a Sunday that is already answered', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: SUNDAY });
    await saveReflection(opened.db, { confidence: 3, focus: '' }, SUNDAY, 'UTC');
    mount(<ReflectionCard />);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(screen.queryByRole('region', { name: 'Həftəlik refleksiya' })).not.toBeInTheDocument();
  });
});

describe('the reflection history on the stats page', () => {
  it('explains when nothing was answered yet', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: TUESDAY });
    mount(<ReflectionPanel />);
    expect(await screen.findByText(/Hələ cavab yoxdur/)).toBeInTheDocument();
  });

  it('lists the weeks with a confidence meter and the focus sentence', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: TUESDAY });
    await saveReflection(
      opened.db,
      { confidence: 4, focus: 'Daha çox oxu' },
      new Date('2026-11-29T12:00:00Z'),
      'UTC',
    );
    mount(<ReflectionPanel />);
    expect(await screen.findByText('Həftə 29.11.2026')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Özünə inam: 4 / 5' })).toBeInTheDocument();
    expect(screen.getByText('Daha çox oxu')).toBeInTheDocument();
  });

  it('lets the learner answer this week from here', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: TUESDAY });
    const user = mount(<ReflectionPanel />);
    await user.click(
      await screen.findByRole('button', { name: 'Bu həftənin refleksiyasını doldur' }),
    );
    await user.click(screen.getByRole('radio', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Yadda saxla' }));
    expect(await screen.findByRole('img', { name: 'Özünə inam: 2 / 5' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Bu həftənin refleksiyasını doldur' }),
    ).not.toBeInTheDocument();
  });
});
