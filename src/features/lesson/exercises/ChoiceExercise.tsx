import { Volume2 } from 'lucide-react';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ChoiceList, type Choice } from '@/components/ChoiceList';
import type { Exercise } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { CHARACTER_NAMES } from '../characters';
import { useOptionKeys } from '../option-keys';
import { usePlayback } from '../playback';
import { PlayBar } from '../PlayBar';
import type { ViewProps } from './types';

export type ChoiceType =
  | 'mcq-meaning'
  | 'mcq-reverse'
  | 'image-pick'
  | 'listen-pick'
  | 'cloze-choice'
  | 'dialogue-choice'
  | 'explain-why'
  | 'minimal-pair'
  | 'stress-tap'
  | 'true-false';

export type ChoiceExerciseData = Extract<Exercise, { type: ChoiceType }>;

interface Model {
  count: number;
  answer: string;
  labels: ReactNode[];
  ariaLabels?: string[];
  lang: 'az' | 'en' | undefined;
  layout: 'list' | 'row';
  columns: 1 | 2;
}

function leadClass(text: string): string {
  if (text.length > 60) {
    return 'measure text-left text-read font-medium text-ink [overflow-wrap:anywhere]';
  }
  return cn(
    'font-display font-semibold text-ink [overflow-wrap:anywhere]',
    text.length <= 14 ? 'text-prompt' : 'text-title',
  );
}

function ComparePlay({ words }: { words: readonly string[] }) {
  const { play } = usePlayback();
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {words.map((word) => (
        <button
          key={word}
          type="button"
          lang="en"
          aria-label={t('audio.playItem', { text: word })}
          onClick={() => {
            void play(word);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-paper px-4 text-small font-medium text-ink transition-colors fast hover:bg-mist"
        >
          <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
          {word}
        </button>
      ))}
    </div>
  );
}

export function emojiSrc(code: string): string {
  return `${import.meta.env.BASE_URL}emoji/${code}.svg`;
}

function build(exercise: ChoiceExerciseData): Model {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'explain-why':
      return {
        count: exercise.options.length,
        answer: String(exercise.answer),
        labels: exercise.options,
        lang: 'az',
        layout: 'list',
        columns: 2,
      };
    case 'mcq-reverse':
    case 'listen-pick':
    case 'dialogue-choice':
    case 'cloze-choice':
      return {
        count: exercise.options.length,
        answer: String(exercise.answer),
        labels: exercise.options,
        lang: 'en',
        layout: 'list',
        columns: exercise.type === 'dialogue-choice' ? 1 : 2,
      };
    case 'image-pick':
      return {
        count: exercise.options.length,
        answer: String(exercise.answer),
        labels: exercise.options.map((option) => (
          <img
            key={option.image}
            src={emojiSrc(option.image)}
            alt=""
            width={72}
            height={72}
            className="mx-auto size-16 rounded-s bg-tile p-1 md:size-[4.5rem]"
          />
        )),
        ariaLabels: exercise.options.map((option) => option.altAz),
        lang: undefined,
        layout: 'list',
        columns: 2,
      };
    case 'minimal-pair':
      return {
        count: 2,
        answer: String(exercise.target),
        labels: [...exercise.pair],
        lang: 'en',
        layout: 'row',
        columns: 2,
      };
    case 'stress-tap':
      return {
        count: exercise.syllables.length,
        answer: String(exercise.stressIndex),
        labels: exercise.syllables,
        lang: 'en',
        layout: 'row',
        columns: 2,
      };
    case 'true-false':
      return {
        count: 2,
        answer: exercise.answer ? '0' : '1',
        labels: [],
        lang: undefined,
        layout: 'row',
        columns: 2,
      };
  }
}

