import type { LucideIcon } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Tooltip } from './Tooltip';

type IconButtonVariant = 'ghost' | 'secondary' | 'primary';
type IconButtonSize = 'sm' | 'md' | 'lg';

const variants: Record<IconButtonVariant, string> = {
  ghost: 'text-ink-2 hover:bg-mist hover:text-ink active:bg-line',
  secondary: 'border border-line-strong bg-paper text-ink hover:bg-mist active:bg-line',
  primary: 'bg-indigo text-on-indigo hover:bg-indigo-hover active:bg-indigo-active',
};

const sizes: Record<IconButtonSize, string> = {
  sm: 'size-9 pointer-coarse:size-11',
  md: 'size-11',
  lg: 'size-14',
};

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label' | 'children'
> {
  label: string;
  icon: LucideIcon;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  pressed?: boolean;
  tooltip?: boolean;
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    icon: Icon,
    variant = 'ghost',
    size = 'md',
    pressed,
    tooltip = true,
    tooltipSide,
    className,
    type,
    ...rest
  },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-s transition-colors fast disabled:pointer-events-none disabled:opacity-50 active:translate-y-px',
        variants[variant],
        sizes[size],
        pressed && 'bg-indigo-soft text-ink',
        className,
      )}
      {...rest}
    >
      <Icon size={size === 'lg' ? 24 : 20} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
  if (!tooltip) return button;
  return (
    <Tooltip content={label} {...(tooltipSide ? { side: tooltipSide } : {})}>
      {button}
    </Tooltip>
  );
});
