import { lazy, Suspense, useMemo, useState } from 'react';
import { useShortcuts, type ShortcutDef } from '@/app/shortcuts';
import { usePaletteStore } from './palette-store';

const PaletteDialog = lazy(() =>
  import('./PaletteDialog').then((module) => ({ default: module.PaletteDialog })),
);

export function CommandPalette() {
  const open = usePaletteStore((state) => state.open);
  const setOpen = usePaletteStore((state) => state.setOpen);
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);

  const shortcutDefs = useMemo<ShortcutDef[]>(
    () => [
      {
        id: 'palette.open',
        combo: 'mod+k',
        label: 'shortcuts.openPalette',
        group: 'shortcuts.groupGlobal',
        allowInInput: true,
        run: () => {
          setOpen(true);
        },
      },
      {
        id: 'palette.openSlash',
        combo: '/',
        label: 'shortcuts.openPalette',
        group: 'shortcuts.groupGlobal',
        run: () => {
          setOpen(true);
        },
      },
    ],
    [setOpen],
  );
  useShortcuts(shortcutDefs);

  return seen ? (
    <Suspense fallback={null}>
      <PaletteDialog />
    </Suspense>
  ) : null;
}
