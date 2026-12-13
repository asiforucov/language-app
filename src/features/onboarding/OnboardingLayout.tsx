import '@/i18n/dict/onboarding';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useLayoutMode } from '@/app/layout-mode';
import { SkipLink } from '@/app/layouts/SkipLink';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedProgress, type SegmentStatus } from '@/components/ui/Progress';
import { useT } from '@/i18n/use-t';

interface OnboardingLayoutProps {
  step: number;
  total: number;
  title: string;
  onBack: (() => void) | null;
  footer: ReactNode;
  children: ReactNode;
}

export function OnboardingLayout({
  step,
  total,
  title,
  onBack,
  footer,
  children,
}: OnboardingLayoutProps) {
  const t = useT();
  useLayoutMode('focus');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [step]);

  const segments: SegmentStatus[] = Array.from({ length: total }, (_, index) =>
    index < step ? 'done' : index === step ? 'current' : 'todo',
  );
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SkipLink />
      <header className="sticky top-0 z-(--z-nav) bg-paper">
        <div className="mx-auto flex max-w-(--stage-max) items-center gap-3 px-3 py-3 md:px-6">
          {onBack ? (
            <IconButton label={t('onb.back')} icon={ArrowLeft} onClick={onBack} />
          ) : (
            <span aria-hidden="true" className="size-11 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <SegmentedProgress
              segments={segments}
              label={t('onb.step', { current: step + 1, total })}
            />
          </div>
          <span aria-hidden="true" className="tabular pr-1 text-small text-ink-2">
            {`${step + 1}/${total}`}
          </span>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col items-center px-4 pt-4 pb-8 outline-none md:pt-12"
      >
        <div className="flex w-full max-w-(--stage-max) flex-col gap-6">
          <h1 className="font-display text-page font-semibold text-ink">{title}</h1>
          {children}
        </div>
      </main>
      <footer className="sticky bottom-0 z-(--z-nav) border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-6 h-6 bg-linear-to-t from-paper to-transparent"
        />
        <div className="mx-auto flex max-w-(--stage-max) flex-wrap items-center justify-end gap-2 px-3 py-3 md:px-6">
          {footer}
        </div>
      </footer>
    </div>
  );
}
