import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { goldenContext } from '@/test/golden';
import { Component as Detail } from './grammar-detail.route';
import { Component as List } from './grammar.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

let lastDb: Awaited<ReturnType<typeof openDatabase>> | null = null;

const ctx = goldenContext();
const be = ctx.grammar.get('g-a1-be-present');
if (!be) throw new Error('golden grammar missing');

async function mount(path: string) {
  const opened = await openDatabase(`handbook-${Math.random().toString(36).slice(2)}`);
  lastDb = opened;
  render(
    <DbProvider value={opened}>
      <AudioProvider player={createRecordingPlayer()}>
        <TooltipProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/grammar" element={<List />} />
              <Route path="/grammar/:gid" element={<Detail />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>,
  );
}

describe('the grammar handbook list', () => {
  it('groups the rules by level and links each one with the units that teach it', async () => {
    await mount('/grammar');
    expect(await screen.findByRole('heading', { name: 'A1 səviyyəsi' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: new RegExp(be.titleAz) });
    expect(link).toHaveAttribute('href', '/grammar/g-a1-be-present');
    expect(within(link).getByText('Bölmə 1')).toBeInTheDocument();
  });
});

describe('a grammar page', () => {
  it('shows every part of the rule: discovery, rule, forms, diagram, contrast, mistakes and a quiz', async () => {
    await mount('/grammar/g-a1-be-present');
    expect(await screen.findByRole('heading', { name: be.titleAz, level: 1 })).toBeInTheDocument();
    for (const name of [
      'Özün fərq et',
      'Qayda',
      'Azərbaycanca ilə müqayisə',
      'Tez-tez edilən səhvlər',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { name: 'Formalar' })).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Cümlə sırası: kim, nə edir, nəyi' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Yanlış').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Düzgün').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Hansı bölmələrdə öyrədilir' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Bölmə 1/ })).toHaveAttribute('href', '/unit/u-a1-01');
  });

  it('keeps the discovery answer hidden until the learner asks for it', async () => {
    await mount('/grammar/g-a1-be-present');
    await screen.findByRole('heading', { name: be.titleAz, level: 1 });
    expect(screen.queryByText(be.discovery.answerAz)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cavabı göstər' }));
    expect(screen.getByText(be.discovery.answerAz)).toBeInTheDocument();
  });

  it('says plainly when the rule does not exist', async () => {
    await mount('/grammar/g-a1-nothing');
    expect(await screen.findByText('Bu qayda tapılmadı')).toBeInTheDocument();
  });
});

describe('a note on a grammar rule', () => {
  it('keeps what the learner writes under the id of the rule', async () => {
    await mount('/grammar/g-a1-be-present');
    const user = userEvent.setup();
    const field = await screen.findByLabelText('Şəxsi qeyd');
    await user.type(field, 'am yalnız I ilə');
    await user.click(screen.getByRole('button', { name: 'Yadda saxla' }));
    expect(await screen.findByText('Qeyd saxlanıldı')).toBeInTheDocument();
    const rows = (await lastDb?.db.notes.toArray()) ?? [];
    expect(rows.map((row) => [row.targetId, row.text])).toEqual([
      ['g-a1-be-present', 'am yalnız I ilə'],
    ]);
  });
});
