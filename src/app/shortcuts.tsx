import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import type { DictKey } from '@/i18n/dictionary';
import {
  createChordMatcher,
  isEditableTarget,
  isInteractiveTarget,
  matchesCombo,
  parseCombo,
  type ChordMatcher,
} from '@/lib/keyboard';

const ShortcutHelp = lazy(() =>
  import('./ShortcutHelp').then((module) => ({ default: module.ShortcutHelp })),
);

export interface ShortcutDef {
  id: string;
  combo: string;
  label: DictKey;
  group: DictKey;
  run: () => void;
  enabled?: boolean;
  allowInInput?: boolean;
}

interface ShortcutState {
  items: ShortcutDef[];
  helpOpen: boolean;
  register: (defs: readonly ShortcutDef[]) => () => void;
  setHelpOpen: (open: boolean) => void;
}

export const useShortcutStore = create<ShortcutState>()((set) => ({
  items: [],
  helpOpen: false,
  register: (defs) => {
    const ids = new Set(defs.map((def) => def.id));
    set((state) => ({ items: [...state.items.filter((item) => !ids.has(item.id)), ...defs] }));
    return () => {
      set((state) => ({ items: state.items.filter((item) => !defs.includes(item)) }));
    };
  },
  setHelpOpen: (open) => {
    set({ helpOpen: open });
  },
}));

export function useShortcuts(defs: readonly ShortcutDef[]): void {
  const register = useShortcutStore((state) => state.register);
  useEffect(() => register(defs), [register, defs]);
}

export function isChordSpec(combo: string): boolean {
  return combo.trim().includes(' ');
}

function dialogIsOpen(): boolean {
  return (
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
    ) !== null
  );
}

export function ShortcutHost() {
  const items = useShortcutStore((state) => state.items);
  const helpOpen = useShortcutStore((state) => state.helpOpen);
  const setHelpOpen = useShortcutStore((state) => state.setHelpOpen);
  const [seen, setSeen] = useState(helpOpen);
  if (helpOpen && !seen) setSeen(true);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const chordSpecs = useMemo(
    () => [...new Set(items.filter((item) => isChordSpec(item.combo)).map((item) => item.combo))],
    [items],
  );
  const matcherRef = useRef<ChordMatcher | null>(null);

  useEffect(() => {
    matcherRef.current = createChordMatcher(chordSpecs);
  }, [chordSpecs]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const editable = isEditableTarget(event.target);
      const active = itemsRef.current.filter((item) => item.enabled !== false);
      const blockedByDialog = dialogIsOpen();

      for (const item of [...active].reverse()) {
        if (isChordSpec(item.combo)) continue;
        const combo = parseCombo(item.combo);
        if (!matchesCombo(event, combo)) continue;
        if (editable && !item.allowInInput && !combo.mod) continue;
        if ((combo.key === ' ' || combo.key === 'enter') && isInteractiveTarget(event.target))
          continue;
        if (blockedByDialog && !combo.mod && !item.allowInInput) continue;
        event.preventDefault();
        item.run();
        return;
      }

      if (editable || blockedByDialog || event.ctrlKey || event.metaKey || event.altKey) return;
      const spec = matcherRef.current?.feed(event, event.timeStamp);
      if (!spec) return;
      const match = active.find((item) => item.combo === spec);
      if (match) {
        event.preventDefault();
        match.run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const helpDefs = useMemo<ShortcutDef[]>(
    () => [
      {
        id: 'help.open',
        combo: '?',
        label: 'shortcuts.showHelp',
        group: 'shortcuts.groupGlobal',
        run: () => {
          setHelpOpen(true);
        },
      },
    ],
    [setHelpOpen],
  );
  useShortcuts(helpDefs);

  return seen ? (
    <Suspense fallback={null}>
      <ShortcutHelp items={items} open={helpOpen} onOpenChange={setHelpOpen} />
    </Suspense>
  ) : null;
}
