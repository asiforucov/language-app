import '@/i18n/dict/errors';
import '@/i18n/dict/lesson';
import '@/i18n/dict/today';
import { Check, NotebookPen } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { useDatabase } from '@/data/db-context';
import type { Exercise } from '@/data/schemas';
import type { ErrorTag } from '@/engine/error-tags';
import { summarise, type SessionDeps, type SessionSummary } from '@/engine/lesson-session';
import { baseExerciseId } from '@/engine/retry-format';
import { useT } from '@/i18n/use-t';
import { logAttempt } from '../lesson/lesson-persistence';
import { SessionRunner, type SessionSource } from '../lesson/SessionRunner';
import type { ReviewData } from '../review/review-data';
import { markBlock } from '../today/mission-service';
import { finishDrill, resolveForExercise } from './notebook-data';

function FixitSummary({ summary, cleared }: { summary: SessionSummary; cleared: number | null }) {
  const t = useT();
  const none = cleared === 0;
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-6 text-center">
      <span
        aria-hidden="true"
        className={
          none
            ? 'grid size-16 place-items-center rounded-full bg-mist text-ink-2'
            : 'grid size-16 place-items-center rounded-full bg-leaf text-on-leaf'
        }
      >
        {none ? <NotebookPen size={30} strokeWidth={2} /> : <Check size={32} strokeWidth={2.5} />}
      </span>
      <h2 className="font-display text-page font-semibold text-ink">
        {none ? t('errors.fixit.summaryTitleNone') : t('errors.fixit.summaryTitle')}
      </h2>
      <div className="flex w-full flex-col items-center gap-2">
        <p className="tabular font-display text-display font-semibold text-ink">
          {cleared ?? '\u00a0'}
        </p>
        <p className="text-read text-ink-2">{t('errors.fixit.cleared')}</p>
        <p className="tabular text-read text-ink-2">
          {t('summary.accuracy', { right: summary.firstTryCorrect, total: summary.exercises })}
        </p>
        <p lang="az" className="measure pt-1 text-read text-ink-2">
          {none ? t('errors.fixit.summaryBodyNone') : t('errors.fixit.summaryBody')}
        </p>
      </div>
    </Panel>
  );
}

interface FixitRunnerProps {
  exercises: readonly Exercise[];
  tag: ErrorTag;
  data: ReviewData;
  blockId: string | null;
}

export function FixitRunner({ exercises, tag, data, blockId }: FixitRunnerProps) {
  const { db } = useDatabase();
  const t = useT();
  const cleared = useRef(0);

  const deps = useMemo<SessionDeps>(
    () => ({
      lesson: {
        id: `fx-${tag}`,
        kind: 'words',
        titleAz: t('today.block.fixit'),
        estimatedMinutes: Math.max(1, Math.round(exercises.length / 2)),
        steps: exercises.map((exercise) => ({
          type: 'exercise' as const,
          exerciseId: exercise.id,
        })),
      },
      bank: new Map(exercises.map((exercise) => [exercise.id, exercise])),
      pool: {
        exercises: [...exercises],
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
    [data, exercises, t, tag],
  );

  const source = useMemo<SessionSource>(
    () => ({
      id: `fx-${tag}`,
      title: t('today.block.fixit'),
      ctx: data.lookup,
      deps,
      unitId: null,
      exitTo: '/errors',
      persist: false,
      onAttempt: async (attempt, now) => {
        await logAttempt(db, { outcome: attempt.outcome, result: attempt.result, now });
        if (attempt.first && attempt.outcome.correct && !attempt.outcome.selfRated) {
          cleared.current += await resolveForExercise(
            db,
            tag,
            baseExerciseId(attempt.outcome.exerciseId),
          );
        }
      },
      onFinish: async (state, _events, now) => {
        const completion = await finishDrill(db, state, now);
        if (blockId) await markBlock(db, blockId.slice(0, 10), blockId, 'done');
        return completion;
      },
      summary: ({ completion, saving, state, navigate }) => ({
        body: (
          <FixitSummary
            summary={completion?.summary ?? summarise(state)}
            cleared={saving ? null : cleared.current}
          />
        ),
        secondary: (
          <Button
            variant="tertiary"
            className="whitespace-nowrap"
            disabled={saving}
            onClick={() => {
              navigate('/today');
            }}
          >
            {t('review.summary.toToday')}
          </Button>
        ),
        primary: (
          <Button
            className="flex-1 whitespace-nowrap md:flex-none"
            disabled={saving}
            onClick={() => {
              navigate('/errors');
            }}
          >
            {t('errors.fixit.toNotebook')}
          </Button>
        ),
      }),
    }),
    [blockId, data, db, deps, t, tag],
  );

  return <SessionRunner source={source} stored={null} />;
}
