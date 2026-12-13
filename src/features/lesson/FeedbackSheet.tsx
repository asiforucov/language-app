import '@/i18n/dict/lesson';
import { Volume2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useSfxOnMount } from '@/audio/use-sfx';
import { StatusBanner, type StatusTone } from '@/components/StatusBanner';
import { Button } from '@/components/ui/Button';
import type { Exercise } from '@/data/schemas';
import type { CheckResult, DiffToken } from '@/engine/answer-check';
import { useT } from '@/i18n/use-t';
import { keepHyphens } from '@/lib/text';
import { correctText } from './exercise-meta';
import { usePlayback } from './playback';

interface FeedbackSheetProps {
  exercise: Exercise;
  result: CheckResult;
  again: boolean;
  last: boolean;
  onNext: () => void;
}

const DIFF_TYPES: ReadonlySet<Exercise['type']> = new Set([
  'dictation',
  'transform',
  'listen-type',
]);

function DiffLine({ diff }: { diff: readonly DiffToken[] }) {
  const t = useT();
  return (
    <p lang="en" className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-read">
      <span lang="az" className="text-small font-medium text-ink-2">
        {t('feedback.diff')}:
      </span>
      {diff.map((part, index) => {
        if (part.type === 'equal') return <span key={index}>{part.actual}</span>;
        if (part.type === 'missing') {
          return (
            <span
              key={index}
              className="rounded-xs border border-dashed border-brick px-1 text-brick"
            >
              {part.expected}
              <span className="sr-only"> ({t('feedback.diffMissing')})</span>
            </span>
          );
        }
        if (part.type === 'extra') {
          return (
            <del key={index} className="text-ink-2">
              {part.actual}
              <span className="sr-only"> ({t('feedback.diffExtra')})</span>
            </del>
          );
        }
        return (
          <span key={index}>
            <del className="text-brick">
              {part.actual}
              <span className="sr-only">
                {' '}
                ({t(part.type === 'misspelled' ? 'feedback.diffSpelling' : 'feedback.diffWrong')})
              </span>
            </del>{' '}
            <ins className="rounded-xs bg-leaf-soft px-1 no-underline">{part.expected}</ins>
          </span>
        );
      })}
    </p>
  );
}

function toneOf(result: CheckResult): StatusTone {
  if (result.selfRated) return result.correct ? 'correct' : 'info';
  if (result.status === 'almost') return 'almost';
  return result.correct ? 'correct' : 'notYet';
}

export function FeedbackSheet({ exercise, result, again, last, onNext }: FeedbackSheetProps) {
  const t = useT();
  const tone = toneOf(result);
  useSfxOnMount(tone === 'correct' ? 'correct' : tone === 'info' ? null : 'notYet');
  const { play } = usePlayback();
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, []);
  const spoken = correctText(exercise);
  const grammarId = exercise.targets.find((target) => target.startsWith('g-'));
  const title = result.selfRated
    ? result.correct
      ? t('feedback.selfGood')
      : t('feedback.selfAgain')
    : undefined;
  const showAnswer = !result.selfRated && (!result.correct || result.status === 'almost');
  const showDiff =
    showAnswer &&
    DIFF_TYPES.has(exercise.type) &&
    (result.diff?.some((part) => part.type !== 'equal') ?? false) &&
    result.expected.split(/\s+/).length >= 3;

  return (
    <div className="mx-auto flex max-w-(--stage-max) flex-col gap-2 px-3 py-3 md:px-6">
      <StatusBanner tone={tone} {...(title ? { title } : {})}>
        {result.status === 'almost' ? <p>{t('feedback.typo')}</p> : null}
        {showAnswer ? (
          <p>
            <span className="font-medium">
              {exercise.type === 'error-spot' ? t('feedback.wrongWord') : t('status.correctAnswer')}
              {': '}
            </span>
            <span lang="en">{result.expected}</span>
          </p>
        ) : null}
        {showDiff && result.diff ? <DiffLine diff={result.diff} /> : null}
        {result.wrongExplain ? <p lang="az">{keepHyphens(result.wrongExplain)}</p> : null}
        <p lang="az" className="text-read text-ink-2">
          {keepHyphens(exercise.explainAz)}
        </p>
        {again ? <p className="mt-1 text-small text-ink-2">{t('feedback.again')}</p> : null}
      </StatusBanner>
      <div className="flex flex-wrap items-center gap-2">
        {spoken ? (
          <Button
            variant="tertiary"
            size="sm"
            icon={<Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => {
              void play(spoken);
            }}
          >
            {t('action.listen')}
          </Button>
        ) : null}
        {grammarId ? (
          <Button asChild variant="tertiary" size="sm">
            <Link to={`/grammar/${grammarId}`} target="_blank" rel="noreferrer">
              {t('feedback.why')}
            </Link>
          </Button>
        ) : null}
        <Button ref={nextRef} className="ml-auto w-full md:w-auto" onClick={onNext}>
          {last ? t('action.finish') : t('action.next')}
        </Button>
      </div>
    </div>
  );
}
