import { useT } from '@/i18n/use-t';

export function SkipLink() {
  const t = useT();
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-(--z-tooltip) focus:rounded-s focus:bg-ink focus:px-4 focus:py-3 focus:text-body focus:font-medium focus:text-paper"
    >
      {t('shell.skipToMain')}
    </a>
  );
}
