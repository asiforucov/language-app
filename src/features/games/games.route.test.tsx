import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { createItemCards } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { GAMES } from './game-core';
import { Component as Game } from './game.route';
import { Component as Games } from './games.route';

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
  opened = await openDatabase(`games-route-${counter}`);
});

async function learnEverything() {
  const now = new Date();
  await opened.db.cards.bulkPut([
    ...[...golden.words.values()].flatMap((word) =>
      createItemCards(`${word.id}#1`, 'word', word.cefr, now),
    ),
    ...[...golden.chunks.values()].flatMap((chunk) =>
      createItemCards(chunk.id, 'chunk', chunk.cefr, now),
    ),
  ]);
}

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <ShortcutHost />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/games" element={<Games />} />
              <Route path="/games/:gameId" element={<Game />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

function playLinks(): string[] {
  return screen
    .queryAllByRole('link', { name: /^Oyna/ })
    .map((link) => link.getAttribute('href') ?? '');
}

describe('the games hub', () => {
  it('locks everything for a new learner with a reason and one way forward', async () => {
    mount('/games');
    expect(await screen.findByRole('heading', { level: 1, name: 'Oyunlar' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Hələ bağlı oyunlar' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(GAMES.length);
    expect(playLinks()).toEqual([]);
    expect(screen.queryAllByRole('button', { name: /^Oyna/ })).toHaveLength(0);
    expect(screen.getAllByText(/kifayət qədər söz yoxdur/)).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Dərsə davam et' })).toHaveAttribute('href', '/today');
  });

  it('opens every playable game once words are learned, leads with one not played yet and shows best scores', async () => {
    await learnEverything();
    await opened.db.settings.put({
      key: 'gameScores',
      value: { speed: 120 },
      updatedAt: new Date().toISOString(),
    });
    mount('/games');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Cümlə qatarı' }),
    ).toBeInTheDocument();
    const links = playLinks();
    expect(links).toEqual(
      expect.arrayContaining(['/games/speed', '/games/hunt', '/games/falling', '/games/train']),
    );
    expect(links).not.toContain('/games/trap');
    expect(links[0]).toBe('/games/train');
    expect(screen.getByText('Ən yaxşı nəticə: 120')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Hələ bağlı oyunlar' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dərsə davam et' })).not.toBeInTheDocument();
  });
});

describe('a game page', () => {
  it('offers a way back for a game that does not exist', async () => {
    mount('/games/nothing');
    expect(await screen.findByText('Oyun yüklənmədi')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Oyunlara qayıt' })).toHaveAttribute('href', '/games');
  });

  it('explains what is missing and how to get it instead of starting an empty round', async () => {
    mount('/games/speed');
    expect(await screen.findByText('Bu oyun hələ bağlıdır')).toBeInTheDocument();
    expect(screen.getByText(/kifayət qədər söz yoxdur/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dərsə davam et' })).toHaveAttribute('href', '/today');
    expect(screen.queryByRole('button', { name: 'Başla' })).not.toBeInTheDocument();
  });

  it('starts from the rules, runs the clock and pauses with a big resume button', async () => {
    await learnEverything();
    const user = mount('/games/speed');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Sürət raundu' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sənin 60 saniyən var.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    expect(screen.getByLabelText('Xal: 0')).toBeInTheDocument();
    expect(screen.getByText(/^\d+ saniyə$/)).toBeInTheDocument();
    expect(screen.getAllByRole('radio').length).toBeGreaterThan(1);
    await user.click(screen.getByRole('button', { name: 'Fasilə' }));
    expect(screen.getByText('Oyun dayandırıldı')).toBeInTheDocument();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    const resume = screen.getAllByRole('button', { name: 'Davam et' });
    expect(resume).toHaveLength(2);
    await user.click(resume[1] as HTMLElement);
    expect(screen.getAllByRole('radio').length).toBeGreaterThan(1);
  });

  it('plays the falling words game from the typed word', async () => {
    await learnEverything();
    const user = mount('/games/falling');
    await user.click(await screen.findByRole('button', { name: 'Başla' }));
    const field = screen.getByRole('textbox', { name: 'Sözü ingiliscə yaz' });
    expect(field).toHaveFocus();
    expect(screen.getByRole('list', { name: 'Qalan can: 3' })).toBeInTheDocument();
    const cue = screen.getByRole('status').textContent ?? '';
    expect(cue).not.toBe('');
    const answer = [...golden.words.values()].find((word) =>
      word.senses[0]?.meaningAz.includes(cue),
    )?.lemma;
    if (!answer) throw new Error(`no word for the cue ${cue}`);
    await user.type(field, answer);
    expect(await screen.findByLabelText('Xal: 10')).toBeInTheDocument();
  });
});
