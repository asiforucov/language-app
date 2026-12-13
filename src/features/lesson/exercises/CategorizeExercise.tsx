import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { Exercise } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import type { ViewProps } from './types';

export type CategorizeData = Extract<Exercise, { type: 'categorize' }>;

export function CategorizeExercise({ exercise, result, onResponse }: ViewProps<CategorizeData>) {
  const t = useT();
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const checked = result !== null;
  const labels = new Map(exercise.buckets.map((bucket) => [bucket.id, bucket.label]));

  const place = (item: string, bucket: string) => {
    if (checked) return;
    const next = { ...placement, [item]: bucket };
    setPlacement(next);
    const complete = exercise.items.every((entry) => next[entry.text] !== undefined);
    onResponse(complete ? { kind: 'placement', placement: next } : null);
  };

  return (
    <ul className="m-0 flex w-full list-none flex-col gap-3 p-0 text-left">
      {exercise.items.map((item) => {
        const picked = placement[item.text];
        const right = picked === item.bucket;
        return (
          <li
            key={item.text}
            className={cn(
              'flex flex-col gap-2 rounded-m border p-3 sm:flex-row sm:items-center sm:justify-between',
              !checked
                ? 'border-line'
                : right
                  ? 'border-leaf bg-leaf-soft'
                  : 'border-brick bg-brick-soft',
            )}
          >
            <span lang="en" className="text-read font-medium text-ink">
              {item.text}
            </span>
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <SegmentedControl
                aria-label={item.text}
                value={picked ?? ''}
                onValueChange={(value) => {
                  place(item.text, value);
                }}
                options={exercise.buckets.map((bucket) => ({
                  value: bucket.id,
                  label: bucket.label,
                }))}
              />
              {checked && !right ? (
                <p className="text-small text-ink">
                  {t('ex.rightGroup', { group: labels.get(item.bucket) ?? '' })}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
