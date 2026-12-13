import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { PhrasalVerb } from '@/data/schemas';
import { PHRASALS } from '../../test/lexicon-fixtures';
import { Component as PhrasalPage } from './phrasal.route';
import { Component as Practice } from './phrasal-practice.route';

const catalog = vi.hoisted((): { list: PhrasalVerb[] } => ({ list: [] }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: { ...stubContent(), phrasalVerbs: () => Promise.resolve(catalog.list) },
  };
});

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`phrasal-${counter}`);
  catalog.list = PHRASALS;
});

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
              <Route path="/phrasal" element={<PhrasalPage />} />
              <Route path="/practice/phrasal" element={<Practice />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('the phrasal verbs page', () => {
  it('groups verbs by particle, most common first, with the separable badge', async () => {
    mount('/phrasal');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Frazal feillər' }),
    ).toBeInTheDocument();
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map(
      (heading) => heading.textContent,
    );
    expect(headings).toEqual(['up3', 'after1', 'in1', 'off1', 'out1']);
    expect(screen.getByText('7 frazal feil', { selector: 'p[aria-live]' })).toBeInTheDocument();
    const up = screen.getByRole('region', { name: /^up/ });
    expect(within(up).getAllByText('Ayrılan')).toHaveLength(2);
    expect(within(up).getAllByText('Ayrılmayan')).toHaveLength(1);
    expect(screen.getByText(/Ayrılan: obyekt feillə hissəciyin arasına/)).toBeInTheDocument();
  });

  it('filters by particle chip, by topic and by a typed word', async () => {
    const user = mount('/phrasal');
    await screen.findByText("Don't give up on your dream.");
    await user.click(screen.getByRole('button', { name: /^in/ }));
    expect(
      await screen.findByText('1 frazal feil', { selector: 'p[aria-live]' }),
    ).toBeInTheDocument();
    expect(screen.getByText('You need to log in first.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hamısı' }));
    await user.type(screen.getByRole('searchbox', { name: 'Frazal feil axtar' }), 'sondur');
    expect(await screen.findByText('Please turn the light off.')).toBeInTheDocument();
    expect(screen.queryByText('You need to log in first.')).not.toBeInTheDocument();
  });

  it('shows the topic filter as a select', async () => {
    const user = mount('/phrasal');
    await screen.findByText("Don't give up on your dream.");
    await user.click(screen.getByRole('combobox', { name: 'Mövzu' }));
    await user.click(await screen.findByRole('option', { name: 'IT' }));
    expect(
      await screen.findByText('2 frazal feil', { selector: 'p[aria-live]' }),
    ).toBeInTheDocument();
    expect(screen.getByText('He set up the server last night.')).toBeInTheDocument();
  });

  it('adds the visible verbs to the cards once', async () => {
    const user = mount('/phrasal?topic=it');
    await screen.findByText('You need to log in first.');
    await user.click(screen.getByRole('button', { name: 'Görünənləri kartlara əlavə et' }));
    expect(await screen.findByText('2 frazal feil kartlara əlavə olundu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByRole('img', { name: 'Kartlardadır' })).toHaveLength(2);
    });
    await user.click(screen.getByRole('button', { name: 'Görünənləri kartlara əlavə et' }));
    expect(await screen.findByText('Bu feillər artıq kartlarındadır')).toBeInTheDocument();
    expect(await opened.db.customItems.count()).toBe(2);
  });

  it('keeps the filters in the practice link', async () => {
    mount('/phrasal?particle=up&topic=daily');
    await screen.findByText('I wake up at seven every day.');
    expect(screen.getByRole('link', { name: 'Məşq et' })).toHaveAttribute(
      'href',
      '/practice/phrasal?particle=up&topic=daily',
    );
  });

  it('says so when the filters match nothing', async () => {
    mount('/phrasal?particle=up&topic=home');
    expect(await screen.findByText('Heç nə tapılmadı')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Məşq et' })).toBeDisabled();
  });

  it('explains an empty catalogue', async () => {
    catalog.list = [];
    mount('/phrasal');
    expect(await screen.findByText('Frazal feillər hələ yüklənməyib.')).toBeInTheDocument();
  });
});

describe('the phrasal verbs practice', () => {
  it('runs a session on the filtered verbs', async () => {
    mount('/practice/phrasal?particle=up');
    expect(
      await screen.findByRole('button', { name: /Yoxla|Davam et/ }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('explains when the filters leave nothing to practise', async () => {
    mount('/practice/phrasal?q=zzzz');
    expect(await screen.findByText('Məşq üçün feil tapılmadı')).toBeInTheDocument();
  });
});
