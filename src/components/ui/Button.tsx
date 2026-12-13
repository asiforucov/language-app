import { Slot } from 'radix-ui';
import { forwardRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'dangerQuiet';
export type ButtonSize = 'sm' | 'md' | 'lg';

export const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-indigo text-on-indigo hover:bg-indigo-hover active:bg-indigo-active',
  secondary: 'border border-line-strong bg-paper text-ink hover:bg-mist active:bg-line',
  tertiary:
    'text-indigo hover:bg-indigo-soft active:bg-indigo-soft hover:underline underline-offset-4',
  danger: 'bg-brick text-on-brick hover:bg-brick-hover active:bg-brick-active',
  dangerQuiet:
    'text-brick hover:bg-brick-soft active:bg-brick-soft hover:underline underline-offset-4',
};

export const buttonSizes: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 text-small pointer-coarse:min-h-11',
  md: 'min-h-11 px-5 text-body',
  lg: 'min-h-14 px-6 text-read',
};

export const buttonBase =
  'relative inline-flex select-none items-center justify-center gap-2 rounded-s text-center font-medium transition-colors fast disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 active:translate-y-px';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  asChild?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    asChild = false,
    icon,
    className,
    children,
    onClick,
    type,
    ...rest
  },
  ref,
) {
  const Comp = asChild ? Slot.Root : 'button';
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? 'button')}
      aria-busy={loading || undefined}
      className={cn(
        buttonBase,
        buttonVariants[variant],
        buttonSizes[size],
        fullWidth && 'w-full',
        className,
      )}
      onClick={handleClick}
      {...rest}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Spinner size={size === 'lg' ? 24 : 20} /> : icon}
          {children}
        </>
      )}
    </Comp>
  );
});
