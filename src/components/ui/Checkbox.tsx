import { Checkbox as RadixCheckbox } from 'radix-ui';
import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Checkbox({
  className,
  ...rest
}: Omit<ComponentPropsWithoutRef<typeof RadixCheckbox.Root>, 'children'>) {
  return (
    <RadixCheckbox.Root
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-xs border-[1.5px] border-line-strong bg-paper text-ink transition-colors fast hover:border-ink-2 data-[state=checked]:border-indigo data-[state=checked]:bg-indigo data-[state=checked]:text-on-indigo data-[state=indeterminate]:border-indigo data-[state=indeterminate]:bg-indigo data-[state=indeterminate]:text-on-indigo disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      <RadixCheckbox.Indicator className="group/mark grid place-items-center">
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3.5 8.5l3 3 6-6.5" className="group-data-[state=indeterminate]/mark:hidden" />
          <path d="M4 8h8" className="group-data-[state=checked]/mark:hidden" />
        </svg>
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );
}

interface CheckboxFieldProps extends Omit<
  ComponentPropsWithoutRef<typeof RadixCheckbox.Root>,
  'children'
> {
  label: ReactNode;
  hint?: string;
}

export function CheckboxField({ label, hint, className, id, ...rest }: CheckboxFieldProps) {
  const generated = useId();
  const controlId = id ?? generated;
  const hintId = `${controlId}-hint`;
  return (
    <div className={cn('flex min-h-11 items-start gap-3 py-2.5', className)}>
      <Checkbox id={controlId} aria-describedby={hint ? hintId : undefined} {...rest} />
      <div className="min-w-0">
        <label htmlFor={controlId} className="cursor-pointer text-body text-ink">
          {label}
        </label>
        {hint ? (
          <p id={hintId} className="text-small text-ink-2">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}
