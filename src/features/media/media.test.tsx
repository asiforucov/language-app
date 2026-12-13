import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useShellStore } from '@/app/shell-store';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Resource } from '@/data/schemas';
import { filterResources, howToUse, linkOf, parseFilters, sortResources } from './media-data';
import { loadImmersion, logImmersion } from './immersion';
import { Component as Media } from './media.route';

const catalog = vi.hoisted((): { list: Resource[] } => ({ list: [] }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: { ...stubContent(), resources: () => Promise.resolve(catalog.list) },
  };
});

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

const make = (patch: Partial<Resource> & Pick<Resource, 'id' | 'title'>): Resource => ({
  type: 'youtube-channel',
  searchUrl: 'https://www.youtube.com/results?search_query=x',
  levels: ['A1', 'A2'],
  themes: ['daily'],
  accent: 'uk',
  descriptionAz: `Təsvir ${patch.title}`,
  howToUseAz: { A1: `A1 qayda ${patch.title}`, A2: `A2 qayda ${patch.title}` },
  ...patch,
});

const list: Resource[] = [
  make({ id: 'r-yt-a', title: 'Alpha channel', minutes: 6 }),
  make({
    id: 'r-film-b',
    title: 'Beta film',
    type: 'film',
    levels: ['B1', 'B2'],
    themes: ['film', 'people'],
    accent: 'us',
    minutes: 95,
    ageNote: '16+',
    howToUseAz: { B1: 'B1 qayda film' },
  }),
  make({
    id: 'r-song-c',
    title: 'Gamma song',
    type: 'song',
    levels: ['A2', 'B1'],
    themes: ['music'],
    accent: 'mixed',
    minutes: 4,
    howToUseAz: { B1: 'B1 qayda mahnı' },
  }),
  make({
    id: 'r-site-d',
    title: 'Delta site',
    type: 'website',
    levels: ['A1'],
    accent: 'other',
    url: 'https://example.com/direct',
  }),
];

let opened: OpenedDatabase;
let counter = 0;
const now = new Date('2026-12-10T10:00:00Z');

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`media-${counter}`);
  catalog.list = list;
  useShellStore.setState({ level: 'A1' });
});

