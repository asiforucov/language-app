import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type PanelVariant = 'plain' | 'muted' | 'framed' | 'stage';
type PanelPadding = 'none' | 'sm' | 'md' | 'lg';

const variants: Record<PanelVariant, string> = {
  plain: 'rounded-m border border-line bg-paper',
  muted: 'rounded-m bg-mist',
  framed: 'frame rounded-m bg-paper',
  stage: 'frame rounded-l bg-paper shadow-lift',
};

const paddings: Record<PanelPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4 md:p-6',
  lg: 'p-6 md:p-8',
};

interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  variant?: PanelVariant;
  padding?: PanelPadding;
}

export function Panel({ variant = 'plain', padding = 'md', className, ...rest }: PanelProps) {
  return (
    <div className={cn('min-w-0', variants[variant], paddings[padding], className)} {...rest} />
  );
}
