import '@/i18n/dict/focus';
import { ExternalLink, Music } from 'lucide-react';
import { Dialog as RadixDialog } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { clock } from '@/engine/pomodoro';
import { useT } from '@/i18n/use-t';

const STRETCH_SECONDS = 30;

function Stretch() {
  const t = useT();
  const [state, setState] = useState({ started: false, running: false, left: STRETCH_SECONDS });
  useEffect(() => {
    if (!state.running) return undefined;
    const timer = window.setInterval(() => {
      setState((current) =>
        current.left <= 1
          ? { started: true, running: false, left: 0 }
          : { ...current, left: current.left - 1 },
      );
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [state.running]);
  return (
    <section aria-labelledby="stretch-title" className="flex flex-col gap-2 rounded-m bg-mist p-4">
      <h3 id="stretch-title" className="text-body font-medium text-ink">
        {t('focus.stretch.title')}
      </h3>
      <p lang="az" className="text-small text-ink-2">
        {t('focus.stretch.body')}
      </p>
      {state.started ? (
        <p role="timer" aria-live="off" className="tabular text-title-s font-semibold text-ink">
          {state.left > 0
            ? t('focus.stretch.seconds', { seconds: state.left })
            : t('focus.stretch.done')}
        </p>
      ) : (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setState({ started: true, running: true, left: STRETCH_SECONDS });
            }}
          >
            {t('focus.stretch.start')}
          </Button>
        </div>
      )}
    </section>
  );
}

interface PomodoroBreakProps {
  leftMs: number;
  onDone: () => void;
}

export function PomodoroBreak({ leftMs, onDone }: PomodoroBreakProps) {
  const t = useT();
  const over = leftMs <= 0;
  return (
    <RadixDialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onDone();
      }}
    >
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-(--z-dialog) bg-scrim" />
        <RadixDialog.Content
          aria-describedby="break-body"
          className="fixed top-1/2 left-1/2 z-(--z-dialog) flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-l bg-paper p-6 shadow-float"
        >
          <RadixDialog.Title className="font-display text-title font-semibold text-ink">
            {t('focus.break.title')}
          </RadixDialog.Title>
          <RadixDialog.Description id="break-body" className="text-read text-ink-2">
            {t('focus.break.body')}
          </RadixDialog.Description>
          <p className="tabular text-title-s font-semibold text-ink" aria-live="off">
            {over ? t('focus.break.over') : t('focus.break.left', { time: clock(leftMs) })}
          </p>
          <Stretch />
          <section
            aria-labelledby="song-title"
            className="flex flex-col gap-2 rounded-m bg-mist p-4"
          >
            <h3 id="song-title" className="flex items-center gap-2 text-body font-medium text-ink">
              <Music size={18} aria-hidden="true" />
              {t('focus.song.title')}
            </h3>
            <a
              href="/media"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-small text-indigo underline underline-offset-4"
            >
              {t('focus.song.link')}
              <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only">{t('focus.newTab')}</span>
            </a>
          </section>
          <div className="flex flex-wrap justify-end gap-3">
            {over ? null : (
              <Button variant="secondary" onClick={onDone}>
                {t('focus.break.skip')}
              </Button>
            )}
            <Button onClick={onDone}>{t('action.continue')}</Button>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
