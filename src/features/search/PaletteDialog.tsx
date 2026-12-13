import { Dialog as RadixDialog } from 'radix-ui';
import {
  BookA,
  BookOpen,
  BookOpenText,
  MessageSquareQuote,
  Map as MapIcon,
  Moon,
  Search,
  Sun,
  Monitor,
  Keyboard,
  Sparkles,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { PALETTE_PAGES } from '@/app/nav';
import type { SearchIndex } from '@/data/search';
import { useAsync } from '@/data/use-async';
import { useShortcutStore } from '@/app/shortcuts';
import { useUiStore } from '@/app/ui-store';
import { KeyHint } from '@/components/ui/Kbd';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useReturnFocus } from '@/lib/use-return-focus';
import { foldAz, matchesQuery } from '@/lib/text';
import { usePaletteStore } from './palette-store';

type GroupKey =
  'palette.groupPages' | 'palette.groupContent' | 'palette.groupAppearance' | 'palette.groupHelp';

interface Command {
  id: string;
  label: string;
  keywords: string;
  group: GroupKey;
  icon: LucideIcon;
  run: () => void;
}

const GROUP_ORDER: readonly GroupKey[] = [
  'palette.groupPages',
  'palette.groupContent',
  'palette.groupAppearance',
  'palette.groupHelp',
];

export function filterCommands(commands: readonly Command[], query: string): Command[] {
  return commands.filter((command) => matchesQuery(query, command.label, command.keywords));
}

function useCommands(close: () => void): Command[] {
  const t = useT();
  const navigate = useNavigate();
  const update = useUiStore((state) => state.update);
  const calm = useUiStore((state) => state.calm);
  const setHelpOpen = useShortcutStore((state) => state.setHelpOpen);

  return useMemo(() => {
    const pages: Command[] = PALETTE_PAGES.map((item) => ({
      id: `page.${item.id}`,
      label: t(item.label),
      keywords: item.id,
      group: 'palette.groupPages',
      icon: item.icon,
      run: () => {
        close();
        void navigate(item.to);
      },
    }));
    const themes: Command[] = (
      [
        ['light', 'theme.light', Sun],
        ['dark', 'theme.dark', Moon],
        ['system', 'theme.system', Monitor],
      ] as const
    ).map(([value, key, icon]) => ({
      id: `theme.${value}`,
      label: `${t('appearance.title')}: ${t(key)}`,
      keywords: `${value} theme`,
      group: 'palette.groupAppearance',
      icon,
      run: () => {
        update({ theme: value });
        close();
      },
    }));
    const sizes: Command[] = (
      [
        ['s', 'size.s'],
        ['m', 'size.m'],
        ['l', 'size.l'],
        ['xl', 'size.xl'],
      ] as const
    ).map(([value, key]) => ({
      id: `size.${value}`,
      label: `${t('size.title')}: ${t(key)}`,
      keywords: `${value} text size font`,
      group: 'palette.groupAppearance',
      icon: Type,
      run: () => {
        update({ size: value });
        close();
      },
    }));
    const calmCommand: Command = {
      id: 'calm.toggle',
      label: calm ? t('calm.turnOff') : t('calm.turnOn'),
      keywords: 'calm motion animation',
      group: 'palette.groupAppearance',
      icon: Sparkles,
      run: () => {
        update({ calm: !calm });
        close();
      },
    };
    const help: Command = {
      id: 'help.shortcuts',
      label: t('shortcuts.title'),
      keywords: 'keyboard shortcuts help',
      group: 'palette.groupHelp',
      icon: Keyboard,
      run: () => {
        close();
        setHelpOpen(true);
      },
    };
    return [...pages, ...themes, ...sizes, calmCommand, help];
  }, [t, navigate, update, calm, close, setHelpOpen]);
}

const KIND_ICONS: Record<string, LucideIcon> = {
  word: BookA,
  chunk: MessageSquareQuote,
  grammar: BookOpenText,
  unit: MapIcon,
  story: BookOpen,
};

let indexPromise: Promise<SearchIndex> | null = null;

function loadIndex(): Promise<SearchIndex> {
  indexPromise ??= Promise.all([import('@/data/search'), import('@/data/content-loader')]).then(
    async ([search, loader]) =>
      search.buildSearchIndex(await search.loadSearchDocs(loader.content)),
  );
  indexPromise.catch(() => {
    indexPromise = null;
  });
  return indexPromise;
}

