import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { Check, Lock, MapPin, Play } from 'lucide-react';
import { Link } from 'react-router';
import { ProgressRing } from '@/components/ProgressRing';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { UnitSummary } from '@/data/content-types';
import type { DictKey } from '@/i18n/dictionary';
import { lessonFraction, type UnitStatus } from '@/engine/unit-status';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';

const LABELS: Record<UnitStatus, DictKey> = {
  done: 'map.status.done',
  current: 'map.status.current',
  open: 'map.status.open',
  locked: 'map.status.locked',
  planned: 'map.status.planned',
};

const TONES: Record<UnitStatus, BadgeTone> = {
  done: 'leaf',
  current: 'solid',
  open: 'indigo',
  locked: 'neutral',
  planned: 'neutral',
};

const LESSONS_PER_UNIT = 9;

interface UnitStopProps {
  unit: UnitSummary;
  status: UnitStatus;
  lessonsDone: number;
  here: boolean;
}

export function StopMarker({ status }: { status: UnitStatus }) {
  const Icon =
    status === 'done'
      ? Check
      : status === 'locked' || status === 'planned'
        ? Lock
        : status === 'current'
          ? MapPin
          : Play;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-7 place-items-center rounded-full border-2 bg-paper',
        status === 'done' && 'border-leaf bg-leaf text-on-leaf',
        status === 'current' && 'border-indigo bg-indigo text-on-indigo',
        status === 'open' && 'border-indigo text-indigo',
        (status === 'locked' || status === 'planned') && 'border-line-strong text-ink-3',
      )}
    >
      <Icon size={14} strokeWidth={2.5} />
    </span>
  );
}

export function UnitStop({ unit, status, lessonsDone, here }: UnitStopProps) {
  const t = useT();
  const fraction = lessonFraction(Array.from({ length: lessonsDone }, String), LESSONS_PER_UNIT);
  return (
    <li className="relative">
      <span className="absolute top-4 -left-[calc(2.375rem+1px)]">
        <StopMarker status={status} />
      </span>
      <Link
        to={`/unit/${unit.id}`}
        className={cn(
          'flex items-center gap-3 rounded-m border p-3 transition-colors fast hover:bg-mist',
          here ? 'border-indigo bg-indigo-soft' : 'border-line bg-paper',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="tabular text-caption font-medium text-ink-2">
              {t('unit.number', { number: Number(unit.id.slice(-2)) })}
            </span>
            <Badge tone={TONES[status]}>{t(LABELS[status])}</Badge>
            {here ? (
              <span className="text-caption font-semibold text-indigo">{t('map.here')}</span>
            ) : null}
          </span>
          <span lang="az" className="text-body font-semibold text-ink">
            {unit.titleAz}
          </span>
          <span lang="az" className="text-small text-ink-2">
            {unit.canDoAz}
          </span>
        </div>
        {status !== 'done' && lessonsDone > 0 ? (
          <ProgressRing
            value={fraction}
            label={t('course.lessonsDone', { done: lessonsDone, total: LESSONS_PER_UNIT })}
          >
            {lessonsDone}
          </ProgressRing>
        ) : null}
      </Link>
    </li>
  );
}
