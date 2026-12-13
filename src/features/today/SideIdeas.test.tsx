import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SideIdeas } from './SideIdeas';
import type { TodaySide } from './today-side';

const EMPTY: TodaySide = { story: null, media: null, pace: null, idea: null };

function view(side: Partial<TodaySide>) {
  return render(
    <MemoryRouter>
      <SideIdeas side={{ ...EMPTY, ...side }} />
    </MemoryRouter>,
  );
}

describe('the ideas beside the mission', () => {
  it('draws nothing at all when there is nothing to suggest', () => {
    const { container } = view({});
    expect(container).toBeEmptyDOMElement();
  });

  it('continues the story with a link that opens the reader', () => {
    view({
      story: { id: 'st-a1-12', titleAz: 'Böyük zəng', titleEn: 'The Big Call', episode: 12 },
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Əlavə təkliflər' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Hekayəni davam et' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Böyük zəng')).toBeInTheDocument();
    expect(screen.getByText('Epizod 12')).toBeInTheDocument();
    expect(screen.getByText('The Big Call')).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('link', { name: 'Oxu: Böyük zəng' })).toHaveAttribute(
      'href',
      '/lab/read/st-a1-12',
    );
    expect(screen.queryByText('Media təklifi')).not.toBeInTheDocument();
  });

  it('opens the media pick on its own site in a new tab and says what it is', () => {
    view({
      media: {
        id: 'r-bbc',
        title: 'BBC Learning English',
        type: 'podcast',
        creator: 'BBC',
        minutes: 6,
        href: 'https://www.bbc.co.uk/learningenglish',
      },
    });
    const link = screen.getByRole('link', { name: 'Aç: BBC Learning English' });
    expect(link).toHaveAttribute('href', 'https://www.bbc.co.uk/learningenglish');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Podkast, BBC, 6 dəq')).toBeInTheDocument();
  });

  it('says when the next level is expected and how many hours are left', () => {
    view({ pace: { next: 'A2', date: '2027-06-14', hoursLeft: 30.2, perDayMinutes: 40 } });
    expect(screen.getByRole('heading', { level: 3, name: 'Səviyyə proqnozu' })).toBeInTheDocument();
    expect(screen.getByText('A2 təxminən: 2027 iyun')).toBeInTheDocument();
    expect(screen.getByText('Qalan: təxminən 31 saat')).toBeInTheDocument();
  });

  it('offers a real English idea, with a way to the media page only when it has one', () => {
    const { rerender } = view({ idea: { key: 'today.real.song', to: '/media?type=song' } });
    expect(
      screen.getByRole('heading', { level: 3, name: 'Real ingilis dili' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Sevdiyin bir mahnını dinlə/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Media' })).toHaveAttribute('href', '/media?type=song');
    rerender(
      <MemoryRouter>
        <SideIdeas side={{ ...EMPTY, idea: { key: 'today.real.objects', to: null } }} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Ətrafındakı beş əşyanın/)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('lists the cards that exist in one list, in a fixed order', () => {
    view({
      story: { id: 'st-a1-12', titleAz: 'Böyük zəng', titleEn: 'The Big Call', episode: 12 },
      pace: { next: 'A2', date: '2027-06-14', hoursLeft: 30, perDayMinutes: 40 },
      idea: { key: 'today.real.video', to: null },
    });
    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0] as HTMLElement).getByRole('heading')).toHaveTextContent(
      'Hekayəni davam et',
    );
    expect(within(rows[1] as HTMLElement).getByRole('heading')).toHaveTextContent(
      'Səviyyə proqnozu',
    );
    expect(within(rows[2] as HTMLElement).getByRole('heading')).toHaveTextContent(
      'Real ingilis dili',
    );
  });
});
