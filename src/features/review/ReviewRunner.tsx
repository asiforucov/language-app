import '@/i18n/dict/lesson';
import { useMemo, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { useDatabase } from '@/data/db-context';
import { summarise, type SessionDeps } from '@/engine/lesson-session';
import type { Scheduler } from '@/engine/srs';
import { useT } from '@/i18n/use-t';
import type { StoredLesson } from '../lesson/lesson-persistence';
import { SessionRunner, type SessionSource } from '../lesson/SessionRunner';
import { markBlock } from '../today/mission-service';
import type { ReviewData } from './review-data';
import {
  finishReview,
  recordAttempt,
  REVIEW_SESSION_ID,
  undoAttempt,
  withoutUndo,
  withUndo,
  type ReviewMeta,
} from './review-session';
import { ReviewSummary } from './ReviewSummary';

interface ReviewRunnerProps {
  data: ReviewData;
  meta: ReviewMeta;
  stored: StoredLesson | null;
  scheduler: Scheduler;
  blockId?: string | null;
  exitTo: string;
}

export function ReviewRunner({
  data,
  meta,
  stored,
  scheduler,
  blockId = null,
  exitTo,
}: ReviewRunnerProps) {
  const { db } = useDatabase();
  const t = useT();
  const live = useRef(meta);

  const deps = useMemo<SessionDeps>(
    () => ({
      lesson: meta.lesson,
      bank: new Map(meta.exercises.map((exercise) => [exercise.id, exercise])),
      pool: {
        exercises: meta.exercises,
        sense: (id) => {
          const found = data.sources.sense(id);
          return found
            ? { lemma: found.word.lemma, meaningAz: found.sense.meaningAz[0] ?? '' }
            : undefined;
        },
        neighbours: (id) =>
          data.sources.neighboursOf(id).map(({ lemma, meaningAz }) => ({ lemma, meaningAz })),
      },
    }),
    [data, meta],
  );

  const source = useMemo<SessionSource>(
    () => ({
      id: REVIEW_SESSION_ID,
      title: t('review.title'),
      ctx: data.lookup,
      deps,
      unitId: null,
      exitTo,
      persist: true,
      get meta() {
        return live.current;
      },
      undo: async (event) => {
        if (event.kind === 'teach') return;
        const id = event.outcome.exerciseId;
        const entry = live.current.undo[id];
        if (!entry) return;
        await undoAttempt(db, entry);
        live.current = withoutUndo(live.current, id);
      },
      onAttempt: async (attempt, now) => {
        const entry = await recordAttempt({ db, scheduler, meta: live.current, attempt, now });
        live.current = withUndo(live.current, attempt.outcome.exerciseId, entry);
      },
      onFinish: async (state, _events, now) => {
        const completion = await finishReview({ db, state, now });
        if (blockId) await markBlock(db, blockId.slice(0, 10), blockId, 'done');
        return completion;
      },
      summary: ({ completion, saving, state, navigate }) => ({
        body: (
          <ReviewSummary
            summary={completion?.summary ?? summarise(state)}
            xp={completion?.xp ?? 0}
            counts={meta.counts}
            forecast={completion?.forecast ?? null}
          />
        ),
        secondary:
          meta.counts.deferred > 0 && !meta.counts.catchUp ? (
            <Button
              variant="tertiary"
              className="whitespace-nowrap"
              disabled={saving}
              onClick={() => {
                navigate('/review');
              }}
            >
              {t('review.summary.moreAction')}
            </Button>
          ) : null,
        primary: (
          <Button
            className="flex-1 whitespace-nowrap md:flex-none"
            disabled={saving}
            onClick={() => {
              navigate(exitTo);
            }}
          >
            {t('review.summary.toToday')}
          </Button>
        ),
      }),
    }),
    [blockId, data, db, deps, exitTo, meta, scheduler, t],
  );

  return <SessionRunner source={source} stored={stored} />;
}
