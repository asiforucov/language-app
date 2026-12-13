import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { TooltipProvider } from '@/components/ui/Tooltip';
import type { MissionBlock } from '@/engine/session-builder';
import type { TodayBlock, TodayData } from './mission-service';
import { TodayView } from './TodayView';

function block(overrides: Partial<TodayBlock> & Pick<TodayBlock, 'id' | 'kind'>): TodayBlock {
  const payload: MissionBlock['payload'] =
    overrides.kind === 'lesson'
      ? { kind: 'lesson', lessonIds: ['l-a0-01-2', 'l-a0-01-3'], newCards: 25 }
      : overrides.kind === 'review'
        ? { kind: 'review', cardIds: ['a', 'b'], rounds: 1 }
        : { kind: 'warmup', phraseId: null, cardIds: ['a'] };
  return {
    strand: 'language',
    minutes: 10,
    payload,
    status: 'todo',
    href: '/learn/l-a0-01-2',
    titles: [],
    ...overrides,
  };
}

function data(overrides: Partial<TodayData> = {}): TodayData {
  const blocks = overrides.blocks ?? [
    block({ id: '2026-12-10-warmup-1', kind: 'warmup', minutes: 3, href: '/review?warmup=1' }),
    block({
      id: '2026-12-10-lesson-2',
      kind: 'lesson',
      minutes: 57,
      titles: ['Sözlər 1', 'Hərflər'],
    }),
  ];
  return {
    date: '2026-12-10',
    mission: { date: '2026-12-10', dayType: 'normal', blocks, estimatedMinutes: 60, reasons: [] },
    blocks,
    goalMinutes: 60,
    minutesToday: 0,
    streak: { current: 0, status: 'none', freezes: 0 },
    due: 0,
    forecast: Array.from({ length: 7 }, (_, index) => ({
      date: `2026-12-${String(10 + index)}`,
      due: 0,
    })),
    unit: { id: 'u-a0-01', titleAz: 'Səslər və hərflər 1' },
    next: { lessonId: 'l-a0-01-4', titleAz: 'Sözlər 2', unitId: 'u-a0-01', started: false },
    name: null,
    side: { story: null, media: null, pace: null, idea: null },
    ...overrides,
  };
}

function view(value: TodayData, onShortDay = vi.fn()) {
  render(
    <MemoryRouter>
      <TodayView data={value} onShortDay={onShortDay} />
    </MemoryRouter>,
  );
  return onShortDay;
}

