import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Chunk, Fact, PhrasalVerb, Profile, Word } from '@/data/schemas';
import { stubContent } from '../../test/content-stub';
import { goldenContext } from '../../test/golden';
import { FACTS, PHRASALS } from '../../test/lexicon-fixtures';
import { ExtrasPanel } from './ExtrasPanel';
import { addPhraseToCards, addWordToCards, loadExtras, pickDaily } from './extras-data';

const lists = vi.hoisted((): { phrasal: PhrasalVerb[]; facts: Fact[]; empty: boolean } => ({
  phrasal: [],
  facts: [],
  empty: false,
}));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent: stub } = await import('@/test/content-stub');
  const base = stub();
  return {
    ...actual,
    content: {
      ...base,
      words: (level: string) => (lists.empty ? Promise.resolve([]) : base.words(level as 'A1')),
      chunks: (level: string) => (lists.empty ? Promise.resolve([]) : base.chunks(level as 'A1')),
      phrasalVerbs: () => Promise.resolve(lists.phrasal),
      facts: () => Promise.resolve(lists.facts),
    },
  };
});

let opened: OpenedDatabase;
let counter = 0;
const NOW = new Date('2026-12-01T10:00:00Z');

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`extras-${counter}`);
  lists.phrasal = PHRASALS;
  lists.facts = FACTS;
  lists.empty = false;
});

function loader() {
  return {
    ...stubContent(),
    phrasalVerbs: () => Promise.resolve(PHRASALS),
    facts: () => Promise.resolve(FACTS),
  };
}

describe('picking something for the day', () => {
  it('is empty for no items and repeatable for the same day', () => {
    expect(pickDaily([], '2026-12-01', 'word')).toBeNull();
    const items = ['a', 'b', 'c', 'd', 'e'];
    const first = pickDaily(items, '2026-12-01', 'word');
    expect(items).toContain(first);
    expect(pickDaily(items, '2026-12-01', 'word')).toBe(first);
  });

  it('changes from day to day and between kinds', () => {
    const items = Array.from({ length: 50 }, (_, index) => index);
    const days = new Set(
      Array.from({ length: 10 }, (_, day) => pickDaily(items, `2026-12-${day + 10}`, 'word')),
    );
    expect(days.size).toBeGreaterThan(3);
    const kinds = new Set(
      ['word', 'phrase', 'phrasal', 'fact'].map((kind) => pickDaily(items, '2026-12-01', kind)),
    );
    expect(kinds.size).toBeGreaterThan(1);
  });
});

describe('loading the extras', () => {
  it('uses the level of the unit the learner is on', async () => {
    const extras = await loadExtras(opened.db, loader(), NOW);
    expect(extras.level).toBe('A1');
    expect(extras.word?.word.id).toMatch(/^w-/);
    expect(extras.word?.meaningAz).not.toBe('');
    expect(extras.phrase?.chunk.text).not.toMatch(/\.\.\./);
    expect(extras.phrasal?.verb.level).not.toBe('B1');
    expect(extras.fact?.id).toBe('f-the-word-nerd');
  });

  it('gives the same extras all day and remembers what is a card already', async () => {
    const first = await loadExtras(opened.db, loader(), NOW);
    const later = await loadExtras(opened.db, loader(), new Date('2026-12-01T10:30:00Z'));
    expect(later.word?.word.id).toBe(first.word?.word.id);
    expect(first.word?.carded).toBe(false);
    if (!first.word || !first.phrase) throw new Error('no extras');
    expect(await addWordToCards(opened.db, first.word, NOW)).toBeGreaterThan(0);
    expect(await addWordToCards(opened.db, first.word, NOW)).toBe(0);
    expect(await addPhraseToCards(opened.db, first.phrase, NOW)).toBeGreaterThan(0);
    const after = await loadExtras(opened.db, loader(), NOW);
    expect(after.word?.carded).toBe(true);
    expect(after.phrase?.carded).toBe(true);
  });

  it('falls back to every fact when none is easy enough', async () => {
    const hard = {
      ...loader(),
      facts: () => Promise.resolve([{ ...FACTS[1], level: 'C1' as const } as Fact]),
    };
    expect((await loadExtras(opened.db, hard, NOW)).fact?.id).toBe('f-first-email');
  });
});

