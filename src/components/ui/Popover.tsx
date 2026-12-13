import { X } from 'lucide-react';
import { Popover as RadixPopover } from 'radix-ui';
import type { ComponentPropsWithoutRef } from 'react';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { IconButton } from './IconButton';

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverAnchor = RadixPopover.Anchor;

interface PopoverContentProps extends ComponentPropsWithoutRef<typeof RadixPopover.Content> {
  showClose?: boolean;
}

export function PopoverContent({
  className,
  children,
  showClose = false,
  sideOffset = 8,
  collisionPadding = 12,
  ...rest
}: PopoverContentProps) {
  const t = useT();
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'z-(--z-dialog) w-72 max-w-[calc(100vw-1.5rem)] rounded-m border border-line bg-paper p-4 text-ink shadow-lift data-[state=open]:animate-[pop-in_var(--dur-fast)_var(--ease)]',
          className,
        )}
        {...rest}
      >
        {children}
        {showClose ? (
          <RadixPopover.Close asChild>
            <IconButton
              label={t('action.close')}
              icon={X}
              size="sm"
              tooltip={false}
              className="absolute top-1 right-1"
            />
          </RadixPopover.Close>
        ) : null}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  );
}