function mount(path = '/media') {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/media" element={<Media />} />
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('media filters', () => {
  const all = { level: 'all', type: 'all', theme: 'all', accent: 'all', length: 'all' } as const;

  it('filters by level, type, topic, accent and length', () => {
    expect(filterResources(list, { ...all, level: 'A1' }).map((r) => r.id)).toEqual([
      'r-yt-a',
      'r-site-d',
    ]);
    expect(filterResources(list, { ...all, type: 'film' }).map((r) => r.id)).toEqual(['r-film-b']);
    expect(filterResources(list, { ...all, theme: 'music' }).map((r) => r.id)).toEqual([
      'r-song-c',
    ]);
    expect(filterResources(list, { ...all, accent: 'us' }).map((r) => r.id)).toEqual(['r-film-b']);
    expect(filterResources(list, { ...all, length: 'short' }).map((r) => r.id)).toEqual([
      'r-yt-a',
      'r-song-c',
    ]);
    expect(filterResources(list, { ...all, length: 'long' }).map((r) => r.id)).toEqual([
      'r-film-b',
    ]);
  });

  it('puts resources for the level first, then the nearest ones', () => {
    expect(sortResources(list, 'A1').map((r) => r.id)).toEqual([
      'r-yt-a',
      'r-site-d',
      'r-song-c',
      'r-film-b',
    ]);
    expect(sortResources(list, 'B2').map((r) => r.id)).toEqual([
      'r-film-b',
      'r-song-c',
      'r-yt-a',
      'r-site-d',
    ]);
  });

  it('puts what fits the learner first inside a level and never drops anything', () => {
    const daily = new Set(['daily']);
    expect(sortResources(list, 'A2').map((r) => r.id)).toEqual([
      'r-yt-a',
      'r-song-c',
      'r-film-b',
      'r-site-d',
    ]);
    expect(sortResources(list, 'A2', daily).map((r) => r.id)).toEqual([
      'r-yt-a',
      'r-song-c',
      'r-site-d',
      'r-film-b',
    ]);
    expect(sortResources(list, 'A2', new Set(['music'])).map((r) => r.id)).toEqual([
      'r-song-c',
      'r-yt-a',
      'r-film-b',
      'r-site-d',
    ]);
  });

  it('picks the how-to of the level, or the nearest lower one, or a higher one', () => {
    const film = list[1] as Resource;
    expect(howToUse(film, 'B1')?.level).toBe('B1');
    expect(howToUse(film, 'C1')?.level).toBe('B1');
    expect(howToUse(film, 'A1')?.level).toBe('B1');
    expect(howToUse({ ...film, howToUseAz: {} }, 'B1')).toBeNull();
  });

  it('reads filters from the URL and falls back to the learner level', () => {
    expect(parseFilters(new URLSearchParams(''), 'A2', list).level).toBe('A2');
    expect(parseFilters(new URLSearchParams('level=all'), 'A2', list).level).toBe('all');
    expect(
      parseFilters(new URLSearchParams('level=b1&type=film&accent=us'), 'A2', list),
    ).toMatchObject({
      level: 'B1',
      type: 'film',
      accent: 'us',
    });
    expect(parseFilters(new URLSearchParams('type=nonsense&theme=film'), 'A2', list)).toMatchObject(
      {
        type: 'all',
        theme: 'film',
      },
    );
  });

  it('prefers a verified direct link over the search link', () => {
    expect(linkOf(list[3] as Resource)).toBe('https://example.com/direct');
    expect(linkOf(list[0] as Resource)).toContain('youtube.com');
  });
});

describe('the immersion log', () => {
  it('stores an entry and gives half an XP per minute, then stops at 30 XP a day', async () => {
    const first = await logImmersion(
      opened.db,
      { what: 'Paddington', kind: 'film', minutes: 40 },
      now,
    );
    expect(first.xp).toBe(20);
    const second = await logImmersion(opened.db, { what: '', kind: 'video', minutes: 60 }, now);
    expect(second.xp).toBe(10);
    const third = await logImmersion(opened.db, { what: '', kind: 'video', minutes: 60 }, now);
    expect(third.xp).toBe(0);
    const rows = await opened.db.immersionLog.toArray();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      date: '2026-12-10',
      minutes: 40,
      kind: 'film',
      note: 'Paddington',
    });
    expect(rows[1]?.note).toBeUndefined();
    expect(await opened.db.xpLedger.where('source').startsWith('immersion:').count()).toBe(2);
  });

  it('refuses minutes outside 1 to 600', async () => {
    await expect(
      logImmersion(opened.db, { what: '', kind: 'film', minutes: 0 }, now),
    ).rejects.toThrow();
    await expect(
      logImmersion(opened.db, { what: '', kind: 'film', minutes: 601 }, now),
    ).rejects.toThrow();
  });

  it('adds up today, this week and everything', async () => {
    await opened.db.immersionLog.bulkAdd([
      { date: '2026-12-10', minutes: 30, kind: 'film' },
      { date: '2026-12-08', minutes: 20, kind: 'video' },
      { date: '2026-12-01', minutes: 10, kind: 'song' },
    ]);
    const summary = await loadImmersion(opened.db, now);
    expect(summary.today).toBe(30);
    expect(summary.week).toBe(50);
    expect(summary.hours).toBe(1);
    expect(summary.recent.map((row) => row.minutes)).toEqual([30, 20, 10]);
  });
});

