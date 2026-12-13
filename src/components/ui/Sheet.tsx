import { X } from 'lucide-react';
import { Dialog as RadixDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useReturnFocus } from '@/lib/use-return-focus';
import { IconButton } from './IconButton';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hideTitle?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  hideTitle,
  children,
  footer,
  className,
}: SheetProps) {
  const t = useT();
  const returnFocus = useReturnFocus(open);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-(--z-sheet) bg-scrim data-[state=closed]:animate-[fade-out_var(--dur-fast)_var(--ease)] data-[state=open]:animate-[fade-in_var(--dur-base)_var(--ease)]" />
        <RadixDialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          onCloseAutoFocus={returnFocus}
          className={cn(
            'fixed inset-x-0 bottom-0 z-(--z-sheet) mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col rounded-t-l bg-paper shadow-float data-[state=closed]:animate-[sheet-out_var(--dur-fast)_var(--ease)] data-[state=open]:animate-[sheet-in_var(--dur-base)_var(--ease)]',
            className,
          )}
        >
          <div
            aria-hidden="true"
            className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-line-strong"
          />
          <div className="flex items-start justify-between gap-4 px-6 pt-4">
            <RadixDialog.Title
              className={cn('text-title-s font-semibold text-ink', hideTitle && 'sr-only')}
            >
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close asChild>
              <IconButton
                label={t('action.close')}
                icon={X}
                size="sm"
                tooltip={false}
                className="-mt-1 -mr-2"
              />
            </RadixDialog.Close>
          </div>
          {description ? (
            <RadixDialog.Description className="px-6 pt-1 text-body text-ink-2">
              {description}
            </RadixDialog.Description>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
          {footer ? (
            <div className="flex flex-wrap justify-end gap-3 border-t border-line px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {footer}
            </div>
          ) : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
