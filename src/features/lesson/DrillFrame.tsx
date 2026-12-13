import '@/i18n/dict/lesson';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { FocusLayout } from '@/app/layouts/FocusLayout';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedProgress } from '@/components/ui/Progress';
import { Skeleton } from '@/components/ui/Skeleton';

interface DrillFrameProps {
  exitTo: string;
  exitLabel: string;
  label: string;
  children: ReactNode;
}

export function DrillFrame({ exitTo, exitLabel, label, children }: DrillFrameProps) {
  const navigate = useNavigate();
  return (
    <FocusLayout
      onClose={() => {
        void navigate(exitTo);
      }}
      progress={<SegmentedProgress segments={['todo']} label={label} />}
      primary={
        <Button asChild>
          <Link to={exitTo}>{exitLabel}</Link>
        </Button>
      }
    >
      <h1 className="sr-only">{label}</h1>
      {children}
    </FocusLayout>
  );
}

export function DrillMissing({
  title,
  body,
  ...frame
}: Omit<DrillFrameProps, 'children'> & { title: string; body?: string }) {
  return (
    <DrillFrame {...frame}>
      <EmptyState fill display title={title} {...(body ? { description: body } : {})} />
    </DrillFrame>
  );
}

export function DrillWaiting() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-(--stage-max) flex-col gap-4 p-6" aria-busy="true">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
