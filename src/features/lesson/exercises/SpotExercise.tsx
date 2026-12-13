import { useState } from 'react';
import { Input } from '@/components/ui/Field';
import type { Exercise } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import type { ViewProps } from './types';

export type SpotType = 'error-spot' | 'error-correct';
export type SpotExerciseData = Extract<Exercise, { type: SpotType }>;

const PUNCTUATION = /^[.,!?;:]+$/;

function tokenGroups(tokens: readonly string[]): { at: number; token: string; after: string }[] {
  const groups: { at: number; token: string; after: string }[] = [];
  tokens.forEach((token, at) => {
    if (PUNCTUATION.test(token)) {
      const last = groups.at(-1);
      if (last) last.after += token;
      return;
    }
    groups.push({ at, token, after: '' });
  });
  return groups;
}

function TokenButton({
  token,
  joined,
  picked,
  isWrong,
  dimmed,
  checked,
  onPick,
}: {
  token: string;
  joined: boolean;
  picked: boolean;
  isWrong: boolean;
  dimmed: boolean;
  checked: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={checked || dimmed}
      aria-pressed={picked}
      onClick={onPick}
      className={cn(
        'min-h-11 rounded-xs border pl-2 transition-colors fast disabled:cursor-default',
        joined ? 'pr-0.5' : 'pr-2',
        picked
          ? 'border-indigo bg-indigo-soft shadow-[inset_0_0_0_1px_var(--indigo)]'
          : 'border-transparent hover:bg-mist',
        dimmed && 'opacity-30',
        checked && isWrong && 'border-leaf bg-leaf-soft',
        checked && picked && !isWrong && 'border-brick bg-brick-soft',
      )}
    >
      {token}
    </button>
  );
}

export function SpotExercise({
  exercise,
  result,
  hintLevel,
  onResponse,
  onSubmit,
}: ViewProps<SpotExerciseData>) {
  const t = useT();
  const [index, setIndex] = useState<number | null>(null);
  const [fix, setFix] = useState('');
  const checked = result !== null;
  const correcting = exercise.type === 'error-correct';

  const publish = (at: number | null, text: string) => {
    if (at === null) onResponse(null);
    else if (!correcting) onResponse({ kind: 'spot', index: at });
    else onResponse(text.trim() === '' ? null : { kind: 'spot', index: at, text });
  };

  const radius = hintLevel >= 2 ? 1 : 2;
  const dimmed = (position: number) =>
    hintLevel >= 1 && !checked && Math.abs(position - exercise.wrongIndex) > radius;

  const groups = tokenGroups(exercise.tokens);

  return (
    <>
      <p lang="en" className="flex flex-wrap justify-center gap-x-1 gap-y-2 text-title text-ink">
        {groups.map((group) => (
          <span key={group.at} className="inline-flex items-baseline">
            <TokenButton
              token={group.token}
              joined={group.after !== ''}
              picked={index === group.at}
              isWrong={group.at === exercise.wrongIndex}
              dimmed={dimmed(group.at)}
              checked={checked}
              onPick={() => {
                setIndex(group.at);
                publish(group.at, fix);
              }}
            />
            {group.after}
          </span>
        ))}
      </p>
      {correcting && index !== null ? (
        <Input
          lang="en"
          value={fix}
          readOnly={checked}
          aria-label={t('ex.fixWord')}
          placeholder={t('ex.fixWord')}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="max-w-xs text-center text-read"
          onChange={(event) => {
            setFix(event.target.value);
            publish(index, event.target.value);
          }}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.nativeEvent.isComposing &&
              fix.trim() !== '' &&
              !checked
            ) {
              event.preventDefault();
              onSubmit();
            }
          }}
        />
      ) : null}
    </>
  );
}