describe('the extras that follow the learner interests', () => {
  const golden = goldenContext();
  const wordTemplate = [...golden.words.values()][0] as Word;
  const chunkTemplate = [...golden.chunks.values()][0] as Chunk;
  const days = Array.from(
    { length: 14 },
    (_, index) => new Date(Date.UTC(2026, 11, 1 + index, 10)),
  );

  const words = Array.from({ length: 24 }, (_, index) => ({
    ...wordTemplate,
    id: `w-sample${String(index)}`,
    themes: index < 8 ? (['music'] as const) : (['daily'] as const),
  })) as Word[];
  const chunks = Array.from({ length: 12 }, (_, index) => ({
    ...chunkTemplate,
    id: `ch-sample-${String(index)}`,
    text: `Sample ${String(index)}`,
    themes: index < 6 ? (['it'] as const) : (['daily'] as const),
  })) as Chunk[];
  const verbs = Array.from({ length: 10 }, (_, index) => ({
    ...(PHRASALS[0] as PhrasalVerb),
    id: `pv-sample-${String(index)}`,
    level: 'A1' as const,
    topic: index < 5 ? ('travel' as const) : ('daily' as const),
  }));
  const facts = Array.from({ length: 10 }, (_, index) => ({
    ...(FACTS[0] as Fact),
    id: `f-sample-${String(index)}`,
    kind: index < 5 ? ('music' as const) : ('english' as const),
  }));
  const rich = {
    ...stubContent(),
    words: () => Promise.resolve(words),
    chunks: () => Promise.resolve(chunks),
    phrasalVerbs: () => Promise.resolve(verbs),
    facts: () => Promise.resolve(facts),
  };

  async function interestedIn(...interests: Profile['interests']) {
    await opened.db.profile.put({
      id: 'me',
      createdAt: NOW.toISOString(),
      startLevel: 'A1',
      goals: [],
      interests,
      dailyMinutes: 60,
      onboardingDone: true,
    });
  }

  it('picks the word, phrase, phrasal verb and fact from the learner themes every day', async () => {
    await interestedIn('music', 'it', 'travel');
    const picked = await Promise.all(days.map((day) => loadExtras(opened.db, rich, day)));
    expect(picked.every((extras) => extras.word?.word.themes.includes('music'))).toBe(true);
    expect(picked.every((extras) => extras.phrase?.chunk.themes.includes('it'))).toBe(true);
    expect(picked.every((extras) => extras.phrasal?.verb.topic === 'travel')).toBe(true);
    expect(picked.every((extras) => extras.fact?.kind === 'music')).toBe(true);
    expect(new Set(picked.map((extras) => extras.word?.word.id)).size).toBeGreaterThan(2);
  });

  it('is the same pick for the same day and uses the whole list when there are no interests', async () => {
    await interestedIn('music');
    const run = () => Promise.all(days.map((day) => loadExtras(opened.db, rich, day)));
    const [first, second] = [await run(), await run()];
    expect(first.map((extras) => extras.word?.word.id)).toEqual(
      second.map((extras) => extras.word?.word.id),
    );
    await opened.db.profile.clear();
    const open = await Promise.all(days.map((day) => loadExtras(opened.db, rich, day)));
    expect(open.some((extras) => extras.word?.word.themes.includes('daily'))).toBe(true);
    expect(open.some((extras) => extras.fact?.kind === 'english')).toBe(true);
  });

  it('keeps every candidate when too few of them fit the learner', async () => {
    await interestedIn('nature');
    const picked = await Promise.all(days.map((day) => loadExtras(opened.db, rich, day)));
    expect(picked.some((extras) => extras.word?.word.themes.includes('daily'))).toBe(true);
    await interestedIn('film');
    const few = {
      ...rich,
      words: () =>
        Promise.resolve(
          words.map((word, index) => ({
            ...word,
            themes: index < 3 ? ['film' as const] : word.themes,
          })),
        ),
    };
    const sparse = await Promise.all(days.map((day) => loadExtras(opened.db, few, day)));
    expect(sparse.some((extras) => !extras.word?.word.themes.includes('film'))).toBe(true);
  });

  it('counts the goals too: a learner who studies for work gets business themes', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: NOW.toISOString(),
      startLevel: 'A1',
      goals: ['work'],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    const business = words.map((word, index) => ({
      ...word,
      themes: index < 6 ? (['business'] as const) : (['daily'] as const),
    })) as Word[];
    const picked = await Promise.all(
      days.map((day) =>
        loadExtras(opened.db, { ...rich, words: () => Promise.resolve(business) }, day),
      ),
    );
    expect(picked.every((extras) => extras.word?.word.themes.includes('business'))).toBe(true);
  });
});

describe('the extras panel', () => {
  function mount() {
    const user = userEvent.setup();
    const view = render(
      <DbProvider value={opened}>
        <AudioProvider player={createRecordingPlayer()}>
          <TooltipProvider>
            <Toaster />
            <MemoryRouter>
              <ExtrasPanel />
            </MemoryRouter>
          </TooltipProvider>
        </AudioProvider>
      </DbProvider>,
    );
    return { user, view };
  }

  it('shows a word, a phrase, a phrasal verb and a fact', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Günün əlavələri' }),
    ).toBeInTheDocument();
    for (const label of ['Günün sözü', 'Günün ifadəsi', 'Günün frazal feili', 'Maraqlı fakt']) {
      expect(screen.getByRole('heading', { level: 3, name: label })).toBeInTheDocument();
    }
    expect(screen.getByText('Söz «nerd»')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Dinlə: / }).length).toBeGreaterThanOrEqual(3);
  });

  it('adds the word of the day to the cards', async () => {
    const { user } = mount();
    const card = (await screen.findByRole('heading', { name: 'Günün sözü' })).closest('div');
    if (!card) throw new Error('no card');
    await user.click(within(card).getByRole('button', { name: 'Kartlara əlavə et' }));
    expect(await screen.findByText('Kartlara əlavə olundu')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(card).getByText('Kartlardadır')).toBeInTheDocument();
    });
    expect(await opened.db.cards.count()).toBeGreaterThan(0);
  });

  it('shows nothing when there is no content to pick from', async () => {
    lists.empty = true;
    lists.phrasal = [];
    lists.facts = [];
    const { view } = mount();
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Günün əlavələri' })).not.toBeInTheDocument();
      expect(view.container.querySelector('[aria-busy]')).toBeNull();
    });
  });
});
