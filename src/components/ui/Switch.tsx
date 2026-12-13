import { Switch as RadixSwitch } from 'radix-ui';
import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Switch({ className, ...rest }: ComponentPropsWithoutRef<typeof RadixSwitch.Root>) {
  return (
    <RadixSwitch.Root
      className={cn(
        'relative h-7 w-12 shrink-0 rounded-full border border-line-strong bg-mist transition-colors fast hover:border-ink-2 data-[state=checked]:border-indigo data-[state=checked]:bg-indigo disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      <RadixSwitch.Thumb className="block size-5 translate-x-[3px] rounded-full bg-ink-2 transition-transform fast data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-on-indigo" />
    </RadixSwitch.Root>
  );
}

interface SwitchFieldProps extends ComponentPropsWithoutRef<typeof RadixSwitch.Root> {
  label: ReactNode;
  hint?: string;
}

export function SwitchField({ label, hint, className, id, ...rest }: SwitchFieldProps) {
  const generated = useId();
  const controlId = id ?? generated;
  const hintId = `${controlId}-hint`;
  return (
    <div className={cn('flex min-h-11 items-center justify-between gap-4 py-2', className)}>
      <div className="min-w-0">
        <label htmlFor={controlId} className="block cursor-pointer text-body text-ink">
          {label}
        </label>
        {hint ? (
          <p id={hintId} className="text-small text-ink-2">
            {hint}
          </p>
        ) : null}
      </div>
      <Switch id={controlId} aria-describedby={hint ? hintId : undefined} {...rest} />
    </div>
  );
}
