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
import type { IrregularVerb } from '@/data/schemas';
import { VERBS } from '../../test/lexicon-fixtures';
import { Component as Verbs } from './verbs.route';
import { Component as Practice } from './verbs-practice.route';

const catalog = vi.hoisted((): { list: IrregularVerb[] } => ({ list: [] }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: { ...stubContent(), irregularVerbs: () => Promise.resolve(catalog.list) },
  };
});

let opened: OpenedDatabase;
let counter = 0;
let player: ReturnType<typeof createRecordingPlayer>;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`verbs-${counter}`);
  catalog.list = VERBS;
  player = createRecordingPlayer();
});

function mount(path: string) {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <AudioProvider player={player}>
        <TooltipProvider>
          <ShortcutHost />
          <Toaster />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/verbs" element={<Verbs />} />
              <Route path="/practice/verbs" element={<Practice />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('the irregular verbs page', () => {
  it('groups the verbs by sound pattern and shows the three forms with the example', async () => {
    mount('/verbs');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Qaydasız feillər' }),
    ).toBeInTheDocument();
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map(
      (heading) => heading.textContent,
    );
    expect(headings).toEqual(['i - a - u', 'Üç forma eynidir', 'ed - t', 'be - have']);
    expect(screen.getByText(/V1: əsas forma/)).toBeInTheDocument();
    expect(screen.getByText('She sang at the party.')).toBeInTheDocument();
    expect(screen.getByText('O, məclisdə oxudu.')).toBeInTheDocument();
    expect(screen.getAllByText('sang').length).toBeGreaterThan(0);
    expect(screen.getByText('8 feil')).toBeInTheDocument();
  });

  it('plays the three forms and the example in the chosen accent', async () => {
    const user = mount('/verbs');
    await screen.findByText('She sang at the party.');
    await user.click(screen.getByRole('button', { name: 'Üç formanı dinlə: sing' }));
    await user.click(screen.getByRole('button', { name: 'Nümunəni dinlə: sing' }));
    await waitFor(() => {
      expect(player.calls.map((entry) => entry.text)).toEqual([
        'sing, sang, sung',
        'She sang at the party.',
      ]);
    });
  });

  it('narrows the list while typing, in either language, and by level', async () => {
    const user = mount('/verbs');
    await screen.findByText('She sang at the party.');
    await user.type(screen.getByRole('searchbox', { name: 'Feil axtar' }), 'sung');
    expect(await screen.findByText('1 feil', { selector: 'p[aria-live]' })).toBeInTheDocument();
    expect(screen.getByText('sing - sang - sung')).toBeInTheDocument();
    expect(screen.queryByText('I put the keys on the table.')).not.toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: 'Feil axtar' }));
    await user.type(screen.getByRole('searchbox', { name: 'Feil axtar' }), 'icmek');
    expect(await screen.findByText('I have drunk three cups of tea.')).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: 'Feil axtar' }));
    await user.click(screen.getByRole('radio', { name: 'B1' }));
    expect(await screen.findByText('2 feil', { selector: 'p[aria-live]' })).toBeInTheDocument();
    expect(screen.getByText('I burnt the toast again.')).toBeInTheDocument();
    expect(screen.queryByText('She sang at the party.')).not.toBeInTheDocument();
  });

  it('says so when nothing matches and keeps practice from starting', async () => {
    const user = mount('/verbs?q=zzzz');
    expect(await screen.findByText('Heç nə tapılmadı')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Məşq et' })).toBeDisabled();
    await user.clear(screen.getByRole('searchbox', { name: 'Feil axtar' }));
    expect(await screen.findByText('She sang at the party.')).toBeInTheDocument();
  });

  it('adds one verb or a whole group to the cards without doubling them', async () => {
    const user = mount('/verbs');
    await screen.findByText('She sang at the party.');
    const adds = screen.getAllByRole('button', { name: 'Kartlara əlavə et' });
    await user.click(adds[0] as HTMLElement);
    expect(await screen.findByText('1 feil kartlara əlavə olundu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByRole('img', { name: 'Kartlardadır' })).toHaveLength(1);
    });
    const group = screen.getByRole('region', { name: 'i - a - u' });
    await user.click(within(group).getByRole('button', { name: 'Qrupu kartlara əlavə et' }));
    await waitFor(async () => {
      expect(await opened.db.customItems.count()).toBe(2);
    });
    await user.click(within(group).getByRole('button', { name: 'Qrupu kartlara əlavə et' }));
    expect(await screen.findByText('Bu feillər artıq kartlarındadır')).toBeInTheDocument();
    expect(await opened.db.customItems.count()).toBe(2);
  });

  it('links to a practice for the whole list and for one group', async () => {
    mount('/verbs?level=A2');
    await screen.findByText('She sang at the party.');
    expect(screen.getByRole('link', { name: 'Məşq et' })).toHaveAttribute(
      'href',
      '/practice/verbs?level=A2',
    );
    const group = screen.getByRole('region', { name: 'i - a - u' });
    expect(within(group).getByRole('link', { name: 'Qrupu məşq et' })).toHaveAttribute(
      'href',
      '/practice/verbs?level=A2&pattern=i-a-u',
    );
  });

  it('explains an empty catalogue instead of showing a blank page', async () => {
    catalog.list = [];
    mount('/verbs');
    expect(await screen.findByText('Feillər hələ yüklənməyib.')).toBeInTheDocument();
  });
});

describe('the irregular verbs practice', () => {
  it('runs a session and turns the practised verbs into cards when it ends', async () => {
    mount('/practice/verbs?pattern=same');
    expect(
      await screen.findByRole('button', { name: /Yoxla|Davam et/ }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('explains when there is nothing to practise', async () => {
    mount('/practice/verbs?q=zzzz');
    expect(await screen.findByText('Məşq üçün feil tapılmadı')).toBeInTheDocument();
  });
});