describe('the media page', () => {
  it('lists the resources for the learner level with safe external links and a how-to', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Alpha channel' }),
    ).toBeInTheDocument();
    expect(screen.getByText('2 resurs')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Beta film' })).not.toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Aç: Alpha channel' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getAllByText('A1 qayda Alpha channel').length).toBeGreaterThan(0);
    expect(screen.getByText(/Yalnız öyrənənlər üçün kanallar/)).toBeInTheDocument();
  });

  it('lists what matches the interests first and says so, with a way to change them', async () => {
    useShellStore.setState({ level: 'A2' });
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      startLevel: 'A1',
      goals: [],
      interests: ['music'],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    mount('/media?level=all');
    await screen.findByRole('heading', { level: 3, name: 'Gamma song' });
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Gamma song',
      'Alpha channel',
      'Beta film',
      'Delta site',
    ]);
    expect(screen.getByText(/Maraqlarına uyğun olanlar öndədir/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Maraqlarını dəyiş' })).toHaveAttribute(
      'href',
      '/settings/learning',
    );
  });

  it('keeps the plain order and stays quiet without interests or when everything fits', async () => {
    useShellStore.setState({ level: 'A2' });
    mount('/media');
    await screen.findByRole('heading', { level: 3, name: 'Alpha channel' });
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Alpha channel',
      'Gamma song',
    ]);
    expect(screen.queryByText(/Maraqlarına uyğun olanlar öndədir/)).not.toBeInTheDocument();
  });

  it('does not claim an order when every listed resource fits', async () => {
    useShellStore.setState({ level: 'A2' });
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      startLevel: 'A1',
      goals: [],
      interests: ['music', 'film'],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    mount('/media?level=B1');
    await screen.findByRole('heading', { level: 3, name: 'Beta film' });
    expect(screen.queryByText(/Maraqlarına uyğun olanlar öndədir/)).not.toBeInTheDocument();
  });

  it('shows everything for all levels, an age note for the film and a reset when nothing matches', async () => {
    const user = mount('/media?level=all');
    expect(await screen.findByText('4 resurs')).toBeInTheDocument();
    expect(screen.getByText('16+')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Musiqi' }));
    expect(screen.getByText('1 resurs')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Gamma song' })).toBeInTheDocument();
    expect(screen.getByText(/lyricstraining\.com/)).toBeInTheDocument();
  });

  it('says so when no resource matches and offers a way out', async () => {
    mount('/media?level=C1');
    expect(
      await screen.findByText('Bu filtrə uyğun resurs yoxdur. Filtrləri azalt.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Filtrləri sıfırla' })).toHaveAttribute(
      'href',
      '/media?level=all',
    );
  });

  it('logs what was watched, shows the totals and lets the learner remove an entry', async () => {
    const user = mount();
    await user.click(await screen.findByRole('tab', { name: 'Jurnal' }));
    await user.type(await screen.findByLabelText('Nə'), 'Paddington');
    await user.type(screen.getByLabelText('Dəqiqə'), '30');
    await user.click(screen.getByRole('button', { name: 'Jurnala yaz' }));
    expect(await screen.findByText('Paddington', { selector: 'span' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('30 dəqiqə').length).toBeGreaterThan(0);
    });
    expect((await opened.db.immersionLog.toArray()).map((row) => row.minutes)).toEqual([30]);
    await user.click(screen.getByRole('button', { name: 'Qeydi sil: Paddington' }));
    await waitFor(async () => {
      expect(await opened.db.immersionLog.count()).toBe(0);
    });
  });

  it('asks for valid minutes instead of saving nothing', async () => {
    const user = mount();
    await user.click(await screen.findByRole('tab', { name: 'Jurnal' }));
    await user.click(await screen.findByRole('button', { name: 'Jurnala yaz' }));
    const field = screen.getByLabelText('Dəqiqə');
    expect(within(field.parentElement as HTMLElement).getByRole('alert')).toHaveTextContent(
      'Dəqiqəni 1 ilə 600 arasında bir ədəd kimi yaz.',
    );
    expect(await opened.db.immersionLog.count()).toBe(0);
  });
});
