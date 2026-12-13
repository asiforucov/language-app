import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { useDatabase } from '@/data/db-context';
import type { Exercise } from '@/data/schemas';
import { checkAnswer, type CheckResult, type Response } from '@/engine/answer-check';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { ExerciseView } from '../lesson/exercises/ExerciseView';
import { logAttempt } from '../lesson/lesson-persistence';
import { outcomeOf } from '../lesson/outcome';

export function Quiz({
  exercises,
  onDone,
}: {
  exercises: readonly Exercise[];
  onDone?: (right: number, total: number) => void;
}) {
  const t = useT();
  const { db } = useDatabase();
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Response | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [right, setRight] = useState(0);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const exercise = exercises[index];
  const last = index >= exercises.length - 1;

  const check = () => {
    if (!exercise || !draft || result) return;
    const checked = checkAnswer(exercise, draft);
    setResult(checked);
    if (checked.correct) setRight((value) => value + 1);
    logAttempt(db, {
      outcome: outcomeOf(exercise, draft, checked, Date.now() - shownAt),
      result: checked,
      now: new Date(),
    }).catch(() => undefined);
  };

  const next = () => {
    if (last) onDone?.(right, exercises.length);
    setIndex((value) => value + 1);
    setDraft(null);
    setResult(null);
    setShownAt(Date.now());
  };

  const restart = () => {
    setIndex(0);
    setDraft(null);
    setResult(null);
    setRight(0);
    setShownAt(Date.now());
  };

  if (!exercise) {
    return (
      <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-4 text-center">
        <h3 className="font-display text-title-s font-semibold text-ink">
          {t('handbook.quiz.done')}
        </h3>
        <p className="tabular font-display text-title font-semibold text-ink">
          {t('handbook.quiz.score', { right, total: exercises.length })}
        </p>
        <Button variant="secondary" onClick={restart}>
          {t('handbook.quiz.again')}
        </Button>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="tabular text-small text-ink-2">
        {t('handbook.quiz.progress', { current: index + 1, total: exercises.length })}
      </p>
      <ExerciseView
        key={exercise.id}
        exercise={exercise}
        result={result}
        hintLevel={0}
        translation={null}
        onResponse={setDraft}
        onSubmit={check}
      />
      <div className="flex flex-wrap items-center gap-3">
        {result ? (
          <>
            <p
              lang="az"
              role="status"
              className={cn(
                'min-w-0 flex-1 text-read',
                result.correct ? 'text-leaf' : 'text-ink-2',
              )}
            >
              {exercise.explainAz}
            </p>
            <Button onClick={next}>{last ? t('action.finish') : t('action.next')}</Button>
          </>
        ) : (
          <Button disabled={!draft} onClick={check}>
            {t('action.check')}
          </Button>
        )}
      </div>
    </div>
  );
}
