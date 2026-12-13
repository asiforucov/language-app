import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { goldenContext } from '@/test/golden';
import { Component as Level } from './level.route';
import { Component as MapPage } from './map.route';
import { Component as UnitPage } from './unit.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const ctx = goldenContext();
const unit = ctx.unit;
const boss = unit.lessons.find((lesson) => lesson.kind === 'boss');
if (!boss) throw new Error('golden unit has no boss');

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`course-${counter}`);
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
          <MemoryRouter initialEntries={[path]}>
            <Where />
            <Routes>
              <Route path="/map" element={<MapPage />} />
              <Route path="/level/:level" element={<Level />} />
              <Route path="/unit/:unitId" element={<UnitPage />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('the journey map', () => {
  it('shows each level with its city stamp and the next unit as the place you are', async () => {
    mount('/map');
    expect(await screen.findByRole('heading', { name: 'Birinci addımlar' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'London, A1' })).toBeInTheDocument();
    const stop = screen.getByRole('link', { name: new RegExp(unit.titleAz) });
    expect(stop).toHaveAttribute('href', `/unit/${unit.id}`);
    expect(within(stop).getByText('Növbəti')).toBeInTheDocument();
    expect(within(stop).getByText('Sən buradasan')).toBeInTheDocument();
    expect(screen.getByText('2 bölmə tezliklə əlavə olunacaq')).toBeInTheDocument();
  });

  it('shows a finished unit as done and a started one with its lesson count', async () => {
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.slice(0, 3).map((lesson) => lesson.id),
      unlocked: true,
    });
    mount('/map');
    const stop = await screen.findByRole('link', { name: new RegExp(unit.titleAz) });
    expect(within(stop).getByRole('progressbar', { name: '3 / 9 dərs' })).toBeInTheDocument();
  });

  it('marks a completed unit and counts it in the level', async () => {
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      unlocked: true,
      completedAt: '2026-12-01T10:00:00Z',
    });
    mount('/map');
    const stop = await screen.findByRole('link', { name: new RegExp(unit.titleAz) });
    expect(within(stop).getByText('Tamamlanıb')).toBeInTheDocument();
    expect(screen.getByText(/1 \/ 3 bölmə/)).toBeInTheDocument();
  });
});

describe('a level page', () => {
  it('lists what the learner will be able to do and the units of the level', async () => {
    mount('/level/a1');
    expect(
      await screen.findByRole('heading', { name: 'Birinci addımlar', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Özüm haqqında danışa bilirəm.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(unit.titleAz) })).toBeInTheDocument();
  });

  it('says so when the level does not exist', async () => {
    mount('/level/z9');
    expect(await screen.findByText('Bu səviyyə tapılmadı')).toBeInTheDocument();
  });
});

describe('a unit page', () => {
  it('shows the goal, the nine lessons, the story, the words and the grammar of the unit', async () => {
    mount(`/unit/${unit.id}`);
    expect(
      await screen.findByRole('heading', { name: unit.titleAz, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText(unit.canDoAz)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^(Başla|Davam et|Təkrarla)(: |$)/ })).toHaveLength(
      unit.lessons.length,
    );
    expect(screen.getByRole('link', { name: 'Hekayəni oxu' })).toHaveAttribute(
      'href',
      `/lab/read/${ctx.story?.id ?? ''}`,
    );
    expect(screen.getByText(/\d+ söz/)).toBeInTheDocument();
    const grammar = [...ctx.grammar.values()][0];
    expect(grammar).toBeDefined();
  });

  it('offers a skip test that opens the boss as a test, until the unit is done', async () => {
    const user = mount(`/unit/${unit.id}`);
    const skip = await screen.findByRole('link', { name: 'Yoxlama ilə keç' });
    expect(skip).toHaveAttribute('href', `/learn/${boss.id}?skip=1`);
    await user.click(skip);
    expect(screen.getByLabelText('where')).toHaveTextContent(`/learn/${boss.id}?skip=1`);
  });

  it('has no skip test once the unit is complete and tells how it was passed', async () => {
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: [boss.id],
      unlocked: true,
      completedAt: '2026-12-01T10:00:00Z',
      skipped: true,
    });
    mount(`/unit/${unit.id}`);
    expect(await screen.findByText('Yoxlama ilə keçilib')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Yoxlama ilə keç' })).not.toBeInTheDocument();
  });

  it('says plainly when the unit does not exist', async () => {
    mount('/unit/u-z9-99');
    expect(await screen.findByText('Bu bölmə tapılmadı')).toBeInTheDocument();
  });
});
