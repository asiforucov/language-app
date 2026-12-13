import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { goldenContext } from '@/test/golden';
import { numbersSet } from './generators';
import { Component as Listen } from './listen.route';
import { Component as Practice } from './practice.route';
import { Component as Pronounce } from './pronounce.route';
import { Component as Read } from './read.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const golden = goldenContext();
const unit = golden.unit;
const story = golden.story;
const NOW = 1_700_000_000_000;

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`labs-${counter}`);
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
});

async function finishUnit() {
  await opened.db.unitProgress.put({
    unitId: unit.id,
    lessonsDone: unit.lessons.map((lesson) => lesson.id),
    unlocked: true,
    completedAt: new Date(NOW).toISOString(),
  });
}

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <ShortcutHost />
          <Toaster />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/lab/listen" element={<Listen />} />
              <Route path="/lab/read" element={<Read />} />
              <Route path="/lab/pronounce" element={<Pronounce />} />
              <Route path="/practice/:lab/:tool" element={<Practice />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('the listening lab', () => {
  it('offers the number trainer at once and holds the other tools back until lessons are finished', async () => {
    mount('/lab/listen');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Rəqəmlər və hərflər' }),
    ).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'Başla' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/practice/listen/numbers?kind=price',
    ]);
    expect(
      screen.getAllByText('Bir neçə dərs bitirəndən sonra bura material gələcək.').length,
    ).toBeGreaterThan(1);
  });

  it('opens dictation and the other tools once a unit is finished and follows the chosen kind', async () => {
    await finishUnit();
    const user = mount('/lab/listen');
    await waitFor(() => {
      expect(screen.getAllByRole('link', { name: 'Başla' }).length).toBeGreaterThanOrEqual(3);
    });
    const hrefs = () =>
      screen.getAllByRole('link', { name: 'Başla' }).map((link) => link.getAttribute('href'));
    expect(hrefs()).toContain('/practice/listen/dictation?kind=sentence');
    await user.click(screen.getByRole('radio', { name: 'Söz' }));
    expect(hrefs()).toContain('/practice/listen/dictation?kind=word');
    await user.click(screen.getByRole('button', { name: 'Telefon' }));
    expect(hrefs()).toContain('/practice/listen/numbers?kind=phone');
    expect(hrefs()).toContain('/practice/listen/episode?kind=dl-a1-01-1');
  });
});

describe('a listening practice', () => {
  it('runs a number practice and checks a typed answer', async () => {
    const wanted = numbersSet('price', 6, `numbers-${NOW.toString(36)}`, 'A0');
    const first = wanted[0];
    if (first?.type !== 'listen-type') throw new Error('expected a listen-type exercise');
    const user = mount('/practice/listen/numbers?kind=price');
    const box = await screen.findByRole('textbox', { name: 'Cavabı yaz' });
    await user.type(box, `${first.accepted[0] ?? ''}{Enter}`);
    expect(await screen.findByText('Düzdür')).toBeInTheDocument();
    expect(await opened.db.attempts.count()).toBe(0);
    await user.keyboard('{Enter}');
    await waitFor(async () => {
      expect(await opened.db.attempts.count()).toBe(1);
    });
  });

  it('explains plainly when there is nothing to practise yet', async () => {
    mount('/practice/listen/dictation?kind=word');
    expect(
      await screen.findByRole('heading', { name: 'Bu məşq üçün material yoxdur' }),
    ).toBeInTheDocument();
  });

  it('says the same for a tool that does not exist', async () => {
    mount('/practice/listen/nothing');
    expect(
      await screen.findByRole('heading', { name: 'Bu məşq üçün material yoxdur' }),
    ).toBeInTheDocument();
  });

  it('draws dictation sentences from finished units only', async () => {
    await finishUnit();
    mount('/practice/listen/dictation?kind=sentence');
    expect(await screen.findByRole('textbox', { name: 'Cavabı yaz' })).toBeInTheDocument();
    expect(screen.getByText('Dinlə və cümləni yaz')).toBeInTheDocument();
  });
});

describe('the reading hub', () => {
  it('lists the story of each unit with where the learner stands', async () => {
    if (!story) throw new Error('golden story missing');
    mount('/lab/read');
    const link = await screen.findByRole('link', { name: new RegExp(story.titleAz) });
    expect(link).toHaveAttribute('href', `/lab/read/${story.id}`);
    expect(screen.getByText('Hazırkı bölməndir')).toBeInTheDocument();
  });

  it('says when the unit of a story is finished', async () => {
    await finishUnit();
    mount('/lab/read');
    expect(await screen.findByText('Bölməni bitirmisən')).toBeInTheDocument();
  });
});

describe('the pronunciation lab', () => {
  it('lists the sounds with their guide and links the practice only where pairs exist', async () => {
    const user = mount('/lab/pronounce');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Səs kitabxanası' }),
    ).toBeInTheDocument();
    const theta = screen.getByText('think').closest('details');
    if (!theta) throw new Error('the θ card is missing');
    await user.click(screen.getByText('think'));
    expect(theta).toHaveAttribute('open');
    expect(screen.getByRole('img', { name: 'Ağız diaqramı: θ' })).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link', { name: 'Bu səsi məşq et' })
        .map((link) => link.getAttribute('href')),
    ).toContain('/practice/pronounce/pairs?kind=theta');
    const schwa = screen.getByText('about').closest('details');
    expect(schwa?.querySelector('a')).toBeNull();
  });

  it('starts the minimal pairs at once and holds the stress trainer back until lessons are finished', async () => {
    mount('/lab/pronounce');
    const links = await screen.findAllByRole('link', { name: 'Başla' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/practice/pronounce/pairs?kind=all',
    ]);
    expect(
      screen.getByText('Bir neçə dərs bitirəndən sonra bura material gələcək.'),
    ).toBeInTheDocument();
  });

  it('runs a sound practice from the library', async () => {
    mount('/practice/pronounce/pairs?kind=theta');
    expect(await screen.findByText('Hansı sözü eşitdin?')).toBeInTheDocument();
  });
});

describe('a listening episode', () => {
  it('opens the dialogue without its text first and ends with writing one line', async () => {
    await finishUnit();
    const user = mount('/practice/listen/episode?kind=dl-a1-01-2');
    expect(await screen.findByRole('button', { name: 'Mətni göstər' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Davam et|Növbəti/ }));
    expect(await screen.findByText('Dinlə və cümləni yaz')).toBeInTheDocument();
  });
});
