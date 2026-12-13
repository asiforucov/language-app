import { cn } from '@/lib/cn';

interface ErrorSparkProps {
  daily: readonly number[];
  label: string;
  earlier: string;
  recent: string;
}

export function ErrorSpark({ daily, label, earlier, recent }: ErrorSparkProps) {
  const max = Math.max(1, ...daily);
  const half = daily.length / 2;
  return (
    <div className="flex flex-col items-end gap-1">
      <div
        role="img"
        aria-label={`${label}: ${daily.join(', ')}`}
        className="flex h-10 items-end gap-1"
      >
        {daily.map((value, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={cn(
              'block w-2 rounded-xs',
              value === 0 ? 'bg-line' : index >= half ? 'bg-brick' : 'bg-line-strong',
            )}
            style={{ height: value === 0 ? '10%' : `${Math.round((value / max) * 100)}%` }}
          />
        ))}
      </div>
      <p aria-hidden="true" className="flex gap-3 text-caption text-ink-2">
        <span className="flex items-center gap-1">
          <span className="inline-block size-2 rounded-xs bg-line-strong" />
          {earlier}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block size-2 rounded-xs bg-brick" />
          {recent}
        </span>
      </p>
    </div>
  );
}
