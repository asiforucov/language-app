import { X } from 'lucide-react';
import { AlertDialog, Dialog as RadixDialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useReturnFocus } from '@/lib/use-return-focus';
import { Button } from './Button';
import { Input } from './Field';
import { IconButton } from './IconButton';

const overlayClasses =
  'fixed inset-0 z-(--z-dialog) bg-scrim data-[state=closed]:animate-[fade-out_var(--dur-fast)_var(--ease)] data-[state=open]:animate-[fade-in_var(--dur-base)_var(--ease)]';

const contentClasses =
  'fixed top-1/2 left-1/2 z-(--z-dialog) flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-l bg-paper p-6 shadow-float data-[state=closed]:animate-[dialog-out_var(--dur-fast)_var(--ease)] data-[state=open]:animate-[dialog-in_var(--dur-base)_var(--ease)]';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: DialogProps) {
  const t = useT();
  const returnFocus = useReturnFocus(open);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={overlayClasses} />
        <RadixDialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          onCloseAutoFocus={returnFocus}
          className={cn(contentClasses, className)}
        >
          <div className="flex items-start justify-between gap-4">
            <RadixDialog.Title className="text-title-s font-semibold text-ink">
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
            <RadixDialog.Description className="mt-1 text-body text-ink-2">
              {description}
            </RadixDialog.Description>
          ) : null}
          {children ? <div className="mt-4 min-h-0 flex-1 overflow-y-auto">{children}</div> : null}
          {footer ? <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div> : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  tone?: 'primary' | 'danger';
  typeToConfirm?: string;
  typeToConfirmLabel?: string;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  tone = 'primary',
  typeToConfirm,
  typeToConfirmLabel,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');
  const returnFocus = useReturnFocus(open);
  const locked = typeToConfirm !== undefined && typed.trim() !== typeToConfirm;
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setTyped('');
        onOpenChange(next);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClasses} />
        <AlertDialog.Content className={contentClasses} onCloseAutoFocus={returnFocus}>
          <AlertDialog.Title className="text-title-s font-semibold text-ink">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-body text-ink-2">
            {description}
          </AlertDialog.Description>
          {typeToConfirm !== undefined ? (
            <div className="mt-4">
              <label
                htmlFor="confirm-typed"
                className="mb-1.5 block text-small font-medium text-ink"
              >
                {typeToConfirmLabel ?? typeToConfirm}
              </label>
              <Input
                id="confirm-typed"
                value={typed}
                onChange={(event) => {
                  setTyped(event.target.value);
                }}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">{cancelLabel}</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant={tone === 'danger' ? 'danger' : 'primary'}
                disabled={locked}
                onClick={() => {
                  onConfirm();
                }}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
