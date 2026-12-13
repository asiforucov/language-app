import { Check } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface RadioCardOption {
  value: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  disabled?: boolean;
}

interface RadioCardsProps {
  options: readonly RadioCardOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  className?: string;
}

export function RadioCards({
  options,
  value,
  onValueChange,
  className,
  ...labelProps
}: RadioCardsProps) {
  return (
    <RadioGroup.Root
      {...(value !== undefined ? { value } : {})}
      {...(onValueChange ? { onValueChange } : {})}
      className={cn(
        'grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(14rem,100%),1fr))]',
        className,
      )}
      {...labelProps}
    >
      {options.map((option) => {
        const item = (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            {...(option.disabled ? { disabled: true } : {})}
            className={cn(
              'group relative flex min-h-11 min-w-0 items-start gap-3 rounded-m border border-line-strong bg-paper p-4 text-left transition-colors fast hover:bg-mist data-[state=checked]:border-indigo data-[state=checked]:bg-indigo-soft data-[state=checked]:shadow-[inset_0_0_0_1px_var(--indigo)] disabled:pointer-events-none disabled:opacity-50',
              option.action ? 'flex-1' : '',
            )}
          >
            {option.icon ? <span className="mt-0.5 shrink-0 text-ink-2">{option.icon}</span> : null}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-medium text-ink">{option.label}</span>
              {option.description ? (
                <span className="text-small text-ink-2">{option.description}</span>
              ) : null}
            </span>
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-line-strong bg-paper text-on-indigo group-data-[state=checked]:border-indigo group-data-[state=checked]:bg-indigo"
            >
              <RadioGroup.Indicator className="grid place-items-center">
                <Check size={14} strokeWidth={2.5} />
              </RadioGroup.Indicator>
            </span>
          </RadioGroup.Item>
        );
        return option.action ? (
          <div key={option.value} className="flex min-w-0 items-stretch gap-2">
            {item}
            <span className="flex shrink-0 items-center">{option.action}</span>
          </div>
        ) : (
          item
        );
      })}
    </RadioGroup.Root>
  );
}
