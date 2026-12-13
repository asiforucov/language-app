import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { Toast as RadixToast } from 'radix-ui';
import { create } from 'zustand';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { IconButton } from './IconButton';

export type ToastTone = 'info' | 'success' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  title?: string;
  tone: ToastTone;
  duration: number;
  action?: { label: string; onClick: () => void };
}

export type ToastInput = Pick<ToastItem, 'message'> &
  Partial<Pick<ToastItem, 'title' | 'tone' | 'duration' | 'action'>>;

interface ToastState {
  items: ToastItem[];
  push: (input: ToastInput) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

let counter = 0;
const MAX_TOASTS = 3;

export const useToastStore = create<ToastState>()((set) => ({
  items: [],
  push: (input) => {
    counter += 1;
    const id = `toast-${counter}`;
    const item: ToastItem = { tone: 'info', duration: 4000, ...input, id };
    set((state) => ({ items: [...state.items, item].slice(-MAX_TOASTS) }));
    return id;
  },
  dismiss: (id) => {
    set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
  },
  clear: () => {
    set({ items: [] });
  },
}));

export function showToast(input: ToastInput): string {
  return useToastStore.getState().push(input);
}

const icons = { info: Info, success: CircleCheck, warning: TriangleAlert } as const;
const iconTones: Record<ToastTone, string> = {
  info: 'text-indigo',
  success: 'text-leaf',
  warning: 'text-brick',
};

export function Toaster() {
  const t = useT();
  const items = useToastStore((state) => state.items);
  const dismiss = useToastStore((state) => state.dismiss);
  return (
    <RadixToast.Provider swipeDirection="down" label={t('toast.viewport')}>
      {items.map((item) => {
        const Icon = icons[item.tone];
        return (
          <RadixToast.Root
            key={item.id}
            duration={item.duration}
            onOpenChange={(open) => {
              if (!open) dismiss(item.id);
            }}
            className="flex items-start gap-3 rounded-m border border-line-strong bg-paper p-3 pl-4 shadow-float data-[state=open]:animate-[toast-in_var(--dur-base)_var(--ease)] data-[state=closed]:animate-[fade-out_var(--dur-fast)_var(--ease)]"
          >
            <Icon
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className={cn('mt-0.5 shrink-0', iconTones[item.tone])}
            />
            <div className="min-w-0 flex-1 py-0.5">
              {item.title ? (
                <RadixToast.Title className="text-body font-medium text-ink">
                  {item.title}
                </RadixToast.Title>
              ) : null}
              <RadixToast.Description className="text-body text-ink">
                {item.message}
              </RadixToast.Description>
            </div>
            {item.action ? (
              <RadixToast.Action asChild altText={item.action.label}>
                <button
                  type="button"
                  onClick={item.action.onClick}
                  className="min-h-9 shrink-0 rounded-xs px-3 text-small font-medium text-indigo hover:bg-indigo-soft pointer-coarse:min-h-11"
                >
                  {item.action.label}
                </button>
              </RadixToast.Action>
            ) : null}
            <RadixToast.Close asChild>
              <IconButton label={t('toast.dismiss')} icon={X} size="sm" tooltip={false} />
            </RadixToast.Close>
          </RadixToast.Root>
        );
      })}
      <RadixToast.Viewport className="toast-viewport" />
    </RadixToast.Provider>
  );
}