function StemText({ text }: { text: string }) {
  const cut = Math.max(text.lastIndexOf('. '), text.lastIndexOf('! '));
  if (text.length <= 60 || !text.endsWith('?') || cut < 0) {
    return (
      <p lang="en" className={leadClass(text)}>
        {text}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p lang="en" className="measure text-left text-read text-ink">
        {text.slice(0, cut + 1)}
      </p>
      <p lang="en" className="measure text-left text-read font-semibold text-ink">
        {text.slice(cut + 2)}
      </p>
    </div>
  );
}

function Stem({ exercise }: { exercise: ChoiceExerciseData }) {
  const t = useT();
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'image-pick':
      return (
        <div className="flex flex-col items-center gap-3">
          <StemText text={exercise.stem.en} />
          <PlayBar text={exercise.stem.en} />
        </div>
      );
    case 'mcq-reverse':
      return (
        <p lang="az" className={leadClass(exercise.stem.az)}>
          {exercise.stem.az}
        </p>
      );
    case 'listen-pick':
      return <PlayBar text={exercise.audioText} large hideText />;
    case 'minimal-pair':
      return <PlayBar text={exercise.pair[exercise.target]} large hideText />;
    case 'stress-tap':
      return (
        <div className="flex flex-col items-center gap-3">
          <p lang="en" className="sr-only">
            {exercise.word}
          </p>
          <PlayBar text={exercise.word} />
        </div>
      );
    case 'cloze-choice':
      return (
        <p lang="en" className="text-title text-ink">
          {exercise.before}
          <span className="mx-1 inline-block min-w-16 border-b-2 border-ink-3 align-baseline">
            <span className="sr-only">{t('ex.gap')}</span>
          </span>
          {exercise.after}
        </p>
      );
    case 'dialogue-choice':
      return (
        <ul className="flex w-full flex-col gap-2 text-left">
          {exercise.context.map((line, index) => (
            <li
              key={index}
              className="max-w-[85%] self-start rounded-m bg-mist px-4 py-2 text-read text-ink"
            >
              <span className="block text-caption font-medium text-ink-2">
                {CHARACTER_NAMES[line.speaker]}
              </span>
              <span lang="en">{line.en}</span>
            </li>
          ))}
        </ul>
      );
    case 'explain-why':
      return (
        <div className="flex flex-col items-center gap-2">
          <p lang="en" className="text-title text-ink">
            {exercise.sentence}
          </p>
          <p className="text-read text-ink-2">
            {t('ex.whyThis')}{' '}
            <span lang="en" className="font-semibold text-ink">
              {exercise.focus}
            </span>
          </p>
          <PlayBar text={exercise.sentence} />
        </div>
      );
    case 'true-false':
      return (
        <p lang="en" className="text-title text-ink">
          {exercise.statement}
        </p>
      );
  }
}

function chosenFrom(value: string): number | null {
  return value === '' ? null : Number(value);
}

export function ChoiceExercise({
  exercise,
  result,
  hintLevel,
  onResponse,
}: ViewProps<ChoiceExerciseData>) {
  const t = useT();
  const model = useMemo(() => build(exercise), [exercise]);
  const [picked, setPicked] = useState('');
  const answerIndex = Number(model.answer);

  const eliminated = useMemo(() => {
    if (exercise.type === 'true-false') return new Set<number>();
    const wrong = Array.from({ length: model.count }, (_, index) => index).filter(
      (index) => index !== answerIndex,
    );
    return new Set(wrong.slice(0, Math.max(0, Math.min(hintLevel, model.count - 2))));
  }, [exercise.type, model.count, answerIndex, hintLevel]);

  const choose = useCallback(
    (index: number) => {
      if (result !== null) return;
      setPicked(String(index));
      if (exercise.type === 'true-false') onResponse({ kind: 'bool', value: index === 0 });
      else onResponse({ kind: 'choice', index });
    },
    [exercise.type, onResponse, result, setPicked],
  );

  const allowed = useCallback((index: number) => !eliminated.has(index), [eliminated]);
  useOptionKeys(model.count, result === null, allowed, choose);

  const choices: Choice[] = Array.from({ length: model.count }, (_, index) => {
    const label: ReactNode =
      exercise.type === 'true-false'
        ? index === 0
          ? t('ex.true')
          : t('ex.false')
        : model.labels[index];
    const ariaLabel = model.ariaLabels?.[index];
    return {
      value: String(index),
      label,
      ...(model.lang && exercise.type !== 'true-false' ? { lang: model.lang } : {}),
      ...(ariaLabel ? { ariaLabel } : {}),
      disabled: eliminated.has(index),
    };
  });

  const stressRow = exercise.type === 'stress-tap';
  return (
    <>
      <Stem exercise={exercise} />
      <ChoiceList
        aria-label={t('ex.options')}
        choices={choices}
        value={picked}
        onValueChange={(value) => {
          const index = chosenFrom(value);
          if (index !== null) choose(index);
        }}
        result={result ? { correct: model.answer, chosen: picked } : null}
        layout={model.layout}
        columns={exercise.type === 'image-pick' ? 2 : model.columns}
        className={cn(stressRow && 'text-prompt', exercise.type === 'image-pick' && 'max-w-xl')}
      />
      {exercise.type === 'minimal-pair' && result !== null ? (
        <ComparePlay words={exercise.pair} />
      ) : null}
    </>
  );
}
