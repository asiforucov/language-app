import '@/i18n/dict/errors';
import { NotebookPen, Wrench } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useReload } from '@/data/use-reload';
import type { ErrorTag } from '@/engine/error-tags';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { localTimeZone } from '@/lib/time-zone';
import { ErrorSpark } from './ErrorSpark';
import { loadFixitPool, loadRows, reopenRows, resolveEntry, resolveTag } from './notebook-data';
import { summariseErrors, tagsWithExercises, type TagSummary, type Trend } from './notebook';

const TREND_KEYS: Record<Trend, DictKey> = {
  down: 'errors.trend.down',
  up: 'errors.trend.up',
  flat: 'errors.trend.flat',
};
const TREND_TONES: Record<Trend, BadgeTone> = { down: 'leaf', up: 'brick', flat: 'neutral' };

interface Loaded {
  summaries: TagSummary[];
  fixable: ReadonlySet<ErrorTag>;
}

async function load(db: ReturnType<typeof useDatabase>['db']): Promise<Loaded> {
  const [rows, pool] = await Promise.all([loadRows(db), loadFixitPool(db, content)]);
  return {
    summaries: summariseErrors(rows, new Date(), localTimeZone()),
    fixable: tagsWithExercises(pool),
  };
}

interface TagCardProps {
  summary: TagSummary;
  lead: boolean;
  fixable: boolean;
  onChanged: () => void;
}

function TagCard({ summary, lead, fixable, onChanged }: TagCardProps) {
  const t = useT();
  const { db } = useDatabase();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const label = t(`tag.${summary.tag}`);

  const removed = (message: string, ids: readonly number[]) => {
    showToast({
      message,
      tone: 'success',
      duration: 8000,
      action: {
        label: t('action.undo'),
        onClick: () => {
          reopenRows(db, ids).then(onChanged, onChanged);
        },
      },
    });
    onChanged();
  };

  const understoodTag = () => {
    resolveTag(db, summary.tag).then((ids) => {
      removed(t('errors.resolved'), ids);
    }, onChanged);
  };

  return (
    <Panel
      variant={lead ? 'stage' : 'plain'}
      padding={lead ? 'lg' : 'md'}
      className="flex flex-col gap-4"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="font-display text-title-s font-semibold text-ink">{label}</h2>
          <div className="tabular flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-2">
            <span>{t('errors.count', { count: summary.open })}</span>
            <span>{t('errors.week', { now: summary.thisWeek, before: summary.lastWeek })}</span>
            <Badge tone={TREND_TONES[summary.trend]}>{t(TREND_KEYS[summary.trend])}</Badge>
          </div>
        </div>
        <ErrorSpark
          daily={summary.daily}
          label={t('errors.spark')}
          earlier={t('errors.sparkEarlier')}
          recent={t('errors.sparkRecent')}
        />
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {fixable ? (
          <Button
            asChild
            size="sm"
            variant={lead ? 'primary' : 'secondary'}
            icon={<Wrench size={16} aria-hidden="true" />}
          >
            <Link to={`/fixit/${summary.tag}`}>
              {t('errors.fix')}
              <span className="sr-only">: {label}</span>
            </Link>
          </Button>
        ) : null}
        <Button
          variant="tertiary"
          size="sm"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => {
            setOpen((value) => !value);
          }}
        >
          {t('errors.examples')}
        </Button>
        <Button variant="tertiary" size="sm" onClick={understoodTag}>
          {t('errors.understoodTag')}
          <span className="sr-only">: {label}</span>
        </Button>
      </div>

      <ul
        id={listId}
        hidden={!open}
        className="m-0 flex list-none flex-col gap-3 border-t border-line p-0 pt-4"
      >
        {summary.latest.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-small">
              <p className="text-ink-2">
                {t('errors.wrote')}:{' '}
                <span className="text-ink [overflow-wrap:anywhere]">{entry.given}</span>
              </p>
              {entry.expected ? (
                <p className="text-ink-2">
                  {t('status.correctAnswer')}:{' '}
                  <span className="font-medium text-ink [overflow-wrap:anywhere]">
                    {entry.expected}
                  </span>
                </p>
              ) : null}
            </div>
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => {
                const id = entry.id;
                if (id === undefined) return;
                resolveEntry(db, id).then(() => {
                  removed(t('errors.resolvedOne'), [id]);
                }, onChanged);
              }}
            >
              {t('errors.understood')}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => load(db), [db]);

  return (
    <>
      <PageHeader
        title={t('nav.errors')}
        {...(state.status === 'ready' && state.data.summaries.length === 0
          ? {}
          : { description: t('errors.lead') })}
      />
      {state.status === 'loading' ? (
        <div className="flex max-w-3xl flex-col gap-3" aria-busy="true">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : null}
      {state.status === 'error' ? (
        <EmptyState
          title={t('errors.error.title')}
          action={
            <Button variant="secondary" onClick={reload}>
              {t('action.retry')}
            </Button>
          }
        />
      ) : null}
      {state.status === 'ready' && state.data.summaries.length === 0 ? (
        <EmptyState
          fill
          icon={NotebookPen}
          title={t('errors.empty.title')}
          description={t('errors.empty.body')}
          action={
            <Button asChild variant="secondary">
              <Link to="/map">{t('errors.empty.action')}</Link>
            </Button>
          }
        />
      ) : null}
      {state.status === 'ready' && state.data.summaries.length > 0 ? (
        <div className="flex max-w-3xl flex-col gap-4">
          {state.data.summaries.map((summary, index) => (
            <TagCard
              key={summary.tag}
              summary={summary}
              lead={index === 0}
              fixable={state.data.fixable.has(summary.tag)}
              onChanged={reload}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}
