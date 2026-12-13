import '@/i18n/dict/onboarding';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/use-t';

export function Waiting() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-(--stage-max) flex-col gap-4 p-6" aria-busy="true">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function LoadFailed() {
  const t = useT();
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-(--stage-max) items-center justify-center p-6"
    >
      <EmptyState
        title={t('onb.placement.errorTitle')}
        description={t('onb.placement.errorBody')}
      />
    </main>
  );
}
