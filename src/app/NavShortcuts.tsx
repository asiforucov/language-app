import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { NAV } from './nav';
import { useShortcuts, type ShortcutDef } from './shortcuts';
import { useUiStore } from './ui-store';

export function NavShortcuts() {
  const navigate = useNavigate();
  const update = useUiStore((state) => state.update);
  const theme = useUiStore((state) => state.theme);

  const defs = useMemo<ShortcutDef[]>(
    () => [
      ...(
        [
          [NAV.today, 'shortcuts.goToday'],
          [NAV.map, 'shortcuts.goMap'],
          [NAV.review, 'shortcuts.goReview'],
          [NAV.words, 'shortcuts.goWords'],
          [NAV.settings, 'shortcuts.goSettings'],
        ] as const
      ).map(([item, label]) => ({
        id: `go.${item.id}`,
        combo: item.chord,
        label,
        group: 'shortcuts.groupGo' as const,
        run: () => {
          void navigate(item.to);
        },
      })),
      {
        id: 'theme.toggle',
        combo: 'g d',
        label: 'shortcuts.toggleTheme',
        group: 'shortcuts.groupGlobal',
        run: () => {
          update({ theme: theme === 'dark' ? 'light' : 'dark' });
        },
      },
    ],
    [navigate, update, theme],
  );
  useShortcuts(defs);
  return null;
}
