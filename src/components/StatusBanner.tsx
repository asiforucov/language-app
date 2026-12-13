import { Check, Info, RotateCcw, Target, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';

export type StatusTone = 'correct' | 'notYet' | 'almost' | 'info';

interface ToneSpec {
  icon: LucideIcon;
  title: DictKey;
  box: string;
  mark: string;
}

const TONES: Record<StatusTone, ToneSpec> = {
  correct: {
    icon: Check,
    title: 'status.correct',
    box: 'bg-leaf-soft',
    mark: 'bg-leaf text-on-leaf',
  },
  notYet: {
    icon: RotateCcw,
    title: 'status.notYet',
    box: 'bg-brick-soft',
    mark: 'bg-brick text-on-brick',
  },
  almost: {
    icon: Target,
    title: 'status.almost',
    box: 'bg-saffron-soft',
    mark: 'bg-saffron text-on-saffron',
  },
  info: {
    icon: Info,
    title: 'status.info',
    box: 'bg-indigo-soft',
    mark: 'bg-indigo text-on-indigo',
  },
};

interface StatusBannerProps {
  tone: StatusTone;
  title?: string;
  children?: ReactNode;
  className?: string;
}

export function StatusBanner({ tone, title, children, className }: StatusBannerProps) {
  const t = useT();
  const spec = TONES[tone];
  const Icon = spec.icon;
  return (
    <div role="status" className={cn('flex items-start gap-3 rounded-m p-4', spec.box, className)}>
      <span
        aria-hidden="true"
        className={cn('grid size-8 shrink-0 place-items-center rounded-full', spec.mark)}
      >
        <Icon size={18} strokeWidth={2.5} />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="text-body font-semibold text-ink">{title ?? t(spec.title)}</p>
        {children ? <div className="mt-1 text-body text-ink">{children}</div> : null}
      </div>
    </div>
  );
}
