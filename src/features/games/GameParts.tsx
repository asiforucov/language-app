import '@/i18n/dict/games';
import { Pause, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { FocusLayout } from '@/app/layouts/FocusLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Progress';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { accuracyOf, multiplier, type Tally } from './game-core';
import type { GameOutcome } from './game-data';

export function GameFrame({
  title,
  onClose,
  primary,
  secondary,
  children,
}: {
  title: string;
  onClose: () => void;
  primary?: ReactNode;
  secondary?: ReactNode;
  children: ReactNode;
}) {
  return (
    <FocusLayout
      onClose={onClose}
      progress={<p className="truncate text-small font-medium text-ink-2">{title}</p>}
      secondary={secondary}
      primary={primary ?? <span />}
    >
      <h1 className="sr-only">{title}</h1>
      {children}
    </FocusLayout>
  );
}

function Lives({ left, total }: { left: number; total: number }) {
  const t = useT();
  return (
    <ul
      aria-label={t('games.hud.lives', { count: left })}
      className="m-0 flex list-none items-center gap-1 p-0"
    >
      {Array.from({ length: total }, (_, index) => (
        <li
          key={index}
          aria-hidden="true"
          className={cn(
            'size-3 rounded-full border-2 border-nar',
            index < left ? 'bg-nar' : 'bg-transparent',
          )}
        />
      ))}
    </ul>
  );
}

export function GameShell({
  title,
  onClose,
  seconds,
  left,
  tally,
  lives,
  paused,
  onPause,
  primary,
  children,
}: {
  title: string;
  onClose: () => void;
  seconds: number;
  left: number;
  tally: Tally;
  lives?: { left: number; total: number } | undefined;
  paused: boolean;
  onPause: () => void;
  primary?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const remaining = Math.max(0, left);
  const factor = multiplier(tally.streak);
  return (
    <FocusLayout
      onClose={onClose}
      progress={
        <ProgressBar
          value={remaining}
          max={seconds}
          label={t('games.hud.time', { seconds: remaining })}
        />
      }
      counter={
        <>
          <span aria-hidden="true" className="inline-block min-w-6 text-right">
            {remaining}
          </span>
          <span className="sr-only">{t('games.hud.time', { seconds: remaining })}</span>
        </>
      }
      reward={
        <>
          {lives ? <Lives left={lives.left} total={lives.total} /> : null}
          {factor > 1 ? (
            <Badge tone="indigo" numeric aria-label={t('games.hud.multiplier', { value: factor })}>
              {`x${factor}`}
            </Badge>
          ) : null}
          <Badge
            tone="saffron"
            numeric
            className="min-w-12"
            aria-label={t('games.hud.score', { score: tally.score })}
          >
            {tally.score}
          </Badge>
        </>
      }
      secondary={
        <Button
          variant="tertiary"
          size="sm"
          icon={
            paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />
          }
          onClick={onPause}
        >
          {paused ? t('games.resume') : t('games.pause')}
        </Button>
      }
      primary={primary ?? <span />}
    >
      <h1 className="sr-only">{title}</h1>
      {children}
    </FocusLayout>
  );
}

export function PauseNotice({ onResume }: { onResume: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
      <p className="text-title-s font-semibold text-ink">{t('games.paused')}</p>
      <Button size="lg" onClick={onResume}>
        {t('games.resume')}
      </Button>
    </div>
  );
}

const MISSED_SHOWN = 5;

function MissedList({ tally }: { tally: Tally }) {
  const t = useT();
  const rows = (list: Tally['missed']) =>
    list.map((miss, index) => (
      <li
        key={`${miss.id}-${index}`}
        className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-s bg-mist px-3 py-2"
      >
        {miss.itemId ? (
          <Link
            lang="en"
            to={`/words/${encodeURIComponent(miss.itemId)}`}
            className="text-read font-medium text-ink underline underline-offset-4"
          >
            {miss.answer}
          </Link>
        ) : (
          <span lang="en" className="text-read font-medium text-ink">
            {miss.answer}
          </span>
        )}
        <span className="text-small text-ink-2">{miss.prompt}</span>
      </li>
    ));
  const head = tally.missed.slice(0, MISSED_SHOWN);
  const rest = tally.missed.slice(MISSED_SHOWN);
  return (
    <section aria-labelledby="game-missed" className="flex w-full flex-col gap-2 text-left">
      <h3 id="game-missed" className="text-small font-medium text-ink-2">
        {t('games.over.missed')}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">{rows(head)}</ul>
      {rest.length > 0 ? (
        <details className="text-small">
          <summary className="inline-flex min-h-9 cursor-pointer items-center text-indigo underline underline-offset-4">
            {t('games.over.showAll', { count: tally.missed.length })}
          </summary>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 pt-2">{rows(rest)}</ul>
        </details>
      ) : null}
    </section>
  );
}

export function GameOver({
  title,
  tally,
  outcome,
  onAgain,
  onClose,
}: {
  title: string;
  tally: Tally;
  outcome: GameOutcome | null;
  onAgain: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const answered = tally.right + tally.wrong;
  return (
    <GameFrame
      title={title}
      onClose={onClose}
      secondary={
        <Button asChild variant="tertiary">
          <Link to="/games">{t('games.back')}</Link>
        </Button>
      }
      primary={<Button onClick={onAgain}>{t('games.over.again')}</Button>}
    >
      <div className="flex flex-col items-center gap-6 pb-4 text-center">
        <h2 className="text-title-s font-semibold text-ink">{t('games.over.title')}</h2>
        {answered === 0 ? (
          <p lang="az" className="text-read text-ink-2">
            {t('games.over.none')}
          </p>
        ) : (
          <>
            <div className="flex flex-col items-center gap-1">
              <p className="tabular font-display text-display font-semibold text-ink">
                {tally.score}
              </p>
              <p className="text-read text-ink-2">{t('games.over.score')}</p>
            </div>
            <div className="min-h-8">
              {outcome?.record ? (
                <Badge tone="saffron" className="min-h-8 px-4 text-small">
                  {t('games.over.record')}
                </Badge>
              ) : null}
            </div>
            <dl className="m-0 grid w-full grid-cols-3 gap-2">
              {[
                [t('games.over.stat.right'), `${tally.right} / ${answered}`],
                [t('games.over.stat.streak'), String(tally.bestStreak)],
                [t('games.over.stat.accuracy'), `${Math.round(accuracyOf(tally) * 100)}%`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col items-center gap-0.5 rounded-s bg-mist px-2 py-3"
                >
                  <dd className="m-0 tabular font-display text-title-s font-semibold text-ink">
                    {value}
                  </dd>
                  <dt className="text-caption text-ink-2">{label}</dt>
                </div>
              ))}
            </dl>
            <p lang="az" className="measure min-h-12 text-read text-ink-2">
              {outcome
                ? outcome.xp > 0
                  ? t('games.over.xp', { xp: outcome.xp })
                  : t('games.over.noXp')
                : ''}
            </p>
          </>
        )}
        {tally.missed.length > 0 ? <MissedList tally={tally} /> : null}
      </div>
    </GameFrame>
  );
}
