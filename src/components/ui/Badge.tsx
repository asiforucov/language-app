import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'indigo' | 'leaf' | 'brick' | 'nar' | 'saffron' | 'solid';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-mist text-ink-2',
  indigo: 'bg-indigo-soft text-indigo',
  leaf: 'bg-leaf-soft text-leaf',
  brick: 'bg-brick-soft text-brick',
  nar: 'bg-nar-soft text-nar',
  saffron: 'bg-saffron-soft text-ink',
  solid: 'bg-indigo text-on-indigo',
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  numeric?: boolean;
}

export function Badge({
  tone = 'neutral',
  numeric = false,
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cn(
        'tabular inline-flex min-h-5 items-center justify-center gap-1 rounded-full px-2 text-caption font-medium',
        numeric && 'font-display font-semibold',
        tones[tone],
        tone === 'saffron' && 'border border-saffron',
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
