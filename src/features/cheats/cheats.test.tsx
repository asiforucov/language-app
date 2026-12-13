import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/Tooltip';
import type { IrregularVerb, PhrasalVerb, Toolkit } from '@/data/schemas';
import { PHRASALS, VERBS } from '../../test/lexicon-fixtures';
import { Component as Cheats } from './cheats.route';
import { parseSheet, pickSection } from './cheats-data';

const lists = vi.hoisted(
  (): { verbs: IrregularVerb[]; phrasal: PhrasalVerb[]; toolkits: Toolkit[] } => ({
    verbs: [],
    phrasal: [],
    toolkits: [],
  }),
);

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: {
      ...stubContent(),
      irregularVerbs: () => Promise.resolve(lists.verbs),
      phrasalVerbs: () => Promise.resolve(lists.phrasal),
      toolkits: () => Promise.resolve(lists.toolkits),
    },
  };
});

function toolkit(id: string, title: string): Toolkit {
  return {
    id,
    theme: 'business',
    titleAz: title,
    titleEn: title,
    descriptionAz: `${title} haqqında`,
    sections: ['one', 'two', 'three', 'four', 'five', 'six'].map((name) => ({
      id: `${id}-${name}`,
      titleAz: `Bölmə ${name}`,
      titleEn: `Section ${name}`,
      descriptionAz: `${name} üçün ifadələr`,
      phrases: Array.from({ length: 6 }, (_, index) => ({
        id: `${id}-${name}-${String(index + 1).padStart(2, '0')}`,
        en: `Could we ${name} item ${index + 1}?`,
        az: `${name} ${index + 1} mümkündür?`,
        level: 'A2' as const,
      })),
    })),
  };
}

beforeEach(() => {
  lists.verbs = VERBS;
  lists.phrasal = PHRASALS;
  lists.toolkits = [toolkit('tk-business', 'Biznes'), toolkit('tk-travel', 'Səyahət')];
});

afterEach(() => {
  delete document.documentElement.dataset['theme'];
});

function mount(path = '/cheats') {
  const user = userEvent.setup();
  render(
    <TooltipProvider>
      <MemoryRouter initialEntries={[path]}>
        <Cheats />
      </MemoryRouter>
    </TooltipProvider>,
  );
  return user;
}

describe('the cheat sheets data', () => {
  it('falls back to the grammar sheet for an unknown name', () => {
    expect(parseSheet('verbs')).toBe('verbs');
    expect(parseSheet('nothing')).toBe('grammar');
    expect(parseSheet(null)).toBe('grammar');
  });

  it('picks the first section of the first toolkit unless told otherwise', () => {
    expect(pickSection(lists.toolkits, null, null)?.section.id).toBe('tk-business-one');
    expect(pickSection(lists.toolkits, 'tk-travel', 'tk-travel-three')?.section.id).toBe(
      'tk-travel-three',
    );
    expect(pickSection(lists.toolkits, 'tk-travel', 'missing')?.section.id).toBe('tk-travel-one');
    expect(pickSection([], null, null)).toBeNull();
  });
});

describe('the cheat sheets page', () => {
  it('opens on the grammar sheet with its table and examples', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Qısa arayışlar' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('to be feili: am / is / are')).toBeInTheDocument();
    expect(screen.getByText('to be: indiki zaman')).toBeInTheDocument();
    expect(screen.getAllByRole('table').length).toBeGreaterThan(0);
  });

  it('switches between the four sheets', async () => {
    const user = mount();
    await screen.findByText('to be feili: am / is / are');
    await user.click(screen.getByRole('radio', { name: 'Qaydasız feillər' }));
    expect(await screen.findByRole('heading', { level: 3, name: 'i - a - u' })).toBeInTheDocument();
    const table = screen.getAllByRole('table')[0] as HTMLElement;
    expect(within(table).getByText('sing')).toBeInTheDocument();
    expect(within(table).getByText('sang')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Frazal feillər' }));
    expect(await screen.findByRole('heading', { level: 3, name: 'up' })).toBeInTheDocument();
    expect(screen.getByText('give up')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'İfadələr' }));
    expect(await screen.findByText('Could we one item 1?')).toBeInTheDocument();
  });

  it('opens the phrases of the section named in the address and lets the learner change it', async () => {
    const user = mount('/cheats?sheet=phrases&tk=tk-travel&s=tk-travel-three');
    expect(await screen.findByText('Could we three item 1?')).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Bölmə' }));
    await user.click(await screen.findByRole('option', { name: 'Bölmə five' }));
    expect(await screen.findByText('Could we five item 1?')).toBeInTheDocument();
  });

  it('prints through the browser', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const user = mount();
    await user.click(await screen.findByRole('button', { name: 'Çap et' }));
    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });

  it('prints on the light theme and puts the theme back afterwards', async () => {
    document.documentElement.dataset['theme'] = 'dark';
    mount();
    await screen.findByText('to be feili: am / is / are');
    fireEvent(window, new Event('beforeprint'));
    expect(document.documentElement.dataset['theme']).toBe('light');
    fireEvent(window, new Event('afterprint'));
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('says so when a sheet has no content yet', async () => {
    lists.verbs = [];
    mount('/cheats?sheet=verbs');
    expect(await screen.findByText('Bu arayış üçün məzmun hələ yüklənməyib.')).toBeInTheDocument();
  });
});
