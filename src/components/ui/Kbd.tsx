import { useMemo } from 'react';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { formatCombo, isMacPlatform } from '@/lib/keyboard';

interface KbdProps {
  children: string;
  className?: string;
}

export function Kbd({ children, className }: KbdProps) {
  return (
    <kbd
      className={cn(
        'inline-flex min-h-6 min-w-6 items-center justify-center rounded-xs border border-line-strong bg-mist px-1.5 font-text text-caption font-medium text-ink-2',
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function currentPlatformIsMac(): boolean {
  return isMacPlatform(navigator.platform);
}

interface KeyHintProps {
  combo: string;
  className?: string;
}

export function KeyHint({ combo, className }: KeyHintProps) {
  const t = useT();
  const parts = useMemo(() => formatCombo(combo, currentPlatformIsMac()), [combo]);
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {parts.map((part, index) =>
        part === 'then' ? (
          <span key={index} className="text-caption text-ink-3">
            {t('shortcuts.then')}
          </span>
        ) : (
          <Kbd key={index}>{part}</Kbd>
        ),
      )}
    </span>
  );
}
