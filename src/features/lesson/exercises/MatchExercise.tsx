import { useMemo, useState } from 'react';
import type { Exercise } from '@/data/schemas';
import { createRng } from '@/engine/rng';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import type { ViewProps } from './types';

export type MatchExerciseData = Extract<Exercise, { type: 'match-pairs' }>;

function without(record: Record<number, number>, key: number): Record<number, number> {
  return Object.fromEntries(Object.entries(record).filter(([left]) => Number(left) !== key));
}

function Badge({ n, tone }: { n: number | null; tone: 'idle' | 'on' | 'right' | 'wrong' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'tabular grid size-7 shrink-0 place-items-center rounded-full text-caption font-semibold',
        tone === 'idle' && 'bg-mist text-ink-2',
        tone === 'on' && 'bg-indigo text-on-indigo',
        tone === 'right' && 'bg-leaf text-on-leaf',
        tone === 'wrong' && 'bg-brick text-on-brick',
      )}
    >
      {n ?? ''}
    </span>
  );
}

export function MatchExercise({
  exercise,
  result,
  hintLevel,
  onResponse,
}: ViewProps<MatchExerciseData>) {
  const t = useT();
  const pairs = exercise.pairs;
  const rightOrder = useMemo(
    () => createRng(`${exercise.id}:right`).shuffle(pairs.map((_, index) => index)),
    [exercise.id, pairs],
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [assigned, setAssigned] = useState<Record<number, number>>({});
  const checked = result !== null;

  const forced: Record<number, number> = hintLevel >= 2 ? { 0: 0 } : {};
  const effective: Record<number, number> = { ...assigned, ...forced };
  const owner = new Map(Object.entries(effective).map(([left, right]) => [right, Number(left)]));
  const nextLeft = pairs.findIndex((_, index) => effective[index] === undefined);
  const hinted = hintLevel >= 1 && !checked && nextLeft >= 0 ? nextLeft : null;

  const publish = (next: Record<number, number>) => {
    const filled = Object.keys(next).length;
    if (filled < pairs.length) {
      onResponse(null);
      return;
    }
    onResponse({
      kind: 'pairs',
      pairs: pairs.map(
        (pair, index) => [pair[0], pairs[next[index] ?? index]?.[1] ?? ''] as [string, string],
      ),
    });
  };

  const commit = (next: Record<number, number>) => {
    setAssigned(next);
    publish({ ...next, ...forced });
  };

  const pickLeft = (index: number) => {
    if (checked || index in forced) return;
    if (effective[index] !== undefined) {
      commit(without(assigned, index));
      setSelected(null);
      return;
    }
    setSelected(selected === index ? null : index);
  };

  const pickRight = (rightIndex: number) => {
    if (checked) return;
    const holder = owner.get(rightIndex);
    if (holder !== undefined) {
      if (holder in forced) return;
      commit(without(assigned, holder));
      return;
    }
    if (selected === null) return;
    commit({ ...assigned, [selected]: rightIndex });
    setSelected(null);
  };

  const verdict = (left: number): 'right' | 'wrong' | null => {
    if (!checked) return null;
    return effective[left] === left ? 'right' : 'wrong';
  };

  return (
    <div className="grid w-full grid-cols-2 gap-3 text-left sm:gap-6">
      <div role="group" aria-label={t('ex.pairLeft')} className="flex flex-col gap-2">
        {pairs.map((pair, index) => {
          const matched = effective[index] !== undefined;
          const state = verdict(index);
          return (
            <button
              key={`${pair[0]}-${index}`}
              type="button"
              lang="en"
              disabled={checked}
              aria-pressed={selected === index}
              data-hint={hinted === index ? 'next' : undefined}
              onClick={() => {
                pickLeft(index);
              }}
              className={cn(
                'flex min-h-12 items-center gap-3 rounded-xs border px-3 text-read transition-colors fast disabled:cursor-default',
                selected === index
                  ? 'border-indigo bg-indigo-soft shadow-[inset_0_0_0_1px_var(--indigo)]'
                  : 'border-line-strong bg-paper hover:bg-mist',
                state === 'right' && 'border-leaf bg-leaf-soft',
                state === 'wrong' && 'border-brick bg-brick-soft',
                hinted === index && 'border-saffron shadow-[0_0_0_2px_var(--saffron)]',
              )}
            >
              <Badge
                n={index + 1}
                tone={state ?? (matched || selected === index ? 'on' : 'idle')}
              />
              <span className="min-w-0 flex-1">{pair[0]}</span>
              {matched ? <span className="sr-only">{t('ex.matched')}</span> : null}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label={t('ex.pairRight')} className="flex flex-col gap-2">
        {rightOrder.map((rightIndex) => {
          const holder = owner.get(rightIndex);
          const state = holder !== undefined ? verdict(holder) : null;
          return (
            <button
              key={`${pairs[rightIndex]?.[1]}-${rightIndex}`}
              type="button"
              lang="az"
              disabled={checked}
              onClick={() => {
                pickRight(rightIndex);
              }}
              className={cn(
                'flex min-h-12 items-center gap-3 rounded-xs border px-3 text-read transition-colors fast disabled:cursor-default',
                holder !== undefined
                  ? 'border-indigo bg-indigo-soft'
                  : 'border-line-strong bg-paper hover:bg-mist',
                state === 'right' && 'border-leaf bg-leaf-soft',
                state === 'wrong' && 'border-brick bg-brick-soft',
                hinted !== null &&
                  hinted === rightIndex &&
                  'border-saffron shadow-[0_0_0_2px_var(--saffron)]',
              )}
            >
              <Badge
                n={holder !== undefined ? holder + 1 : null}
                tone={state ?? (holder !== undefined ? 'on' : 'idle')}
              />
              <span className="min-w-0 flex-1">{pairs[rightIndex]?.[1]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
