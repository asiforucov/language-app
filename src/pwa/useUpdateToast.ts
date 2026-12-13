import { useEffect } from 'react';
import { showToast, useToastStore } from '@/components/ui/Toast';
import { useT } from '@/i18n/use-t';
import { usePwaStore } from './pwa-store';

const UPDATE_TOAST_MS = 60_000;

export function useUpdateToast(): void {
  const t = useT();
  const needRefresh = usePwaStore((state) => state.needRefresh);
  const update = usePwaStore((state) => state.update);
  const message = t('pwa.update');
  const action = t('pwa.update.action');
  useEffect(() => {
    if (!needRefresh || !update) return undefined;
    const id = showToast({
      tone: 'info',
      message,
      duration: UPDATE_TOAST_MS,
      action: {
        label: action,
        onClick: () => {
          update().catch(() => undefined);
        },
      },
    });
    return () => {
      useToastStore.getState().dismiss(id);
    };
  }, [needRefresh, update, message, action]);
}
