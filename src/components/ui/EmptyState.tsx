import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  fill?: boolean;
  display?: boolean;
  headingLevel?: 1 | 2 | 3;
  className?: string;
}

function StampMark({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="relative grid size-16 place-items-center text-ink-2">
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="absolute inset-0 size-full text-line-strong"
        fill="none"
        stroke="currentColor"
      >
        <circle cx="32" cy="32" r="30" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="25" strokeWidth="1" strokeDasharray="2 3" />
      </svg>
      <Icon size={26} strokeWidth={1.5} aria-hidden="true" />
    </span>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  fill = false,
  display = false,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = headingLevel === 1 ? 'h1' : headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4 px-6 py-12 text-center',
        fill && 'min-h-[min(34rem,calc(100dvh-14rem))]',
        className,
      )}
    >
      {icon ? <StampMark icon={icon} /> : null}
      <div className="flex max-w-prose flex-col gap-1.5">
        <Heading
          className={
            display
              ? 'font-display text-page font-semibold text-ink'
              : 'text-title-s font-semibold text-ink'
          }
        >
          {title}
        </Heading>
        {description ? (
          <p className={display ? 'text-read text-ink-2' : 'text-body text-ink-2'}>{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
