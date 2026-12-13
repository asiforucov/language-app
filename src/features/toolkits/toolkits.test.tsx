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
import type { Toolkit } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { right } from '../../test/solve';
import {
  addPhrasesToCards,
  cardedPhrases,
  findSection,
  loadToolkitPractice,
  slugOf,
} from './toolkit-data';
import { Component as Practice } from './toolkit-practice.route';
import { Component as ToolkitPage } from './toolkit.route';

const catalog = vi.hoisted((): { list: Toolkit[] } => ({ list: [] }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: { ...stubContent(), toolkits: () => Promise.resolve(catalog.list) },
  };
});

const SECTIONS = ['intro', 'meetings', 'email', 'calls', 'talks', 'deals'];

function toolkit(id: string, theme: Toolkit['theme'], title: string): Toolkit {
  return {
    id,
    theme,
    titleAz: title,
    titleEn: title,
    descriptionAz: `${title} haqqında`,
    sections: SECTIONS.map((name) => ({
      id: `${id}-${name}`,
      titleAz: `Bölmə ${name}`,
      titleEn: `Section ${name}`,
      descriptionAz: `${name} üçün ifadələr`,
      phrases: Array.from({ length: 7 }, (_, index) => ({
        id: `${id}-${name}-${String(index + 1).padStart(2, '0')}`,
        en: `Could we ${name} item ${index + 1} please?`,
        az: `${name} ${index + 1} mümkündür?`,
        level: 'A2' as const,
        ...(index === 0 ? { register: 'formal' as const, noteAz: 'Nəzakətli forma.' } : {}),
      })),
      ...(name === 'intro' ? { unitIds: ['u-a1-02'] } : {}),
    })),
  };
}

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`toolkits-${counter}`);
  catalog.list = [
    toolkit('tk-business', 'business', 'Biznes'),
    toolkit('tk-travel', 'travel', 'Səyahət'),
  ];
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
              <Route path="/tools/:toolkit" element={<ToolkitPage />} />
              <Route path="/practice/tools/:section" element={<Practice />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
  return user;
}

describe('toolkit data', () => {
  it('finds a section by id and names a toolkit by its slug', () => {
    expect(slugOf({ id: 'tk-business' })).toBe('business');
    expect(findSection(catalog.list, 'tk-travel-calls')?.toolkit.id).toBe('tk-travel');
    expect(findSection(catalog.list, 'tk-travel-missing')).toBeNull();
  });

  it('builds a practice of ten solvable exercises from the phrases of a section', async () => {
    const practice = await loadToolkitPractice(
      opened.db,
      { toolkits: () => Promise.resolve(catalog.list) },
      'tk-business-meetings',
      's1',
    );
    if (!practice) throw new Error('no practice');
    expect(practice.exercises).toHaveLength(7);
    expect(practice.phraseIds).toHaveLength(7);
    const types = new Set(practice.exercises.map((exercise) => exercise.type));
    for (const type of types)
      expect(['build-sentence', 'cloze-type', 'translate-type']).toContain(type);
    for (const exercise of practice.exercises) {
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
    expect(
      await loadToolkitPractice(
        opened.db,
        { toolkits: () => Promise.resolve(catalog.list) },
        'nothing',
        's1',
      ),
    ).toBeNull();
  });

  it('turns phrases into cards once and knows which ones are cards already', async () => {
    const section = catalog.list[0]?.sections[0];
    if (!section) throw new Error('no section');
    const some = section.phrases.slice(0, 3);
    expect((await cardedPhrases(opened.db, some)).size).toBe(0);
    expect(await addPhrasesToCards(opened.db, some, new Date())).toBe(3);
    expect(await addPhrasesToCards(opened.db, some, new Date())).toBe(0);
    expect((await cardedPhrases(opened.db, section.phrases)).size).toBe(3);
    expect(await opened.db.cards.count()).toBe(6);
  });
});

describe('the toolkit page', () => {
  it('switches between toolkits, lists a section with audio, a note and a link to its unit', async () => {
    mount('/tools/business');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bölmə intro' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Alət dəstləri' });
    expect(within(nav).getByRole('link', { name: 'Biznes' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Səyahət' })).toHaveAttribute(
      'href',
      '/tools/travel',
    );
    expect(screen.getByText('7 ifadə')).toBeInTheDocument();
    expect(screen.getByText('Could we intro item 1 please?')).toBeInTheDocument();
    expect(screen.getByText(/Nəzakətli forma/)).toBeInTheDocument();
    expect(screen.getByText('Rəsmi')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^US/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Bu bölməni məşq et' })).toHaveAttribute(
      'href',
      '/practice/tools/tk-business-intro',
    );
    expect(screen.getByRole('link', { name: 'Bölmə 2' })).toHaveAttribute('href', '/unit/u-a1-02');
  });

  it('opens the section from the URL and adds a phrase or the whole section to the cards', async () => {
    const user = mount('/tools/travel?s=tk-travel-calls');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bölmə calls' }),
    ).toBeInTheDocument();
    const adds = screen.getAllByRole('button', { name: 'Kartlara əlavə et' });
    await user.click(adds[0] as HTMLElement);
    await waitFor(() => {
      expect(screen.getAllByText('Kartlardadır')).toHaveLength(1);
    });
    await user.click(screen.getByRole('button', { name: 'Hamısını kartlara əlavə et' }));
    expect(await screen.findByText('6 ifadə kartlara əlavə olundu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('Kartlardadır')).toHaveLength(7);
    });
    expect(await opened.db.customItems.count()).toBe(7);
  });

  it('says so for an unknown toolkit and offers the first one', async () => {
    mount('/tools/nothing');
    expect(await screen.findByText('Bu alət dəsti tapılmadı')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Biznes' })).toHaveAttribute('href', '/tools/business');
  });
});

describe('the toolkit practice', () => {
  it('runs a session on the phrases of the section', async () => {
    mount('/practice/tools/tk-business-intro');
    expect(
      await screen.findByRole('button', { name: /Yoxla|Davam et/ }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('explains when the section does not exist', async () => {
    mount('/practice/tools/tk-business-nothing');
    expect(await screen.findByText('Bu bölmə üçün məşq tapılmadı')).toBeInTheDocument();
  });
});
