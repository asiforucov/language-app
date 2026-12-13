import { X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { useSettingsStore } from '@/data/settings';
import { clock } from '@/engine/pomodoro';
import { PomodoroBreak } from '@/features/focus/PomodoroBreak';
import { usePomodoro } from '@/features/focus/usePomodoro';
import { KeyHint } from '@/components/ui/Kbd';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useLayoutMode } from '../layout-mode';
import { useShortcuts, type ShortcutDef } from '../shortcuts';
import { SkipLink } from './SkipLink';

export interface FocusTool {
  id: string;
  label: DictKey;
  icon: LucideIcon;
  combo: string;
  onTrigger: () => void;
  disabled?: boolean;
}

interface FocusLayoutProps {
  onClose: () => void;
  progress: ReactNode;
  counter?: ReactNode;
  reward?: ReactNode;
  tools?: readonly FocusTool[];
  secondary?: ReactNode;
  primary: ReactNode;
  feedback?: ReactNode;
  children: ReactNode;
}

function ToolButton({ tool }: { tool: FocusTool }) {
  const t = useT();
  const Icon = tool.icon;
  return (
    <>
      <button
        type="button"
        disabled={tool.disabled}
        onClick={tool.onTrigger}
        className="hidden min-h-9 items-center gap-2 rounded-s px-2 text-small text-ink-2 transition-colors fast hover:bg-mist hover:text-ink disabled:pointer-events-none disabled:opacity-50 md:pointer-fine:inline-flex"
      >
        <KeyHint combo={tool.combo} />
        {t(tool.label)}
      </button>
      <IconButton
        label={t(tool.label)}
        icon={Icon}
        tooltip={false}
        disabled={tool.disabled}
        onClick={tool.onTrigger}
        className="md:pointer-fine:hidden"
      />
    </>
  );
}

export function FocusLayout({
  onClose,
  progress,
  counter,
  reward,
  tools = [],
  secondary,
  primary,
  feedback,
  children,
}: FocusLayoutProps) {
  const t = useT();
  useLayoutMode('focus');
  const pomodoroOn = useSettingsStore((state) => state.values.pomodoro);
  const pomodoro = usePomodoro(pomodoroOn);

  const shortcutDefs = useMemo<ShortcutDef[]>(
    () =>
      tools.map((tool) => ({
        id: `focus.${tool.id}`,
        combo: tool.combo,
        label: tool.label,
        group: 'shortcuts.groupLesson' as const,
        enabled: tool.disabled !== true,
        run: tool.onTrigger,
      })),
    [tools],
  );
  useShortcuts(shortcutDefs);

  const hasFeedback = feedback !== undefined && feedback !== null && feedback !== false;
  const footerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const node = footerRef.current;
    if (!node) return;
    const update = () => {
      root.style.setProperty('--focus-footer', `${node.offsetHeight + 8}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--focus-footer');
    };
  }, []);

  useEffect(() => {
    if (!hasFeedback) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      const footer = footerRef.current;
      const main = mainRef.current;
      if (!footer || !main) return;
      let lowest = 0;
      for (const node of main.querySelectorAll<HTMLElement>('*')) {
        if (node.children.length > 0 || node.closest('.sr-only')) continue;
        const rect = node.getBoundingClientRect();
        if (rect.height > 0) lowest = Math.max(lowest, rect.bottom);
      }
      const hidden = lowest - footer.getBoundingClientRect().top + 16;
      if (hidden <= 0) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollBy({ top: hidden, behavior: calm ? 'auto' : 'smooth' });
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [hasFeedback]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SkipLink />
      <header className="sticky top-0 z-(--z-nav) bg-paper">
        <div className="mx-auto flex max-w-(--stage-max) items-center gap-3 px-3 py-3 md:px-6">
          <IconButton label={t('action.close')} icon={X} onClick={onClose} />
          <div className="min-w-0 flex-1">{progress}</div>
          {pomodoro.enabled ? (
            <span title={t('focus.pomodoro.label')} className="tabular text-small text-ink-3">
              {clock(pomodoro.workLeftMs)}
            </span>
          ) : null}
          {counter ? <span className="tabular text-small text-ink-2">{counter}</span> : null}
          {reward}
        </div>
      </header>
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className={cn(
          'flex flex-1 flex-col items-center px-4 pt-4 outline-none md:pt-8',
          hasFeedback ? 'pb-56' : 'pb-8',
        )}
      >
        <div className="flex w-full max-w-(--stage-max) flex-1 flex-col">{children}</div>
      </main>
      <footer
        ref={footerRef}
        className="sticky bottom-0 z-(--z-nav) border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-6 h-6 bg-linear-to-t from-paper to-transparent"
        />
        {hasFeedback ? (
          <div className="max-h-[48dvh] animate-[sheet-in_var(--dur-base)_var(--ease)] overflow-y-auto">
            {feedback}
          </div>
        ) : (
          <div className="mx-auto flex max-w-(--stage-max) flex-wrap items-center gap-x-2 gap-y-2 px-3 py-3 md:px-6">
            <div className="flex items-center gap-1">
              {tools.map((tool) => (
                <ToolButton key={tool.id} tool={tool} />
              ))}
            </div>
            <div className="ml-auto flex min-w-0 flex-1 basis-48 flex-wrap items-center justify-end gap-2 md:flex-none md:flex-nowrap">
              {secondary}
              {primary}
            </div>
          </div>
        )}
      </footer>
      {pomodoro.onBreak ? (
        <PomodoroBreak leftMs={pomodoro.breakLeftMs} onDone={pomodoro.skipBreak} />
      ) : null}
    </div>
  );
}
