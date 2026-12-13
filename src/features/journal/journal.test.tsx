import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import {
  addEntry,
  groupByDay,
  loadJournal,
  removeEntry,
  updateEntry,
  wordCount,
} from './journal-data';
import { Component as Journal } from './journal.route';

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`journal-${counter}`);
});

function mount() {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <Toaster />
        <MemoryRouter>
          <Journal />
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('the journal data', () => {
  it('stores an entry under the local date and refuses an empty one', async () => {
    const id = await addEntry(
      opened.db,
      { text: '  Bu gün çox öyrəndim.  ', lang: 'az' },
      new Date('2026-12-01T10:00:00Z'),
      'UTC',
    );
    const [row] = await loadJournal(opened.db);
    expect(row).toEqual({ id, date: '2026-12-01', text: 'Bu gün çox öyrəndim.', lang: 'az' });
    await expect(
      addEntry(opened.db, { text: '   ', lang: 'en' }, new Date(), 'UTC'),
    ).rejects.toThrow();
  });

  it('lists the newest day first and the newest entry of a day first', async () => {
    const days = ['2026-11-30T10:00:00Z', '2026-12-01T09:00:00Z', '2026-12-01T18:00:00Z'];
    for (const [index, day] of days.entries()) {
      await addEntry(opened.db, { text: `entry ${index}`, lang: 'en' }, new Date(day), 'UTC');
    }
    const grouped = groupByDay(await loadJournal(opened.db));
    expect(grouped.map((day) => day.date)).toEqual(['2026-12-01', '2026-11-30']);
    expect(grouped[0]?.entries.map((row) => row.text)).toEqual(['entry 2', 'entry 1']);
  });

  it('edits and removes an entry', async () => {
    const id = await addEntry(opened.db, { text: 'first', lang: 'en' }, new Date(), 'UTC');
    await updateEntry(opened.db, id, '  changed  ');
    expect((await opened.db.journal.get(id))?.text).toBe('changed');
    await expect(updateEntry(opened.db, id, ' ')).rejects.toThrow();
    await removeEntry(opened.db, id);
    expect(await opened.db.journal.count()).toBe(0);
  });

  it('counts words', () => {
    expect(wordCount('  one two\nthree ')).toBe(3);
    expect(wordCount('')).toBe(0);
  });
});

describe('the journal page', () => {
  it('invites the first sentence when it is empty', async () => {
    mount();
    expect(await screen.findByText(/Hələ qeyd yoxdur/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yadda saxla' })).toBeDisabled();
  });

  it('saves an English entry and shows it with its language and word count', async () => {
    const user = mount();
    await user.type(
      await screen.findByLabelText('Bu gün nə öyrəndin və ya nə düşünürsən?'),
      'I practised the past tense today.',
    );
    await user.click(screen.getByRole('radio', { name: 'English' }));
    await user.click(screen.getByRole('button', { name: 'Yadda saxla' }));
    expect(await screen.findByText('Qeyd saxlanıldı')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('I practised the past tense today.')).toBeInTheDocument();
    });
    expect(screen.getByText('6 söz')).toBeInTheDocument();
    expect((await opened.db.journal.toArray())[0]?.lang).toBe('en');
  });

  it('edits an entry in place', async () => {
    await addEntry(opened.db, { text: 'Old text', lang: 'az' }, new Date(), 'UTC');
    const user = mount();
    await user.click(await screen.findByRole('button', { name: 'Dəyiş' }));
    const field = screen.getAllByLabelText(
      'Bu gün nə öyrəndin və ya nə düşünürsən?',
    )[1] as HTMLElement;
    await user.clear(field);
    await user.type(field, 'New text');
    await user.click(screen.getAllByRole('button', { name: 'Yadda saxla' })[1] as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText('New text')).toBeInTheDocument();
    });
    expect(screen.queryByText('Old text')).not.toBeInTheDocument();
  });

  it('asks before deleting and then removes the entry', async () => {
    await addEntry(opened.db, { text: 'To go', lang: 'az' }, new Date(), 'UTC');
    const user = mount();
    await user.click(await screen.findByRole('button', { name: 'Sil' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Qeydi sil' }));
    await waitFor(() => {
      expect(screen.queryByText('To go')).not.toBeInTheDocument();
    });
    expect(await opened.db.journal.count()).toBe(0);
  });
});
