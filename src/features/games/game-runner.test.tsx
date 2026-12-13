import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Exercise } from '@/data/schemas';
import { localDateKey } from '@/engine/dates';
import { createItemCards } from '@/engine/srs';
import { localTimeZone } from '@/lib/time-zone';
import { goldenContext } from '@/test/golden';
import { buildReviewData } from '../review/review-data';
import { FallingGame } from './FallingGame';
import { gameInfo, type GameInfo } from './game-core';
import { buildChoiceItems, type FallingItem, type KnownInput } from './game-items';
import { GameRunner } from './GameRunner';

const golden = goldenContext();
const words = [...golden.words.values()];
const chunks = [...golden.chunks.values()];
const data = buildReviewData(words, chunks, []);
const speed = gameInfo('speed');
const falling = gameInfo('falling');
if (!speed || !falling) throw new Error('missing game info');
const oneSecond: GameInfo = { ...speed, seconds: 1 };
const fallingOneSecond: GameInfo = { ...falling, seconds: 1 };

function known(): KnownInput {
  const now = new Date();
  return {
    cards: [
      ...words.flatMap((word) => createItemCards(`${word.id}#1`, 'word', word.cefr, now)),
      ...chunks.flatMap((chunk) => createItemCards(chunk.id, 'chunk', chunk.cefr, now)),
    ],
    sources: data.sources,
    words: new Map(words.map((word) => [word.id, word])),
    chunks: new Map(chunks.map((chunk) => [chunk.id, chunk])),
  };
}

type Meaning = Extract<Exercise, { type: 'mcq-meaning' }>;

function meaningQuestions(): Meaning[] {
  return buildChoiceItems('speed', known(), 12, 'runner').filter(
    (exercise): exercise is Meaning => exercise.type === 'mcq-meaning',
  );
}

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`game-runner-${counter}`);
});

function today(): string {
  return localDateKey(new Date(), localTimeZone());
}

function shell(children: React.ReactNode) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <ShortcutHost />
          <MemoryRouter>{children}</MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

function runner(exercises: Exercise[], onAgain: () => void = () => undefined) {
  return shell(
    <GameRunner
      gameId="speed"
      info={oneSecond}
      titleKey="games.speed.title"
      exercises={exercises}
      data={data}
      onAgain={onAgain}
      delay={10}
    />,
  );
}

const slow = { timeout: 4000 };

describe('a choice game round', () => {
  it('scores a right answer, keeps the record and pays XP once the round is over', async () => {
    const questions = meaningQuestions();
    expect(questions.length).toBeGreaterThan(0);
    const first = questions[0];
    if (!first) throw new Error('no question');
    const user = runner(questions);
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    await user.click(screen.getAllByRole('radio')[first.answer] as HTMLElement);
    expect(await screen.findByLabelText('Xal: 10')).toBeInTheDocument();
    expect(await screen.findByText('Raund bitdi', {}, slow)).toBeInTheDocument();
    expect(await screen.findByText('Yeni rekord')).toBeInTheDocument();
    expect(await screen.findByText(/XP qazandın/)).toBeInTheDocument();
    expect((await opened.db.settings.get('gameScores'))?.value).toEqual({ speed: 10 });
    const ledger = await opened.db.xpLedger
      .where('source')
      .equals(`game:speed:${today()}`)
      .toArray();
    expect(ledger).toHaveLength(1);
    expect(ledger[0]?.amount).toBeGreaterThanOrEqual(5);
    const attempts = await opened.db.attempts.toArray();
    expect(attempts.length).toBeGreaterThan(0);
    expect(attempts[0]?.type).toBe('mcq-meaning');
    expect((await opened.db.settings.get('gameStats'))?.value).toEqual({
      speed: { rounds: 1, answers: 1, right: 1 },
    });
  });

  it('lists the missed question with its right answer and gives no record for a zero score', async () => {
    const questions = meaningQuestions();
    const first = questions[0];
    if (!first) throw new Error('no question');
    const user = runner(questions);
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    const wrong = (first.answer + 1) % first.options.length;
    await user.click(screen.getAllByRole('radio')[wrong] as HTMLElement);
    expect(await screen.findByText('Raund bitdi', {}, slow)).toBeInTheDocument();
    expect(screen.getByText('Qaçırdığın suallar')).toBeInTheDocument();
    expect(screen.getByText(first.options[first.answer] as string)).toBeInTheDocument();
    expect(screen.queryByText('Yeni rekord')).not.toBeInTheDocument();
    expect(await screen.findByText(/XP qazandın/)).toBeInTheDocument();
    expect(await opened.db.settings.get('gameScores')).toBeUndefined();
  });

  it('writes nothing when no question was answered and lets the learner play again', async () => {
    const onAgain = vi.fn();
    const user = runner(meaningQuestions(), onAgain);
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    expect(await screen.findByText('Raund bitdi', {}, slow)).toBeInTheDocument();
    expect(screen.getByText('Heç sual cavablamadın. Bir də yoxla.')).toBeInTheDocument();
    expect(await opened.db.xpLedger.count()).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Yenə oyna' }));
    expect(onAgain).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Oyunlara qayıt' })).toHaveAttribute('href', '/games');
  });

  it('ends early when the questions run out', async () => {
    const first = meaningQuestions()[0];
    if (!first) throw new Error('no question');
    const user = shell(
      <GameRunner
        gameId="speed"
        info={speed}
        titleKey="games.speed.title"
        exercises={[first]}
        data={data}
        onAgain={() => undefined}
        delay={10}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    await user.click(screen.getAllByRole('radio')[first.answer] as HTMLElement);
    expect(await screen.findByText('Raund bitdi')).toBeInTheDocument();
    expect(screen.getByText('1 / 1')).toBeInTheDocument();
    expect(screen.getByText('Düzgün cavab')).toBeInTheDocument();
  });
});

describe('the falling words round', () => {
  const items: FallingItem[] = [
    { id: 'w-friend#1', cue: 'dost', answer: 'friend' },
    { id: 'w-teacher#1', cue: 'müəllim', answer: 'teacher' },
  ];

  it('accepts the typed word in any case, scores it and moves to the next word', async () => {
    const user = shell(
      <FallingGame
        gameId="falling"
        info={fallingOneSecond}
        items={items}
        onAgain={() => undefined}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    expect(screen.getByRole('status')).toHaveTextContent('dost');
    await user.type(screen.getByRole('textbox', { name: 'Sözü ingiliscə yaz' }), 'FRIEND');
    expect(await screen.findByLabelText('Xal: 10')).toBeInTheDocument();
    expect(await screen.findByText('müəllim', { selector: 'p' })).toBeInTheDocument();
    expect(await screen.findByText('Raund bitdi', {}, slow)).toBeInTheDocument();
    expect(await screen.findByText('Yeni rekord')).toBeInTheDocument();
    expect((await opened.db.settings.get('gameScores'))?.value).toEqual({ falling: 10 });
  });

  it('shows the three words left and a typed field that ignores a wrong word', async () => {
    const user = shell(
      <FallingGame
        gameId="falling"
        info={{ ...falling, seconds: 30 }}
        items={items}
        onAgain={() => undefined}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    expect(screen.getByRole('list', { name: 'Qalan can: 3' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Sözü ingiliscə yaz' }), 'frend');
    expect(screen.getByLabelText('Xal: 0')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('dost');
  });
});