describe('the Today screen', () => {
  it('leads with the first open block and shows no quota before anything is done', () => {
    view(data());
    expect(screen.getByRole('heading', { level: 1, name: 'Bu gün' })).toBeInTheDocument();
    const rows = screen.getAllByRole('listitem').filter((row) => within(row).queryByRole('link'));
    const first = within(rows[0] as HTMLElement).getByRole('link', { name: 'Başla' });
    expect(first).toHaveAttribute('href', '/review?warmup=1');
    expect(screen.queryByText(/öyrəndin/)).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText('Davam etmək istəyirsən?')).not.toBeInTheDocument();
  });

  it('names the first lesson and counts the rest instead of listing them all', () => {
    view(data());
    expect(screen.getByText('Sözlər 1')).toBeInTheDocument();
    expect(screen.getByText('+1 dərs')).toBeInTheDocument();
    expect(screen.queryByText(/Sözlər 1, Hərflər/)).not.toBeInTheDocument();
  });

  it('says what was learned once there is something to say, and welcomes more past the goal', () => {
    view(data({ minutesToday: 22.4 }));
    expect(screen.getByText('Bu gün 22 dəq öyrəndin')).toBeInTheDocument();
  });

  it('never calls the goal a limit: reaching it only invites the learner to go on', () => {
    view(data({ minutesToday: 75 }));
    expect(
      screen.getByText('Hədəfi tamamladın. İstəsən davam et, limit yoxdur.'),
    ).toBeInTheDocument();
  });

  it('offers the next lesson and more review the moment every block is done', () => {
    const done = [
      block({ id: '2026-12-10-lesson-1', kind: 'lesson', status: 'done', titles: ['Sözlər 1'] }),
    ];
    view(data({ blocks: done, due: 14 }));
    expect(screen.getByRole('heading', { name: 'Davam etmək istəyirsən?' })).toBeInTheDocument();
    expect(screen.getByText('Limit yoxdur. İstədiyin qədər öyrən.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Növbəti dərs' })).toHaveAttribute(
      'href',
      '/learn/l-a0-01-4',
    );
    expect(screen.getByRole('link', { name: 'Daha təkrar et' })).toHaveAttribute('href', '/review');
    expect(screen.getByText('Tamamlanıb')).toBeInTheDocument();
  });

  it('is never empty: with no blocks left it still offers the next lesson', () => {
    view(data({ blocks: [] }));
    expect(screen.getByRole('heading', { name: 'Davam etmək istəyirsən?' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Növbəti dərs' })).toBeInTheDocument();
  });

  it('with nothing at all to do says so calmly and points to the map', () => {
    view(data({ blocks: [], next: null }));
    expect(screen.getByText('Hələlik yeni dərs yoxdur')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yol xəritəsi' })).toHaveAttribute('href', '/map');
  });

  it('shows the calm catch-up note and a short day button that does what it says', async () => {
    const value = data();
    const mission = {
      ...value.mission,
      dayType: 'catch-up' as const,
      reasons: [{ code: 'catch-up' as const }],
    };
    const onShortDay = view({ ...value, mission });
    expect(screen.getByText(/Bir az ara olub, eybi yoxdur/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Qısa gün' }));
    expect(onShortDay).toHaveBeenCalledTimes(1);
  });

  it('mentions streak protection only while the streak is waiting for today', () => {
    view(data({ streak: { current: 5, status: 'waiting', freezes: 2 } }));
    expect(screen.getByText('Seriya qoruması: 2')).toBeInTheDocument();
  });

  it('keeps streak protection quiet on an ordinary day', () => {
    view(data({ streak: { current: 5, status: 'active', freezes: 2 } }));
    expect(screen.queryByText(/Seriya qoruması/)).not.toBeInTheDocument();
    expect(screen.getByText('Bu gün seriyaya əlavə olundu.')).toBeInTheDocument();
  });

  it('shows due cards as ready, not as a debt, and starts a review from the side panel', () => {
    view(data({ due: 62 }));
    expect(screen.getByText('Təkrar üçün 62 kart hazırdır')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Təkrara başla' })).toHaveAttribute('href', '/review');
  });
});

describe('the blocks that bring the strands', () => {
  function row(name: string) {
    return screen.getAllByRole('listitem').find((item) => within(item).queryByText(name));
  }

  it('shows the phrase of the day on the warm-up and plays it on request', async () => {
    const player = createRecordingPlayer();
    const warmup = block({
      id: '2026-12-10-warmup-1',
      kind: 'warmup',
      payload: {
        kind: 'warmup',
        phraseId: 'ch-repeat',
        phrase: { en: 'Could you repeat that, please?', az: 'Bir də təkrar edərsən?' },
        cardIds: ['a'],
      },
    });
    render(
      <MemoryRouter>
        <TooltipProvider>
          <AudioProvider player={player}>
            <TodayView data={data({ blocks: [warmup] })} onShortDay={vi.fn()} />
          </AudioProvider>
        </TooltipProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Günün ifadəsi')).toBeInTheDocument();
    expect(screen.getByText('Could you repeat that, please?')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Bir də təkrar edərsən?')).toHaveAttribute('lang', 'az');
    await userEvent.click(
      screen.getByRole('button', { name: 'Dinlə: Could you repeat that, please?' }),
    );
    expect(player.calls.map((call) => call.text)).toEqual(['Could you repeat that, please?']);
  });

  it('names the listening, speaking, game and level check blocks and opens their pages', () => {
    const blocks = [
      block({
        id: '2026-12-10-input-1',
        kind: 'input',
        strand: 'input',
        minutes: 6,
        titles: ['Kafedə sifariş'],
        href: '/practice/listen/episode?kind=dl-a1-03-1',
        payload: {
          kind: 'input',
          item: { id: 'dl-a1-03-1', kind: 'dialogue', minutes: 6, done: false },
        },
      }),
      block({
        id: '2026-12-10-input-2',
        kind: 'input',
        strand: 'input',
        minutes: 5,
        href: '/practice/listen/numbers?kind=price',
        payload: {
          kind: 'input',
          item: { id: 'ls-numbers', kind: 'listening', minutes: 5, done: false },
        },
      }),
      block({
        id: '2026-12-10-output-3',
        kind: 'output',
        strand: 'output',
        minutes: 6,
        titles: ['Salamlaşma'],
        href: '/practice/speak/roleplay?kind=dl-a1-03-2',
        payload: {
          kind: 'output',
          task: { id: 'dl-a1-03-2', kind: 'roleplay', minutes: 6, done: false },
        },
      }),
      block({
        id: '2026-12-10-game-4',
        kind: 'game',
        strand: 'fluency',
        minutes: 5,
        href: '/games/hunt',
        payload: { kind: 'game', gameId: 'hunt' },
      }),
      block({
        id: '2026-12-10-checkpoint-5',
        kind: 'checkpoint',
        minutes: 15,
        href: '/checkpoint/a0',
        payload: { kind: 'checkpoint', level: 'A0' },
      }),
    ];
    view(data({ blocks }));
    const dialogue = row('Kafedə sifariş');
    expect(within(dialogue as HTMLElement).getByText('Dinlə')).toBeInTheDocument();
    expect(within(dialogue as HTMLElement).getByRole('link', { name: 'Başla' })).toHaveAttribute(
      'href',
      '/practice/listen/episode?kind=dl-a1-03-1',
    );
    expect(within(row('Rəqəmlər və hərflər') as HTMLElement).getByRole('link')).toHaveAttribute(
      'href',
      '/practice/listen/numbers?kind=price',
    );
    const roleplay = row('Salamlaşma');
    expect(within(roleplay as HTMLElement).getByText('Rol oyunu')).toBeInTheDocument();
    expect(within(row('Qulaq ovu') as HTMLElement).getByRole('link')).toHaveAttribute(
      'href',
      '/games/hunt',
    );
    const check = row('Səviyyə yoxlaması');
    expect(within(check as HTMLElement).getByText('A0')).toBeInTheDocument();
    expect(within(check as HTMLElement).getByRole('link')).toHaveAttribute(
      'href',
      '/checkpoint/a0',
    );
  });

  it('says why the light day looks the way it does', () => {
    const value = data();
    const mission = {
      ...value.mission,
      dayType: 'weekly' as const,
      reasons: [{ code: 'weekly' as const }],
    };
    view({ ...value, mission });
    expect(screen.getByText(/^Yüngül gün: yeni dərs yoxdur/)).toBeInTheDocument();
  });

  it('adds the ideas beside the mission only when there are some', () => {
    view(data());
    expect(screen.queryByRole('heading', { name: 'Əlavə təkliflər' })).not.toBeInTheDocument();
  });

  it('shows the ideas under the review panel when there are some', () => {
    view(
      data({
        side: {
          story: null,
          media: null,
          pace: null,
          idea: { key: 'today.real.objects', to: null },
        },
      }),
    );
    expect(screen.getByRole('heading', { name: 'Əlavə təkliflər' })).toBeInTheDocument();
    expect(screen.getByText(/Ətrafındakı beş əşyanın/)).toBeInTheDocument();
  });
});
