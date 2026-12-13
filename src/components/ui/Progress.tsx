import { Progress as RadixProgress } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type ProgressTone = 'indigo' | 'leaf' | 'saffron' | 'nar';

const fills: Record<ProgressTone, string> = {
  indigo: 'bg-indigo',
  leaf: 'bg-leaf',
  saffron: 'bg-saffron',
  nar: 'bg-nar',
};

const strokes: Record<ProgressTone, string> = {
  indigo: 'stroke-indigo',
  leaf: 'stroke-leaf',
  saffron: 'stroke-saffron',
  nar: 'stroke-nar',
};

interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  tone?: ProgressTone;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  tone = 'indigo',
  className,
}: ProgressBarProps) {
  const clamped = Math.min(max, Math.max(0, value));
  const ratio = clamped / max;
  return (
    <RadixProgress.Root
      value={clamped}
      max={max}
      aria-label={label}
      className={cn(
        'relative h-2 w-full overflow-hidden rounded-full bg-mist shadow-[inset_0_0_0_1px_var(--line-strong)]',
        className,
      )}
    >
      <RadixProgress.Indicator
        className={cn('h-full rounded-full transition-[width] slow', fills[tone])}
        style={{ width: `${ratio * 100}%` }}
      />
    </RadixProgress.Root>
  );
}

export type SegmentStatus = 'done' | 'current' | 'wrong' | 'todo';

interface SegmentedProgressProps {
  segments: readonly SegmentStatus[];
  label: string;
  className?: string;
}

const segmentClasses: Record<SegmentStatus, string> = {
  done: 'bg-indigo',
  current: 'bg-indigo-soft shadow-[inset_0_0_0_2px_var(--indigo)]',
  wrong:
    'bg-[repeating-linear-gradient(135deg,var(--brick)_0_3px,var(--paper)_3px_6px)] shadow-[inset_0_0_0_1px_var(--brick)]',
  todo: 'bg-mist shadow-[inset_0_0_0_1px_var(--line-strong)]',
};

export function SegmentedProgress({ segments, label, className }: SegmentedProgressProps) {
  const done = segments.filter((status) => status === 'done' || status === 'wrong').length;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={segments.length}
      aria-valuenow={done}
      aria-valuetext={`${done} / ${segments.length}`}
      className={cn('flex w-full gap-1', className)}
    >
      {segments.map((status, index) => (
        <span
          key={index}
          className={cn(
            'h-2 min-w-0 flex-1 rounded-full transition-colors fast',
            segmentClasses[status],
          )}
        />
      ))}
    </div>
  );
}

interface ProgressRingProps {
  value: number;
  max?: number;
  label: string;
  size?: number;
  strokeWidth?: number;
  tone?: ProgressTone;
  children?: ReactNode;
  className?: string;
}

export function ProgressRing({
  value,
  max = 100,
  label,
  size = 64,
  strokeWidth = 6,
  tone = 'indigo',
  children,
  className,
}: ProgressRingProps) {
  const ratio = Math.min(1, Math.max(0, value / max));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('relative inline-grid place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-mist"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          className={cn('transition-[stroke-dashoffset] slow', strokes[tone])}
        />
      </svg>
      {children ? (
        <span className="absolute inset-0 grid place-items-center text-small font-medium text-ink">
          {children}
        </span>
      ) : null}
    </div>
  );
}
