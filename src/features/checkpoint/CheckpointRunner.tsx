import '@/i18n/dict/lesson';
import '@/i18n/dict/passport';
import { useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { useDatabase } from '@/data/db-context';
import { checkpointMinutes } from '@/engine/checkpoint';
import { useT } from '@/i18n/use-t';
import { logAttempt } from '../lesson/lesson-persistence';
import { SessionRunner, type SessionSource } from '../lesson/SessionRunner';
import type { CheckpointRun } from './checkpoint-data';
import { finishCheckpoint, isCheckpointDetail } from './checkpoint-service';
import { CheckpointSummary } from './CheckpointSummary';

export function CheckpointRunner({ run }: { run: CheckpointRun }) {
  const { db } = useDatabase();
  const t = useT();
  const title = t('cp.title', { level: run.level });

  const source = useMemo<SessionSource>(
    () => ({
      id: run.id,
      title,
      ctx: run.ctx,
      deps: {
        exam: true,
        lesson: {
          id: run.id,
          kind: 'words',
          titleAz: title,
          estimatedMinutes: checkpointMinutes(run.checkpoint),
          steps: run.steps,
        },
        bank: run.bank,
        pool: {
          exercises: run.exercises,
          sense: (itemId) => {
            const found = run.data.sources.sense(itemId);
            return found
              ? { lemma: found.word.lemma, meaningAz: found.sense.meaningAz[0] ?? '' }
              : undefined;
          },
          neighbours: (itemId) =>
            run.data.sources
              .neighboursOf(itemId)
              .map(({ lemma, meaningAz }) => ({ lemma, meaningAz })),
        },
      },
      unitId: null,
      exitTo: '/passport',
      persist: true,
      onAttempt: (attempt, now) => logAttempt(db, { ...attempt, now }),
      onFinish: (state, _events, now) => finishCheckpoint({ db, run, state, now }),
      summary: ({ completion, saving, navigate }) => {
        const detail = completion?.detail;
        const passed = isCheckpointDetail(detail) && detail.result.passed;
        return {
          body: <CheckpointSummary detail={detail} xp={completion?.xp ?? 0} />,
          secondary: (
            <Button
              variant="tertiary"
              className="whitespace-nowrap"
              disabled={saving}
              onClick={() => {
                navigate(
                  passed
                    ? `/passport/certificate/${run.level.toLowerCase()}`
                    : `/checkpoint/${run.level.toLowerCase()}`,
                );
              }}
            >
              {passed ? t('cp.result.certificate') : t('cp.result.retry')}
            </Button>
          ),
          primary: (
            <Button
              className="flex-1 whitespace-nowrap md:flex-none"
              disabled={saving}
              onClick={() => {
                navigate('/passport');
              }}
            >
              {t('cp.toPassport')}
            </Button>
          ),
        };
      },
    }),
    [db, run, t, title],
  );

  return <SessionRunner key={run.id} source={source} stored={run.stored} />;
}
