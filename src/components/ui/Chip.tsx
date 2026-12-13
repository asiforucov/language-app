import { Check } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> {
  selected?: boolean;
}

export const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  { selected = false, className, children, type, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-small transition-colors fast pointer-coarse:min-h-11 disabled:pointer-events-none disabled:opacity-50',
        selected
          ? 'border-indigo bg-indigo-soft font-medium text-ink'
          : 'border-line-strong bg-paper text-ink-2 hover:bg-mist hover:text-ink',
        className,
      )}
      {...rest}
    >
      {selected ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
      {children}
    </button>
  );
});
