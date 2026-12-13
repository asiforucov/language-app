import { RadioGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SegmentOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps {
  options: readonly SegmentOption[];
  value: string;
  onValueChange: (value: string) => void;
  'aria-label': string;
  className?: string;
  fullWidth?: boolean;
}

export function SegmentedControl({
  options,
  value,
  onValueChange,
  className,
  fullWidth,
  ...labelProps
}: SegmentedControlProps) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onValueChange}
      orientation="horizontal"
      className={cn(
        'inline-flex max-w-full flex-wrap gap-1 rounded-s bg-mist p-1',
        fullWidth && 'flex w-full flex-wrap sm:flex-nowrap',
        className,
      )}
      {...labelProps}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="inline-flex min-h-9 flex-1 items-center whitespace-nowrap justify-center gap-1.5 rounded-xs px-3 text-small text-ink-2 transition-colors fast pointer-coarse:min-h-11 hover:text-ink data-[state=checked]:bg-paper data-[state=checked]:font-medium data-[state=checked]:text-ink data-[state=checked]:shadow-[inset_0_0_0_1px_var(--line-strong)]"
        >
          {option.icon}
          <span className="min-w-0 text-center">{option.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
