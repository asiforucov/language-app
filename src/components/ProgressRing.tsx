import { cn } from '@/lib/cn';

interface ProgressRingProps {
  value: number;
  label: string;
  size?: number;
  tone?: 'indigo' | 'leaf';
  children?: React.ReactNode;
  className?: string;
}

export function ProgressRing({
  value,
  label,
  size = 44,
  tone = 'indigo',
  children,
  className,
}: ProgressRingProps) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden="true" className="-rotate-90">
        <circle cx="22" cy="22" r={radius} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke={tone === 'leaf' ? 'var(--leaf)' : 'var(--indigo)'}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </svg>
      <span className="tabular absolute text-caption font-semibold text-ink">{children}</span>
    </span>
  );
}
