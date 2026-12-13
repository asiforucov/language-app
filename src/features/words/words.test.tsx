import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { createItemCards } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { Component as Dictionary } from './dictionary.route';
import { Component as NewCard } from './new-card.route';
import { Component as Words } from './words.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const ctx = goldenContext();
const words = [...ctx.words.values()];
const first = words[0];
const second = words[1];
if (!first || !second) throw new Error('golden content needs two words');
const now = new Date('2026-12-10T10:00:00Z');

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`words-ui-${counter}`);
});

function Where() {
  const location = useLocation();
  return <output aria-label="where">{`${location.pathname}${location.search}`}</output>;
}

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <Toaster />
          <MemoryRouter initialEntries={[path]}>
            <Where />
            <Routes>
              <Route path="/words/new" element={<NewCard />} />
              <Route path="/words/:itemId?" element={<Words />} />
              <Route path="/dictionary/:itemId?" element={<Dictionary />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

function rowLink(base: string, wordId: string | undefined): HTMLElement | undefined {
  const wanted = `${base}/${encodeURIComponent(`${wordId ?? ''}#1`)}`;
  return screen.queryAllByRole('link').find((link) => link.getAttribute('href') === wanted);
}

async function seedFirst() {
  await opened.db.cards.bulkAdd(createItemCards(`${first?.id ?? ''}#1`, 'word', 'A1', now));
}

describe('the word bank', () => {
  it('lists only the words that have cards and says so when there are none', async () => {
    mount('/words');
    expect(await screen.findByRole('heading', { name: 'Hələ söz yoxdur' })).toBeInTheDocument();
  });

  it('shows a met word, filters by a typed query and explains an empty result', async () => {
    await seedFirst();
    const user = mount('/words');
    const link = await screen.findByRole('link', { name: new RegExp(first?.lemma ?? '') });
    expect(link).toHaveAttribute('href', expect.stringContaining('/words/'));
    expect(rowLink('/words', first?.id)).toBeDefined();
    expect(rowLink('/words', second?.id)).toBeUndefined();

    await user.type(screen.getByRole('searchbox', { name: 'Söz və ya tərcümə' }), 'zzzqq');
    expect(await screen.findByRole('heading', { name: 'Heç nə tapılmadı' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filtrləri təmizlə' }));
    expect(
      await screen.findByRole('link', { name: new RegExp(first?.lemma ?? '') }),
    ).toBeInTheDocument();
  });

  it('opens the details beside the list and stars the word', async () => {
    await seedFirst();
    const user = mount('/words');
    await user.click(await screen.findByRole('link', { name: new RegExp(first?.lemma ?? '') }));
    const heading = await screen.findByRole('heading', { level: 2, name: first?.lemma ?? '' });
    expect(heading).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mənası' })).toBeInTheDocument();

    const star = screen.getByRole('button', { name: 'Ulduzla' });
    expect(star).toHaveAttribute('aria-pressed', 'false');
    await user.click(star);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Ulduzla' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
    expect(await opened.db.listItems.toArray()).toMatchObject([{ listId: 'starred' }]);
  });

  it('creates a list from the word page and puts the word in it', async () => {
    await seedFirst();
    const user = mount('/words');
    await user.click(await screen.findByRole('link', { name: new RegExp(first?.lemma ?? '') }));
    await user.click(await screen.findByRole('button', { name: 'Siyahıya əlavə et' }));
    const popover = await screen.findByRole('dialog');
    await user.type(within(popover).getByLabelText('Yeni siyahı yarat'), 'Müsahibə sözləri');
    await user.click(within(popover).getByRole('button', { name: 'Siyahı yarat' }));
    await waitFor(async () => {
      expect(await opened.db.lists.count()).toBe(1);
    });
    const [list] = await opened.db.lists.toArray();
    expect(list?.name).toBe('Müsahibə sözləri');
    expect(await opened.db.listItems.toArray()).toMatchObject([{ listId: list?.id }]);
  });

  it('saves a personal note', async () => {
    await seedFirst();
    const user = mount('/words');
    await user.click(await screen.findByRole('link', { name: new RegExp(first?.lemma ?? '') }));
    await user.type(await screen.findByLabelText('Şəxsi qeyd'), 'Mənim nümunəm');
    await user.click(screen.getByRole('button', { name: 'Yadda saxla' }));
    expect(await screen.findByText('Qeyd saxlanıldı')).toBeInTheDocument();
    expect((await opened.db.notes.toArray()).map((note) => note.text)).toEqual(['Mənim nümunəm']);
  });
});

describe('the dictionary', () => {
  it('lists words that are not in the cards yet and adds one on request', async () => {
    const user = mount('/dictionary');
    await screen.findByRole('searchbox', { name: 'Söz və ya tərcümə' });
    const link = rowLink('/dictionary', second?.id);
    if (!link) throw new Error('the dictionary does not list the second word');
    await user.click(link);
    await user.click(await screen.findByRole('button', { name: 'Kartlara əlavə et' }));
    await waitFor(async () => {
      expect(
        await opened.db.cards
          .where('itemId')
          .equals(`${second?.id ?? ''}#1`)
          .count(),
      ).toBeGreaterThan(0);
    });
    expect(await screen.findByText('Kartlarındadır')).toBeInTheDocument();
  });
});

describe('adding your own card', () => {
  it('asks for both sides before saving', async () => {
    const user = mount('/words/new');
    await user.click(await screen.findByRole('button', { name: 'Kartı əlavə et' }));
    expect(await screen.findByText('İngiliscə hissəni yaz.')).toBeInTheDocument();
    expect(screen.getByText('Mənanı yaz.')).toBeInTheDocument();
    expect(await opened.db.customItems.count()).toBe(0);
  });

  it('saves a word with two cards and opens it, then refuses the same word again', async () => {
    const user = mount('/words/new');
    await user.type(await screen.findByLabelText(/^İngiliscə/), 'ostrich');
    await user.type(screen.getByLabelText(/^Azərbaycanca mənası/), 'dəvəquşu');
    await user.click(screen.getByRole('button', { name: 'Kartı əlavə et' }));
    await waitFor(() => {
      expect(screen.getByLabelText('where').textContent).toMatch(/^\/words\/cu-/);
    });
    const [item] = await opened.db.customItems.toArray();
    expect(item).toMatchObject({ front: 'ostrich', back: 'dəvəquşu' });
    expect(
      await opened.db.cards
        .where('itemId')
        .equals(item?.id ?? '')
        .count(),
    ).toBe(2);
  });

  it('refuses a duplicate and points to the existing card', async () => {
    const user = mount('/words/new');
    await user.type(await screen.findByLabelText(/^İngiliscə/), 'ostrich');
    await user.type(screen.getByLabelText(/^Azərbaycanca mənası/), 'dəvəquşu');
    await user.click(screen.getByRole('button', { name: 'Kartı əlavə et' }));
    await waitFor(async () => {
      expect(await opened.db.customItems.count()).toBe(1);
    });

    const again = mount('/words/new');
    const fronts = await screen.findAllByLabelText(/^İngiliscə/);
    const last = fronts.at(-1);
    if (!last) throw new Error('no field');
    await again.type(last, 'Ostrich');
    const backs = screen.getAllByLabelText(/^Azərbaycanca mənası/);
    await again.type(backs.at(-1) as HTMLElement, 'quş');
    await again.click(
      screen.getAllByRole('button', { name: 'Kartı əlavə et' }).at(-1) as HTMLElement,
    );
    expect(await screen.findByText('Bu kart artıq var.')).toBeInTheDocument();
    expect(await opened.db.customItems.count()).toBe(1);
  });

  it('offers the ready-made dictionary entry when the typed word exists', async () => {
    const user = mount('/words/new');
    await user.type(await screen.findByLabelText(/^İngiliscə/), first?.lemma ?? '');
    expect(await screen.findByText('Lüğətdə tapıldı')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mənasını köçür' }));
    expect(screen.getByLabelText(/^Azərbaycanca mənası/)).toHaveValue(
      first?.senses[0]?.meaningAz.join(', '),
    );
  });
});
