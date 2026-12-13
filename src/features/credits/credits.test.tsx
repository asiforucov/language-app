import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Credits } from '@/data/content-types';
import { Component as CreditsPage } from './credits.route';

const data = vi.hoisted((): { credits: Credits | Error } => ({
  credits: { sources: [], assets: [], libraries: [] },
}));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: {
      ...stubContent(),
      credits: () =>
        data.credits instanceof Error
          ? Promise.reject(data.credits)
          : Promise.resolve(data.credits),
    },
  };
});

const FULL: Credits = {
  sources: [
    {
      id: 'ngsl',
      name: 'New General Service List (NGSL)',
      use: 'Ən çox işlənən ingilis sözlərinin siyahısı.',
      licence: 'CC BY-SA 4.0',
      licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      attribution: 'Browne, C., Culligan, B. & Phillips, J. (2013). The New General Service List.',
      url: 'https://www.newgeneralservicelist.com/',
      shareAlike: true,
    },
    {
      id: 'cefr-j',
      name: 'CEFR-J Wordlist',
      use: 'Sözlərin CEFR səviyyələri.',
      licence: 'Free with citation',
      attribution: 'CEFR-J Wordlist Version 1.6.',
    },
  ],
  assets: [
    {
      id: 'twemoji',
      name: 'Twemoji',
      use: 'Sözlərin yanındakı şəkillər.',
      licence: 'CC BY 4.0',
      attribution: 'Twemoji graphics, Copyright Twitter, Inc.',
    },
  ],
  libraries: [
    { name: 'react', version: '19.3.1', licence: 'MIT' },
    { name: 'zod', version: '4.6.7', licence: 'MIT' },
  ],
};

beforeEach(() => {
  data.credits = FULL;
});

function mount() {
  render(
    <MemoryRouter>
      <CreditsPage />
    </MemoryRouter>,
  );
}

describe('the credits page', () => {
  it('names every source with its licence, its use and the text it asks for', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mənbələr və lisenziyalar' }),
    ).toBeInTheDocument();
    const sources = screen.getByRole('region', { name: 'Söz siyahıları və verilənlər' });
    const link = within(sources).getByRole('link', { name: /New General Service List/ });
    expect(link).toHaveAttribute('href', 'https://www.newgeneralservicelist.com/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(within(sources).getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/4.0/',
    );
    expect(within(sources).getByText(/Browne, C., Culligan/)).toBeInTheDocument();
    expect(within(sources).getByText('Sözlərin CEFR səviyyələri.')).toBeInTheDocument();
  });

  it('says that share-alike lists stay share-alike', async () => {
    mount();
    expect(
      await screen.findByText(/eyni lisenziya, CC BY-SA 4.0, ilə paylaşılır/),
    ).toBeInTheDocument();
  });

  it('leaves the share-alike note out when no such list is used', async () => {
    data.credits = { ...FULL, sources: [FULL.sources[1] as Credits['sources'][number]] };
    mount();
    await screen.findByText('CEFR-J Wordlist');
    expect(screen.queryByText(/eyni lisenziya/)).not.toBeInTheDocument();
  });

  it('lists the voices, pictures and fonts, the original content and the external links', async () => {
    mount();
    const assets = await screen.findByRole('region', { name: 'Səslər, şəkillər və şriftlər' });
    expect(within(assets).getByText('Twemoji')).toBeInTheDocument();
    expect(screen.getByText(/Mənalar, nümunələr, hekayələr/)).toBeInTheDocument();
    expect(screen.getByText(/heç nəyi kopyalamırıq/)).toBeInTheDocument();
  });

  it('shows the libraries in a table', async () => {
    mount();
    const table = await screen.findByRole('table', { name: 'Kitabxanalar' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(
      within(rows[1] as HTMLElement)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['19.3.1', 'MIT']);
  });

  it('says so when no outside data is used', async () => {
    data.credits = { ...FULL, sources: [] };
    mount();
    expect(await screen.findByText(/Hələlik kənar verilənlər bazasından/)).toBeInTheDocument();
  });

  it('shows a calm error when the credits cannot load', async () => {
    data.credits = new Error('no');
    mount();
    expect(await screen.findByText('Mənbələr yüklənmədi')).toBeInTheDocument();
  });
});
