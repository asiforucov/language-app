import { Check, X } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Choice {
  value: string;
  label: ReactNode;
  lang?: 'az' | 'en';
  ariaLabel?: string;
  disabled?: boolean;
}

export type ChoiceResult = { correct: string; chosen: string } | null;

interface ChoiceListProps {
  choices: readonly Choice[];
  value: string;
  onValueChange: (value: string) => void;
  result?: ChoiceResult;
  columns?: 1 | 2;
  layout?: 'list' | 'row';
  locked?: boolean;
  'aria-label': string;
  className?: string;
}

function stateClasses(chosen: boolean, correct: boolean, wrong: boolean): string {
  if (correct) return 'border-leaf bg-leaf-soft text-ink';
  if (wrong) return 'border-brick bg-brick-soft text-ink';
  if (chosen) {
    return 'border-indigo bg-indigo-soft text-ink shadow-[inset_0_0_0_1px_var(--indigo)]';
  }
  return 'border-line-strong bg-paper text-ink hover:bg-mist';
}

export function ChoiceList({
  choices,
  value,
  onValueChange,
  result = null,
  columns = 2,
  layout = 'list',
  locked: frozen = false,
  className,
  ...labelProps
}: ChoiceListProps) {
  const locked = result !== null || frozen;
  const row = layout === 'row';
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onValueChange}
      disabled={locked}
      className={cn(
        row ? 'flex w-full flex-wrap justify-center gap-3' : 'grid w-full grid-cols-1 gap-3',
        !row && columns === 2 && 'md:grid-cols-2',
        className,
      )}
      {...labelProps}
    >
      {choices.map((choice, index) => {
        const chosen = choice.value === value;
        const correct = result !== null && choice.value === result.correct;
        const wrong = result !== null && chosen && choice.value !== result.correct;
        return (
          <RadioGroup.Item
            key={choice.value}
            value={choice.value}
            disabled={locked || choice.disabled === true}
            aria-label={choice.ariaLabel}
            className={cn(
              'flex min-w-0 items-center gap-3 rounded-xs border px-4 py-2 text-left text-read transition-colors fast disabled:cursor-default',
              row ? 'min-h-16 min-w-20 justify-center text-title-s' : 'min-h-14',
              choice.disabled === true && !locked && 'opacity-40 line-through',
              stateClasses(chosen, correct, wrong),
            )}
          >
            {row ? null : (
              <span className="tabular hidden size-7 shrink-0 place-items-center rounded-xs bg-mist text-caption font-medium text-ink-2 pointer-fine:grid">
                {index + 1}
              </span>
            )}
            <span lang={choice.lang} className={cn('min-w-0', row ? 'text-center' : 'flex-1')}>
              {choice.label}
            </span>
            {correct ? (
              <Check
                size={20}
                strokeWidth={2.5}
                aria-hidden="true"
                className="shrink-0 text-leaf"
              />
            ) : null}
            {wrong ? (
              <X size={20} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-brick" />
            ) : null}
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}
