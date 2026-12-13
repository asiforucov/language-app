import { useMemo } from 'react';
import { useShortcuts, type ShortcutDef } from '@/app/shortcuts';

const DIGITS = ['1', '2', '3', '4', '5', '6'] as const;

export function useOptionKeys(
  count: number,
  enabled: boolean,
  isAllowed: (index: number) => boolean,
  onPick: (index: number) => void,
): void {
  const defs = useMemo<ShortcutDef[]>(
    () =>
      DIGITS.slice(0, count).map((digit, index) => ({
        id: `lesson.option.${digit}`,
        combo: digit,
        label: 'shortcuts.chooseOption',
        group: 'shortcuts.groupLesson',
        enabled: enabled && isAllowed(index),
        run: () => {
          onPick(index);
        },
      })),
    [count, enabled, isAllowed, onPick],
  );
  useShortcuts(defs);
}
