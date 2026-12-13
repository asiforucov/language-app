import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '@/app/ui-store';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Quest } from '@/data/schemas';
import { QuestsPanel } from './QuestsPanel';

const questList = vi.hoisted(() => ({ value: [] as Quest[] }));

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return {
    ...actual,
    content: { ...stubContent(), quests: () => Promise.resolve(questList.value) },
  };
});

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`quests-panel-${counter}`);
  useUiStore.setState({ quiet: false });
  const quest = (id: string, cadence: 'daily' | 'weekly', rule: Quest['rule']): Quest => ({
    id,
    cadence,
    titleAz: `Başlıq ${id}`,
    rule,
    xp: 20,
  });
  questList.value = [
    quest('d1', 'daily', { kind: 'lessons', count: 1 }),
    quest('d2', 'daily', { kind: 'reviews', count: 10 }),
    quest('d3', 'daily', { kind: 'new-words', count: 5 }),
    quest('w1', 'weekly', { kind: 'lessons', count: 3 }),
    quest('w2', 'weekly', { kind: 'game-rounds', count: 4 }),
  ];
});

function mount() {
  render(
    <DbProvider value={opened}>
      <QuestsPanel />
    </DbProvider>,
  );
}

describe('the quests panel', () => {
  it('lists the daily and weekly quests with their progress and reward, and says they are optional', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Tapşırıqlar' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Bunlar könüllüdür. Etməsən də heç nə itirmirsən.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Bu gün' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Bu həftə' })).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(5);
    expect(screen.getAllByText('+20 xal')).toHaveLength(5);
    expect(screen.getAllByText(/^0 \/ \d+$/).length).toBeGreaterThan(0);
  });

  it('marks a finished quest as done', async () => {
    await opened.db.xpLedger.add({
      date: new Date().toISOString().slice(0, 10),
      ts: new Date().toISOString(),
      source: 'lesson:l-a0-01-1',
      amount: 10,
    });
    mount();
    expect((await screen.findAllByText('Tamamlandı')).length).toBeGreaterThan(0);
  });

  it('is hidden in quiet mode and when there are no quests', async () => {
    useUiStore.setState({ quiet: true });
    const first = render(
      <DbProvider value={opened}>
        <QuestsPanel />
      </DbProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();
    useUiStore.setState({ quiet: false });
    questList.value = [];
    const second = render(
      <DbProvider value={opened}>
        <QuestsPanel />
      </DbProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(second.container).toBeEmptyDOMElement();
  });
});
