import '@/i18n/dict/words';
import { BookmarkPlus, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { useDatabase } from '@/data/db-context';
import type { CefrLevel } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { mineSentence } from '../words/words-data';
import { minedPairs, type SentencePair } from './mine-sentences';

type Result = 'added' | 'exists';

interface MineSentenceProps {
  en: string;
  az: string;
  level: CefrLevel;
}

export function MineSentence({ en, az, level }: MineSentenceProps) {
  const t = useT();
  const { db } = useDatabase();
  const [results, setResults] = useState<Record<string, Result>>({});
  const pairs = minedPairs(en, az);

  const add = (pair: SentencePair) => {
    mineSentence(db, pair, level, new Date())
      .then((result) => {
        setResults((current) => ({ ...current, [pair.en]: result }));
      })
      .catch(() => undefined);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton
          label={t('words.mine.button')}
          icon={BookmarkPlus}
          size="sm"
          className="self-end"
        />
      </PopoverTrigger>
      <PopoverContent className="w-80" showClose>
        <div className="flex flex-col gap-3">
          <p className="pr-8 text-small font-medium text-ink-2">{t('words.mine.title')}</p>
          {pairs.length === 0 ? (
            <p lang="az" className="text-small text-ink-2">
              {t('words.mine.tooLong')}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {pairs.map((pair) => {
                const result = results[pair.en];
                return (
                  <li key={pair.en} className="flex flex-col gap-1.5">
                    <p lang="en" className="text-read text-ink">
                      {pair.en}
                    </p>
                    <p lang="az" className="text-small text-ink-2">
                      {pair.az}
                    </p>
                    {result ? (
                      <p className="flex items-center gap-1.5 text-small font-medium text-leaf">
                        <Check size={16} aria-hidden="true" />
                        {result === 'added' ? t('words.mine.added') : t('words.inCards')}
                      </p>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="self-start"
                        onClick={() => {
                          add(pair);
                        }}
                      >
                        {t('words.mine.add')}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
