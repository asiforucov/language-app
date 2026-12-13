import '@/i18n/dict/lesson';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { FocusLayout } from '@/app/layouts/FocusLayout';
import { useShellStore } from '@/app/shell-store';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedProgress } from '@/components/ui/Progress';
import { Skeleton } from '@/components/ui/Skeleton';
import type { NarDb } from '@/data/db';
import { useDatabase } from '@/data/db-context';
import { loadSettings, newCardsForLevel } from '@/data/settings';
import { useAsync } from '@/data/use-async';
import { localDateKey } from '@/engine/dates';
import { createScheduler, forecastLoad, type Scheduler } from '@/engine/srs';
import type { CefrLevel } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { localTimeZone } from '@/lib/time-zone';
import { loadStored, clearStored, type StoredLesson } from '../lesson/lesson-persistence';
import { ForecastBars, type ForecastDay } from './ForecastBars';
import { listPracticeCards, listScope } from './list-practice';
import { planReview } from './plan-review';
import { loadReviewData, type ReviewData } from './review-data';
import { metaFromPlan, parseMeta, REVIEW_SESSION_ID, type ReviewMeta } from './review-session';
import { ReviewRunner } from './ReviewRunner';

const MIN_LIMIT = 1;
const MAX_LIMIT = 500;

type Loaded =
  | {
      kind: 'run';
      data: ReviewData;
      meta: ReviewMeta;
      stored: StoredLesson | null;
      scheduler: Scheduler;
    }
  | { kind: 'empty'; forecast: ForecastDay[] };

async function load(
  db: NarDb,
  level: CefrLevel,
  limit: number | undefined,
  warmup: boolean,
  listId: string | null,
): Promise<Loaded> {
  const scope = listId ? listScope(listId) : undefined;
  const [data, settings, stored] = await Promise.all([
    db.customItems.toArray().then((customs) => loadReviewData(customs)),
    loadSettings(db),
    loadStored(db, REVIEW_SESSION_ID),
  ]);
  const scheduler = createScheduler({
    desiredRetention: settings.desiredRetention,
    maxIntervalDays: settings.maxIntervalDays,
  });
  const resumed = stored ? parseMeta(stored.meta) : null;
  if (stored && resumed && stored.events.length > 0 && resumed.scope === scope) {
    return { kind: 'run', data, meta: resumed, stored, scheduler };
  }
  if (stored) await clearStored(db, REVIEW_SESSION_ID);

  const now = new Date();
  const timeZone = localTimeZone();
  const cards = listId
    ? await listPracticeCards(db, listId, data.sources, now)
    : await db.cards.toArray();
  const plan = planReview({
    cards,
    now,
    scheduler,
    batchSize: listId ? Math.max(settings.reviewBatchSize, cards.length) : settings.reviewBatchSize,
    newBudget: listId ? cards.length : newCardsForLevel(settings.newCardsPerBatch, level),
    ...(limit ? { limit } : {}),
    ...(warmup ? { warmup } : {}),
    sources: data.sources,
    seed: `${localDateKey(now, timeZone)}-${now.getTime()}`,
  });
  if (plan.exercises.length === 0) {
    return { kind: 'empty', forecast: forecastLoad(cards, now, timeZone, 7) };
  }
  return { kind: 'run', data, meta: metaFromPlan(plan, scope), stored: null, scheduler };
}

function Frame({ children }: { children: ReactNode }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <FocusLayout
      onClose={() => {
        void navigate('/today');
      }}
      progress={<SegmentedProgress segments={['todo']} label={t('review.title')} />}
      primary={
        <Button asChild>
          <Link to="/today">{t('review.summary.toToday')}</Link>
        </Button>
      }
    >
      <h1 className="sr-only">{t('review.title')}</h1>
      {children}
    </FocusLayout>
  );
}

function Waiting() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-(--stage-max) flex-col gap-4 p-6" aria-busy="true">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export function Component() {
  const { db } = useDatabase();
  const t = useT();
  const location = useLocation();
  const [params] = useSearchParams();
  const level = useShellStore((state) => state.level);
  const asked = Number(params.get('limit'));
  const limit =
    Number.isInteger(asked) && asked >= MIN_LIMIT && asked <= MAX_LIMIT ? asked : undefined;
  const warmup = params.get('warmup') === '1';
  const listId = /^ls-[a-z0-9]+$/.test(params.get('list') ?? '') ? params.get('list') : null;
  const blockId = /^\d{4}-\d{2}-\d{2}-[a-z]+-\d+$/.test(params.get('block') ?? '')
    ? params.get('block')
    : null;
  const loaded = useAsync(
    () => load(db, level, limit, warmup, listId),
    [db, level, limit, warmup, listId, location.key],
  );

  if (loaded.status === 'loading') return <Waiting />;
  if (loaded.status === 'error') {
    return (
      <Frame>
        <EmptyState
          fill
          display
          title={t('review.error.title')}
          description={t('review.error.body')}
        />
      </Frame>
    );
  }
  const result = loaded.data;
  if (result.kind === 'empty') {
    return (
      <Frame>
        <div className="flex flex-1 flex-col items-center justify-center gap-8">
          <EmptyState
            display
            title={t('review.empty.title')}
            description={t('review.empty.body')}
            action={
              <Button asChild variant="secondary">
                <Link to="/map">{t('review.empty.action')}</Link>
              </Button>
            }
          />
          {result.forecast.some((day) => day.due > 0) ? (
            <ForecastBars days={result.forecast} />
          ) : null}
        </div>
      </Frame>
    );
  }
  return (
    <ReviewRunner
      key={location.key}
      data={result.data}
      meta={result.meta}
      stored={result.stored}
      scheduler={result.scheduler}
      blockId={blockId}
      exitTo="/today"
    />
  );
}
