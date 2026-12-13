import '@/i18n/dict/lesson';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import type { UnitContext } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { Lesson } from '@/data/schemas';
import { summarise } from '@/engine/lesson-session';
import { useT } from '@/i18n/use-t';
import { buildDeps, highlightSentence, nextLessonId } from './lesson-data';
import {
  completeLesson,
  loadStored,
  logAttempt,
  sessionXp,
  type CompletionResult,
} from './lesson-persistence';
import { LessonSummary } from './LessonSummary';
import { SessionRunner, type SessionSource } from './SessionRunner';

interface LessonRunnerProps {
  env: { ctx: UnitContext; lesson: Lesson };
  exitTo: string;
}

export function LessonRunner({ env, exitTo }: LessonRunnerProps) {
  const { db } = useDatabase();
  const t = useT();
  const { ctx, lesson } = env;
  const [params] = useSearchParams();
  const skip = params.get('skip') === '1';
  const stored = useAsync(() => loadStored(db, lesson.id), [db, lesson.id]);

  const source = useMemo<SessionSource>(
    () => ({
      id: lesson.id,
      title: lesson.titleAz,
      ctx,
      deps: buildDeps(ctx, lesson),
      unitId: ctx.unit.id,
      exitTo,
      persist: true,
      onAttempt: (attempt, now) => logAttempt(db, { unitId: ctx.unit.id, ...attempt, now }),
      onFinish: (state, events, now) =>
        completeLesson({ db, ctx, lesson, state, events, now, ...(skip ? { skip } : {}) }),
      summary: ({ completion, saving, state, navigate }) => {
        const follow = nextLessonId(ctx, lesson.id);
        const done: CompletionResult | null = completion;
        return {
          body: (
            <LessonSummary
              summary={done?.summary ?? summarise(state)}
              xp={done?.xp ?? sessionXp(state)}
              bossPassed={done?.bossPassed ?? null}
              lessonKind={lesson.kind}
              highlight={highlightSentence(ctx, lesson)}
            />
          ),
          secondary: follow ? (
            <Button
              variant="tertiary"
              className="whitespace-nowrap"
              disabled={saving}
              onClick={() => {
                navigate(exitTo);
              }}
            >
              {t('summary.toUnit')}
            </Button>
          ) : null,
          primary: (
            <Button
              className="flex-1 whitespace-nowrap md:flex-none"
              disabled={saving}
              onClick={() => {
                navigate(follow ? `/learn/${follow}` : exitTo);
              }}
            >
              {follow ? t('summary.nextLesson') : t('summary.toUnit')}
            </Button>
          ),
        };
      },
    }),
    [ctx, db, exitTo, lesson, skip, t],
  );

  if (stored.status === 'loading') {
    return (
      <div
        className="mx-auto flex min-h-dvh max-w-(--stage-max) flex-col gap-4 p-6"
        aria-busy="true"
      >
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  return (
    <SessionRunner
      key={lesson.id}
      source={source}
      stored={stored.status === 'ready' ? stored.data : null}
    />
  );
}
