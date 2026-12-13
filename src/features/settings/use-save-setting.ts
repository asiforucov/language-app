import { useCallback } from 'react';
import { showToast } from '@/components/ui/Toast';
import { useSettingsStore, type SettingKey, type SettingsValues } from '@/data/settings';
import { useT } from '@/i18n/use-t';

export function useSaveSetting(): <K extends SettingKey>(key: K, value: SettingsValues[K]) => void {
  const t = useT();
  const set = useSettingsStore((state) => state.set);
  return useCallback(
    (key, value) => {
      set(key, value).catch(() => {
        showToast({ tone: 'warning', message: t('settings.saveFailed') });
      });
    },
    [set, t],
  );
}

export function withCurrent(options: readonly number[], current: number): number[] {
  return [...new Set([...options, current])].sort((a, b) => a - b);
}
