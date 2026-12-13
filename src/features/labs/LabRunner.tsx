import '@/i18n/dict/labs';
import '@/i18n/dict/lesson';
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { useDatabase } from '@/data/db-context';
import type { Exercise, Lesson } from '@/data/schemas';
import { summarise, type SessionDeps, type SessionSummary } from '@/engine/lesson-session';
import type { XpEvent } from '@/engine/xp';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { finishDrill } from '../errors/notebook-data';
import { recordXp } from '../gamification/xp-service';
import { logAttempt } from '../lesson/lesson-persistence';
import { Stat } from '../lesson/LessonSummary';
import { SessionRunner, type SessionSource } from '../lesson/SessionRunner';
import type { ReviewData } from '../review/review-data';
import { applyChunkRating, ratingOfScore } from './speak-cards';

function LabSummary({ summary, xp }: { summary: SessionSummary; xp: number }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col items-center gap-5 rounded-l bg-indigo p-6 text-center text-on-indigo shadow-[0_6px_0_0_var(--indigo-active)] md:p-8">
        <span
          aria-hidden="true"
          className="grid size-16 place-items-center rounded-full bg-on-indigo text-ink"
        >
          <Check size={32} strokeWidth={2.5} />
        </span>
        <h2 className="font-display text-page font-semibold">{t('labs.session.summaryTitle')}</h2>
        <div className="flex w-full flex-col items-center gap-2">
          <p className="tabular font-display text-display font-semibold">{summary.exercises}</p>
          <p className="text-read opacity-90">{t('labs.session.count')}</p>
          <p className="tabular text-read opacity-90">
            {t('summary.accuracy', { right: summary.firstTryCorrect, total: summary.exercises })}
          </p>
          <p lang="az" className="measure pt-1 text-read opacity-95">
            {summary.accuracy >= 0.8 ? t('labs.session.strong') : t('labs.session.growth')}
          </p>
        </div>
      </section>
      {xp > 0 ? (
        <dl className="flex justify-center">
          <Stat label={t('summary.xp')} value={String(xp)} />
        </dl>
      ) : null}
    </div>
  );
}

interface LabRunnerProps {
  id: string;
  title: string;
  exercises: readonly Exercise[];
  data: ReviewData;
  exitTo: string;
  againTo: string;
  steps?: Lesson['steps'] | undefined;
  backLabel?: DictKey;
  onDone?: (now: Date) => Promise<void>;
}

function labXp(id: string): XpEvent | null {
  if (id === 'lab-speak-roleplay') return { kind: 'roleplay' };
  if (id === 'lab-speak-talk') return { kind: 'timed-talk' };
  return null;
}

export function LabRunner({
  id,
  title,
  exercises,
  data,
  exitTo,
  againTo,
  steps,
  backLabel = 'labs.session.back',
  onDone,
}: LabRunnerProps) {
  const { db } = useDatabase();
  const t = useT();

  const deps = useMemo<SessionDeps>(
    () => ({
      lesson: {
        id,
        kind: 'words',
        titleAz: title,
        estimatedMinutes: Math.max(1, Math.round(exercises.length / 2)),
        steps:
          steps ??
          exercises.map((exercise) => ({
            type: 'exercise' as const,
            exerciseId: exercise.id,
          })),
      },
      bank: new Map(exercises.map((exercise) => [exercise.id, exercise])),
      pool: {
        exercises: [...exercises],
        sense: (itemId) => {
          const found = data.sources.sense(itemId);
          return found
            ? { lemma: found.word.lemma, meaningAz: found.sense.meaningAz[0] ?? '' }
            : undefined;
        },
        neighbours: (itemId) =>
          data.sources.neighboursOf(itemId).map(({ lemma, meaningAz }) => ({ lemma, meaningAz })),
      },
    }),
    [data, exercises, id, steps, title],
  );

  const source = useMemo<SessionSource>(
    () => ({
      id,
      title,
      ctx: data.lookup,
      deps,
      unitId: null,
      exitTo,
      persist: false,
      onAttempt: async (attempt, now) => {
        await logAttempt(db, { outcome: attempt.outcome, result: attempt.result, now });
        const exercise = exercises.find((entry) => entry.id === attempt.outcome.exerciseId);
        if (attempt.first && attempt.outcome.selfRated && exercise) {
          await applyChunkRating(db, exercise.targets, ratingOfScore(attempt.outcome.score), now);
        }
      },
      onFinish: async (state, _events, now) => {
        const done = await finishDrill(db, state, now);
        await onDone?.(now);
        if (id === 'lab-lexicon') {
          const accuracy = summarise(state).accuracy;
          return { ...done, xp: await recordXp(db, { kind: 'game', gameId: 'lexicon', score: accuracy }, id, now) };
        }
        const event = labXp(id);
        if (!event) return done;
        return { ...done, xp: await recordXp(db, event, id, now, 'day') };
      },
      summary: ({ completion, saving, state, navigate }) => ({
        body: (
          <LabSummary summary={completion?.summary ?? summarise(state)} xp={completion?.xp ?? 0} />
        ),
        secondary: (
          <Button
            variant="tertiary"
            className="whitespace-nowrap"
            disabled={saving}
            onClick={() => {
              navigate(exitTo);
            }}
          >
            {t(backLabel)}
          </Button>
        ),
        primary: (
          <Button
            className="flex-1 whitespace-nowrap md:flex-none"
            disabled={saving}
            onClick={() => {
              navigate(againTo);
            }}
          >
            {t('labs.session.again')}
          </Button>
        ),
      }),
    }),
    [againTo, backLabel, data, db, deps, exercises, exitTo, id, onDone, t, title],
  );

  return <SessionRunner source={source} stored={null} />;
}
