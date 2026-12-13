import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Achievement } from '@/data/schemas';
import { Component as Certificate } from './certificate.route';
import { Component as Passport } from './passport.route';
import { levelOfTask } from './passport-data';
import { loadStamps, saveStamp } from './stamps';

const defs = vi.hoisted((): { achievements: Achievement[]; checkpoint: unknown } => ({
  achievements: [],
  checkpoint: null,
}));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: {
      ...stubContent(),
      achievements: () => Promise.resolve(defs.achievements),
      checkpoint: () => Promise.resolve(defs.checkpoint),
    },
  };
});

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

let opened: OpenedDatabase;
let counter = 0;
const now = new Date('2026-12-10T10:00:00Z');

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`passport-${counter}`);
  const entry = (id: string, rule: unknown, patch: Partial<Achievement> = {}): Achievement => ({
    id,
    group: 'journey',
    titleAz: `Ad ${id}`,
    descriptionAz: `Təsvir ${id}`,
    icon: 'footprints',
    rule: rule as Achievement['rule'],
    ...patch,
  });
  defs.achievements = [
    entry('ach-first', { kind: 'lessons', count: 1 }),
    entry('ach-many', { kind: 'lessons', count: 50 }, { group: 'skills' }),
    entry('ach-night', { kind: 'night-lesson' }, { group: 'secret', secret: true }),
  ];
  defs.checkpoint = null;
});

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/passport" element={<Passport />} />
            <Route path="/passport/certificate/:level" element={<Certificate />} />
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('stamps', () => {
  it('saves a stamp, keeps the first date and the best score, and ignores broken data', async () => {
    expect(await loadStamps(opened.db)).toEqual({});
    await saveStamp(
      opened.db,
      'A0',
      { date: '2026-12-01', score: 0.74, sections: { grammar: 0.7 } },
      now,
    );
    const second = await saveStamp(
      opened.db,
      'A0',
      { date: '2026-12-09', score: 0.9, sections: { grammar: 0.9 } },
      now,
    );
    expect(second).toMatchObject({ date: '2026-12-01', score: 0.9 });
    expect((await loadStamps(opened.db)).A0?.sections).toEqual({ grammar: 0.9 });
    await opened.db.settings.put({
      key: 'stamps',
      value: { A0: 'bad', A1: { date: 5 } },
      updatedAt: now.toISOString(),
    });
    expect(await loadStamps(opened.db)).toEqual({});
  });

  it('finds the level of a writing task from its id or its template', () => {
    expect(levelOfTask('ex-a1-03-044')).toBe('A1');
    expect(levelOfTask('t-intro-email')).not.toBeNull();
    expect(levelOfTask('unknown')).toBeNull();
  });
});

describe('the passport page', () => {
  it('shows a page per level, the stamp of a passed level and a start button when a checkpoint exists', async () => {
    defs.checkpoint = { level: 'A1' };
    await saveStamp(opened.db, 'A1', { date: '2026-12-01', score: 0.82, sections: {} }, now);
    mount('/passport');
    const region = await screen.findByRole('region', { name: 'A1 səviyyəsi' });
    expect(
      within(region).getByText('1 dekabr 2026 tarixində keçildi', { exact: false }),
    ).toBeInTheDocument();
    expect(within(region).getByText(/Nəticə: 82 faiz/)).toBeInTheDocument();
    expect(within(region).getByRole('link', { name: 'Sertifikat' })).toHaveAttribute(
      'href',
      '/passport/certificate/a1',
    );
  });

  it('offers the checkpoint for a level without a stamp and says it is coming when there is none', async () => {
    defs.checkpoint = { level: 'A1' };
    mount('/passport');
    const region = await screen.findByRole('region', { name: 'A1 səviyyəsi' });
    expect(within(region).getByText('Hələ yoxlamadan keçilməyib')).toBeInTheDocument();
    expect(within(region).getByRole('link', { name: 'Yoxlamaya başla' })).toHaveAttribute(
      'href',
      '/checkpoint/a1',
    );
  });

  it('says the checkpoint is coming when the level has none', async () => {
    mount('/passport');
    const region = await screen.findByRole('region', { name: 'A1 səviyyəsi' });
    expect(within(region).getByText('Yoxlama tezliklə')).toBeInTheDocument();
  });

  it('shows the first and the latest thing written at the level', async () => {
    const attempt = (given: string, ts: string) => ({
      exerciseId: 'ex-a1-01-034',
      type: 'free-write' as const,
      ts,
      correct: true,
      given,
      errorTags: [],
      ms: 1000,
      hintsUsed: 0,
      translationPeeks: 0,
    });
    await opened.db.attempts.bulkAdd([
      attempt('I am Kamran.', '2026-12-01T10:00:00.000Z'),
      attempt('I work with music and code.', '2026-12-09T10:00:00.000Z'),
    ]);
    mount('/passport');
    const region = await screen.findByRole('region', { name: 'A1 səviyyəsi' });
    expect(within(region).getByText('I am Kamran.')).toBeInTheDocument();
    expect(within(region).getByText('I work with music and code.')).toBeInTheDocument();
  });

  it('lists achievements by group with earned dates, progress and a hidden secret one', async () => {
    await opened.db.achievements.put({ id: 'ach-first', earnedAt: '2026-12-02T10:00:00.000Z' });
    await opened.db.unitProgress.put({
      unitId: 'u-a0-01',
      lessonsDone: ['l-a0-01-1'],
      unlocked: true,
    });
    const user = mount('/passport');
    await user.click(await screen.findByRole('tab', { name: 'Nailiyyətlər' }));
    expect(await screen.findByText('1 / 3 qazanılıb')).toBeInTheDocument();
    expect(screen.getByText('2 dekabr 2026 tarixində qazanıldı')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Səyahət' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Bacarıqlar' })).toBeInTheDocument();
    expect(screen.getByText('1 / 50')).toBeInTheDocument();
    expect(screen.getByText('Gizli nailiyyət')).toBeInTheDocument();
    expect(screen.queryByText('Təsvir ach-night')).not.toBeInTheDocument();
  });
});

describe('the certificate', () => {
  it('prints a passed level with its score and says it is not an official certificate', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      name: 'Asif',
      startLevel: 'A0',
      startUnitId: 'u-a0-01',
      goals: [],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    await saveStamp(
      opened.db,
      'A1',
      { date: '2026-12-01', score: 0.82, sections: { grammar: 0.8, listening: 0.9 } },
      now,
    );
    mount('/passport/certificate/a1');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Səviyyə yoxlaması sertifikatı' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Verilir: Asif')).toBeInTheDocument();
    expect(screen.getByText('Ümumi nəticə: 82 faiz')).toBeInTheDocument();
    expect(
      screen.getByText('NarEnglish daxili yoxlaması. Bu, rəsmi sertifikat deyil.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Çap et' })).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
  });

  it('refuses a level that has no stamp', async () => {
    mount('/passport/certificate/a1');
    expect(
      await screen.findByText('Bu səviyyənin yoxlamasından hələ keçməmisən.'),
    ).toBeInTheDocument();
  });
});
