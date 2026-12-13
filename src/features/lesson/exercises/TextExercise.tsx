import { useId, useState, type KeyboardEvent } from 'react';
import { Input, Textarea } from '@/components/ui/Field';
import type { Exercise } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { PlayBar } from '../PlayBar';
import type { ViewProps } from './types';

export type TextType = 'listen-type' | 'translate-type' | 'cloze-type' | 'dictation' | 'transform';
export type TextExerciseData = Extract<Exercise, { type: TextType }>;

export function revealedPart(answer: string, level: number): string {
  if (level <= 0 || answer.length === 0) return '';
  const words = answer.trim().split(/\s+/);
  if (words.length > 1) return `${words.slice(0, Math.min(level, words.length - 1)).join(' ')} …`;
  const letters = [...answer];
  const shown = level === 1 ? 1 : Math.ceil(letters.length / 2);
  return `${letters.slice(0, shown).join('')}${' _'.repeat(Math.max(0, letters.length - shown))}`.trim();
}

function firstAnswer(exercise: TextExerciseData): string {
  if (exercise.type === 'dictation') return exercise.accepted?.[0] ?? exercise.text;
  return exercise.accepted[0] ?? '';
}

export function TextExercise({
  exercise,
  result,
  hintLevel,
  onResponse,
  onSubmit,
}: ViewProps<TextExerciseData>) {
  const t = useT();
  const labelId = useId();
  const [text, setText] = useState('');
  const hint = revealedPart(firstAnswer(exercise), hintLevel);
  const checked = result !== null;

  const change = (value: string) => {
    setText(value);
    onResponse(value.trim() === '' ? null : { kind: 'text', text: value });
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && text.trim() !== '' && !checked) {
      event.preventDefault();
      onSubmit();
    }
  };

  const tone = !checked
    ? ''
    : result.status === 'wrong'
      ? 'border-brick bg-brick-soft'
      : result.status === 'almost'
        ? 'border-saffron bg-saffron-soft'
        : 'border-leaf bg-leaf-soft';

  const area = (
    <Textarea
      lang="en"
      rows={3}
      value={text}
      readOnly={checked}
      onChange={(event) => {
        change(event.target.value);
      }}
      onKeyDown={(event) => {
        if (
          event.key === 'Enter' &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing &&
          text.trim() !== '' &&
          !checked
        ) {
          event.preventDefault();
          onSubmit();
        }
      }}
      aria-labelledby={labelId}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      placeholder={hint === '' ? t('ex.typeAnswer') : hint}
      className={cn('max-w-lg text-read', tone)}
    />
  );

  const input = (
    <Input
      lang="en"
      value={text}
      readOnly={checked}
      onChange={(event) => {
        change(event.target.value);
      }}
      onKeyDown={keyDown}
      aria-labelledby={labelId}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      placeholder={hint === '' ? t('ex.typeAnswer') : hint}
      className={cn(
        'text-center text-read',
        exercise.type === 'cloze-type' ? 'mx-1 inline-block w-40 align-baseline' : 'max-w-lg',
        tone,
      )}
    />
  );

  return (
    <>
      {exercise.type === 'listen-type' ? (
        <PlayBar text={exercise.audioText} large hideText />
      ) : null}
      {exercise.type === 'dictation' ? <PlayBar text={exercise.text} large hideText /> : null}
      {exercise.type === 'transform' ? (
        <div className="flex flex-col items-center gap-2">
          <p lang="en" className="text-title font-semibold text-ink">
            {exercise.source}
          </p>
          <p lang="az" className="text-read text-ink-2">
            {exercise.taskAz}
          </p>
        </div>
      ) : null}
      {exercise.type === 'translate-type' ? (
        <p lang="az" className="text-title font-semibold text-ink">
          {exercise.az}
        </p>
      ) : null}
      {exercise.type === 'cloze-type' ? (
        <div className="flex flex-col items-center gap-3">
          <p lang="en" className="flex flex-wrap items-baseline justify-center text-title text-ink">
            {exercise.before}
            {input}
            {exercise.after}
          </p>
          {exercise.hintAz ? <p className="text-read text-ink-2">{exercise.hintAz}</p> : null}
        </div>
      ) : (
        <div className="flex w-full justify-center">
          {exercise.type === 'dictation' ? area : input}
        </div>
      )}
      <span id={labelId} className="sr-only">
        {exercise.type === 'cloze-type' ? t('ex.gap') : t('ex.typeAnswer')}
      </span>
    </>
  );
}
