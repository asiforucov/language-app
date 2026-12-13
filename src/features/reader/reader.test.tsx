import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { buildLookup, splitTokens } from '@/engine/lookup';
import { goldenContext } from '@/test/golden';
import { minedPairs } from './mine-sentences';
import { Component } from './story.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const ctx = goldenContext();
const story = ctx.story;
if (!story) throw new Error('golden story missing');
const lookup = buildLookup([...ctx.words.values()]);
const firstPage = story.pages[0];
if (!firstPage) throw new Error('story has no pages');
function findOnPages(wantKnown: boolean) {
  for (const [pageIndex, page] of (story?.pages ?? []).entries()) {
    const piece = page.paragraphs
      .flatMap((paragraph) => splitTokens(paragraph.en))
      .find((candidate) => candidate.word && (lookup(candidate.text) !== null) === wantKnown);
    if (piece) return { pageIndex, text: piece.text };
  }
  throw new Error('the golden story needs a known and an unknown word');
}

const known = findOnPages(true);
const unknown = findOnPages(false);

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`reader-${counter}`);
});

function mount() {
  const player = createRecordingPlayer();
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={player}>
        <TooltipProvider>
          <Toaster />
          <MemoryRouter initialEntries={[`/lab/read/${story?.id ?? ''}`]}>
            <Routes>
              <Route path="/lab/read/:storyId" element={<Component />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return { player, user };
}

async function ready() {
  await screen.findByRole('heading', { level: 1, name: story?.titleAz ?? '' });
}

describe('the story reader', () => {
  it('shows the first page with its scene and every paragraph', async () => {
    mount();
    await ready();
    expect(screen.getByText(firstPage.scene.altAz)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(
      firstPage.paragraphs.length,
    );
    expect(screen.getByText(/Səhifə 1 \/ \d+/)).toBeInTheDocument();
  });

  it('opens a card with the meaning when a known word is tapped, and adds it to the cards once', async () => {
    const { user } = mount();
    await ready();
    for (let index = 0; index < known.pageIndex; index += 1) {
      await user.click(screen.getByRole('button', { name: 'Növbəti səhifə' }));
    }
    await user.click(screen.getAllByRole('button', { name: known.text })[0] as HTMLElement);
    const card = await screen.findByRole('dialog');
    const hit = lookup(known.text);
    expect(within(card).getByText(hit?.word.lemma ?? '')).toBeInTheDocument();
    expect(
      within(card).getByText(hit?.word.senses[0]?.meaningAz.join(', ') ?? ''),
    ).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Kartlara əlavə et' }));
    await waitFor(async () => {
      expect(
        await opened.db.cards
          .where('itemId')
          .equals(`${hit?.word.id ?? ''}#1`)
          .count(),
      ).toBeGreaterThan(0);
    });
    expect(await within(card).findByText('Kartlara əlavə olundu')).toBeInTheDocument();
  });

  it('does not make a word tappable when the dictionary has nothing to show for it', async () => {
    const { user } = mount();
    await ready();
    for (let index = 0; index < unknown.pageIndex; index += 1) {
      await user.click(screen.getByRole('button', { name: 'Növbəti səhifə' }));
    }
    expect(screen.queryByRole('button', { name: unknown.text })).not.toBeInTheDocument();
    expect(screen.getAllByText(unknown.text, { exact: false }).length).toBeGreaterThan(0);
  });

  it('saves a sentence from a paragraph as sentence cards, once', async () => {
    const index = firstPage.paragraphs.findIndex(
      (paragraph) => minedPairs(paragraph.en, paragraph.az).length > 0,
    );
    const paragraph = firstPage.paragraphs[index];
    const pair = paragraph ? minedPairs(paragraph.en, paragraph.az)[0] : undefined;
    if (!paragraph || !pair) throw new Error('the golden story needs a sentence that can be mined');
    const { user } = mount();
    await ready();
    const buttons = screen.getAllByRole('button', { name: 'Cümləni kartlara əlavə et' });
    await user.click(buttons[index] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(pair.en)).toBeInTheDocument();
    await user.click(within(dialog).getAllByRole('button', { name: 'Əlavə et' })[0] as HTMLElement);
    expect(await within(dialog).findByText('Əlavə olundu')).toBeInTheDocument();
    const items = await opened.db.customItems.toArray();
    expect(items.map((item) => item.front)).toEqual([pair.en]);
    const cards = await opened.db.cards
      .where('itemId')
      .equals(items[0]?.id ?? '')
      .toArray();
    expect(cards.map((card) => card.cardKind).sort()).toEqual(['build', 'cloze']);
  });

  it('shows and hides the Azerbaijani translation', async () => {
    const { user } = mount();
    await ready();
    const az = firstPage.paragraphs[0]?.az ?? '';
    expect(screen.queryByText(az)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tərcüməni göstər' }));
    expect(screen.getByText(az)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tərcüməni gizlət' }));
    expect(screen.queryByText(az)).not.toBeInTheDocument();
  });

  it('reads the page aloud paragraph by paragraph and can be stopped', async () => {
    const { user, player } = mount();
    await ready();
    await user.click(screen.getByRole('button', { name: 'Dinləyərək oxu' }));
    await waitFor(() => {
      expect(player.calls.map((call) => call.text)).toEqual(
        firstPage.paragraphs.map((paragraph) => paragraph.en),
      );
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Dinləyərək oxu' })).toBeInTheDocument();
    });
  });

  it('marks the target forms only when asked', async () => {
    const forms = story.targetForms ?? [];
    if (forms.length === 0) return;
    const { user } = mount();
    await ready();
    const toggle = screen.getByRole('button', { name: 'Hədəf formaları işıqlandır' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('turns pages and shows the questions only on the last one', async () => {
    const { user } = mount();
    await ready();
    expect(screen.queryByRole('heading', { name: 'Suallar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Əvvəlki səhifə' })).toBeDisabled();
    for (let index = 1; index < story.pages.length; index += 1) {
      await user.click(screen.getByRole('button', { name: 'Növbəti səhifə' }));
    }
    expect(screen.queryByRole('button', { name: 'Növbəti səhifə' })).toBeNull();
    if (story.questionIds.length > 0) {
      expect(await screen.findByRole('heading', { name: 'Suallar' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Suallara keç' })).toHaveAttribute(
        'href',
        '#story-questions',
      );
    } else {
      expect(screen.getByRole('link', { name: 'Bölməyə qayıt' })).toBeInTheDocument();
    }
  });
});