function useContentCommands(query: string, close: () => void): Command[] {
  const navigate = useNavigate();
  const index = useAsync(loadIndex, []);
  return useMemo(() => {
    if (index.status !== 'ready' || foldAz(query).trim().length < 2) return [];
    return index.data.search(query, 8).map((hit) => ({
      id: `content.${hit.id}`,
      label: hit.subtitle ? `${hit.title}: ${hit.subtitle}` : hit.title,
      keywords: '',
      group: 'palette.groupContent' as const,
      icon: KIND_ICONS[hit.kind] ?? BookA,
      run: () => {
        close();
        void navigate(hit.to);
      },
    }));
  }, [index, query, navigate, close]);
}

function PaletteBody({ close }: { close: () => void }) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const commands = useCommands(close);
  const found = useContentCommands(query, close);
  const results = useMemo(
    () => [...filterCommands(commands, query), ...found],
    [commands, query, found],
  );
  const grouped = useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        items: results.filter((command) => command.group === group),
      })).filter((entry) => entry.items.length > 0),
    [results],
  );
  const flat = useMemo(() => grouped.flatMap((entry) => entry.items), [grouped]);
  const activeCommand = flat[activeIndex];

  useEffect(() => {
    const element = listRef.current?.querySelector('[aria-selected="true"]');
    element?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const optionId = (command: Command) => `${listId}-${command.id}`;

  return (
    <>
      <RadixDialog.Title className="sr-only">{t('palette.title')}</RadixDialog.Title>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ink-2" />
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={activeCommand ? optionId(activeCommand) : undefined}
          aria-autocomplete="list"
          aria-label={t('palette.placeholder')}
          value={query}
          placeholder={t('palette.placeholder')}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActiveIndex((index) => (flat.length === 0 ? 0 : (index + 1) % flat.length));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActiveIndex((index) =>
                flat.length === 0 ? 0 : (index - 1 + flat.length) % flat.length,
              );
            } else if (event.key === 'Enter') {
              event.preventDefault();
              activeCommand?.run();
            }
          }}
          className="min-h-14 min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-3"
        />
        <KeyHint combo="esc" className="hidden md:inline-flex" />
      </div>
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={t('palette.title')}
        className="min-h-0 flex-1 overflow-y-auto p-2"
      >
        {flat.length === 0 ? (
          <p className="px-3 py-8 text-center text-body text-ink-2">{t('palette.empty')}</p>
        ) : (
          grouped.map(({ group, items }) => (
            <div
              key={group}
              role="group"
              aria-labelledby={`${listId}-${group}`}
              className="mb-2 last:mb-0"
            >
              <p
                id={`${listId}-${group}`}
                className="px-3 py-1.5 text-small font-semibold text-ink-2"
              >
                {t(group)}
              </p>
              {items.map((command) => {
                const Icon = command.icon;
                const selected = command.id === activeCommand?.id;
                return (
                  <button
                    key={command.id}
                    type="button"
                    id={optionId(command)}
                    role="option"
                    tabIndex={-1}
                    aria-selected={selected}
                    onMouseMove={() => {
                      setActiveIndex(flat.indexOf(command));
                    }}
                    onClick={command.run}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-3 rounded-s px-3 text-left text-body text-ink',
                      selected && 'bg-indigo-soft',
                    )}
                  >
                    <Icon
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="shrink-0 text-ink-2"
                    />
                    <span className="min-w-0 flex-1 truncate">{command.label}</span>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {t('palette.results', { count: flat.length })}
      </p>
    </>
  );
}

export function PaletteDialog() {
  const open = usePaletteStore((state) => state.open);
  const setOpen = usePaletteStore((state) => state.setOpen);
  const close = useCallback(() => {
    setOpen(false);
  }, [setOpen]);
  const returnFocus = useReturnFocus(open);

  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-(--z-dialog) bg-scrim data-[state=closed]:animate-[fade-out_var(--dur-fast)_var(--ease)] data-[state=open]:animate-[fade-in_var(--dur-base)_var(--ease)]" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          className="fixed top-[10dvh] left-1/2 z-(--z-dialog) flex max-h-[min(34rem,80dvh)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-l bg-paper shadow-float data-[state=closed]:animate-[dialog-out_var(--dur-fast)_var(--ease)] data-[state=open]:animate-[dialog-in_var(--dur-base)_var(--ease)]"
        >
          <PaletteBody close={close} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
