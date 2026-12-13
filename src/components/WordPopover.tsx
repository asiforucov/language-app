import type { ReactNode } from 'react';
import { useT } from '@/i18n/use-t';
import { AudioControls } from './AudioControls';
import { IpaText } from './IpaText';
import { RespellText } from './RespellText';
import { Button } from './ui/Button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/Popover';
import { showToast } from './ui/Toast';

interface WordPopoverProps {
  word: string;
  meaning: string;
  ipa?: string;
  respell?: string;
  onAdd?: () => void;
  children: ReactNode;
}

export function WordPopover({ word, meaning, ipa, respell, onAdd, children }: WordPopoverProps) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline rounded-xs text-left underline decoration-ink-3 decoration-dotted underline-offset-4 hover:bg-indigo-soft"
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent showClose className="w-80 pr-10">
        <div className="flex flex-col gap-3">
          <div>
            <p lang="en" className="text-title-s font-semibold text-ink">
              {word}
            </p>
            <p className="flex flex-wrap items-baseline gap-x-3 text-body">
              {ipa ? <IpaText value={ipa} /> : null}
              {respell ? <RespellText value={respell} /> : null}
            </p>
          </div>
          <p lang="az" className="text-read text-ink">
            {meaning}
          </p>
          <AudioControls text={word} />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onAdd?.();
              showToast({ message: t('toast.addedToCards'), tone: 'success' });
            }}
          >
            {t('action.addToCards')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
