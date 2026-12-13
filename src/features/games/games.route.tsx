import '@/i18n/dict/games';
import {
  Blocks,
  Ear,
  Gamepad2,
  Gauge,
  Languages,
  Lock,
  SpellCheck,
  TrainFront,
  TriangleAlert,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Button, type ButtonSize } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { GAME_COPY, GAMES, type GameId, type GameInfo } from './game-core';
import { loadGameSetup } from './game-data';
import { buildGameItems, isPlayable } from './game-items';

const ICONS: Record<GameId, LucideIcon> = {
  speed: Gauge,
  train: TrainFront,
  falling: Type,
  hunt: Ear,
  trap: TriangleAlert,
  duel: Languages,
  article: SpellCheck,
  lego: Blocks,
};

interface Entry {
  game: GameInfo;
  ready: boolean;
  best: number | undefined;
}

function pickLead(entries: readonly Entry[]): Entry | undefined {
  const open = entries.filter((entry) => entry.ready);
  return open.find((entry) => entry.best === undefined) ?? open[0];
}

function PlayAction({ entry, size }: { entry: Entry; size: ButtonSize }) {
  const t = useT();
  const label = `${t('games.play')}: ${t(GAME_COPY[entry.game.id].title)}`;
  if (!entry.ready) {
    return (
      <Button size={size} disabled aria-label={label}>
        {t('games.play')}
      </Button>
    );
  }
  return (
    <Button asChild size={size}>
      <Link to={`/games/${entry.game.id}`} aria-label={label}>
        {t('games.play')}
      </Link>
    </Button>
  );
}

function BestScore({ entry }: { entry: Entry }) {
  const t = useT();
  if (entry.best === undefined) return <span />;
  return (
    <span className="tabular text-small text-ink-2">{t('games.best', { score: entry.best })}</span>
  );
}

function LeadCard({ entry }: { entry: Entry }) {
  const t = useT();
  const copy = GAME_COPY[entry.game.id];
  const Icon = ICONS[entry.game.id];
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col gap-6 md:flex-row md:items-center">
      <span
        aria-hidden="true"
        className="grid size-16 shrink-0 place-items-center rounded-full bg-indigo text-on-indigo"
      >
        <Icon size={30} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="font-display text-title font-semibold text-ink">{t(copy.title)}</h2>
        <p className="measure text-read text-ink-2">{t(copy.body)}</p>
        <BestScore entry={entry} />
      </div>
      <div className="flex shrink-0">
        <PlayAction entry={entry} size="lg" />
      </div>
    </Panel>
  );
}

function GameRow({ entry }: { entry: Entry }) {
  const t = useT();
  const copy = GAME_COPY[entry.game.id];
  const Icon = ICONS[entry.game.id];
  return (
    <li className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-3 px-4 py-4 md:grid-cols-[auto_1fr_auto] md:px-5">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-soft text-indigo"
      >
        <Icon size={20} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="text-body font-semibold text-ink">{t(copy.title)}</h3>
        <p className="text-small text-ink-2">{t(copy.body)}</p>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-4 md:col-span-1 md:justify-end">
        <BestScore entry={entry} />
        <PlayAction entry={entry} size="sm" />
      </div>
    </li>
  );
}

function ClosedRow({ entry }: { entry: Entry }) {
  const t = useT();
  const copy = GAME_COPY[entry.game.id];
  const Icon = ICONS[entry.game.id];
  return (
    <li className="flex items-center gap-3 px-4 py-3 md:px-5">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-mist text-ink-2"
      >
        <Icon size={20} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="text-body font-semibold text-ink-2">{t(copy.title)}</h3>
        <p className="text-small text-ink-2">{t(copy.body)}</p>
      </div>
      <Lock size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
    </li>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(async () => {
    const setup = await loadGameSetup(db, content);
    return GAMES.map((game): Entry => ({
      game,
      ready: isPlayable(game, buildGameItems(game, setup.input, 12, 'probe')),
      best: setup.scores[game.id],
    }));
  }, [db]);

  const entries = loaded.status === 'ready' ? loaded.data : [];
  const lead = pickLead(entries);
  const open = entries.filter((entry) => entry.ready && entry !== lead);
  const closed = entries.filter((entry) => !entry.ready);

  return (
    <>
      <PageHeader title={t('nav.games')} description={t('games.lead')} />
      {loaded.status === 'loading' ? (
        <div className="flex max-w-4xl flex-col gap-4" aria-busy="true">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : null}
      {loaded.status === 'error' ? <EmptyState icon={Gamepad2} title={t('games.error')} /> : null}
      {loaded.status === 'ready' ? (
        <div className="flex max-w-4xl flex-col gap-8">
          {lead ? <LeadCard entry={lead} /> : null}
          {open.length > 0 ? (
            <section aria-labelledby="games-others" className="flex flex-col gap-3">
              <h2 id="games-others" className="text-small font-medium text-ink-2">
                {t('games.others')}
              </h2>
              <ul className="m-0 flex list-none flex-col divide-y divide-line rounded-m border border-line bg-paper p-0">
                {open.map((entry) => (
                  <GameRow key={entry.game.id} entry={entry} />
                ))}
              </ul>
            </section>
          ) : null}
          {closed.length > 0 ? (
            <section aria-labelledby="games-closed" className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="games-closed" className="text-small font-medium text-ink-2">
                  {t('games.closed')}
                </h2>
                <p className="measure text-small text-ink-2">{t('games.someLocked')}</p>
              </div>
              <ul className="m-0 flex list-none flex-col divide-y divide-line rounded-m border border-line bg-paper p-0">
                {closed.map((entry) => (
                  <ClosedRow key={entry.game.id} entry={entry} />
                ))}
              </ul>
              {lead ? null : (
                <Button asChild className="self-start">
                  <Link to="/today">{t('games.continue')}</Link>
                </Button>
              )}
            </section>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
