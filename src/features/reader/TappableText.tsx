import '@/i18n/dict/course';
import { BookmarkPlus, Check, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useAudio } from '@/audio/context';
import { useUiStore } from '@/app/ui-store';
import { Button } from '@/components/ui/Button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { clean, splitTokens, type Lookup, type LookupHit } from '@/engine/lookup';
import { createItemCards } from '@/engine/srs';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { POS_AZ } from '../lesson/pos-labels';

interface WordCardProps {
  token: string;
  hit: LookupHit;
}

function WordCard({ token, hit }: WordCardProps) {
  const t = useT();
  const audio = useAudio();
  const { db } = useDatabase();
  const accent = useUiStore((state) => state.accent);
  const [state, setState] = useState<'idle' | 'added'>('idle');
  const itemId = `${hit.word.id}#1`;
  const existing = useAsync(() => db.cards.where('itemId').equals(itemId).count(), [db, itemId]);
  const known = existing.status === 'ready' && existing.data > 0;
  const { word } = hit;
  const sense = word.senses[0];
  const inCards = known || state === 'added';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <p lang="en" className="text-title-s font-semibold text-ink">
            {word.lemma}
          </p>
          <p className="text-small text-ink-2">
            {POS_AZ[word.pos]}
            {accent === 'uk' ? ` ${word.ipa.uk}` : ` ${word.ipa.us}`}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          aria-label={t('story.word.listen')}
          icon={<Volume2 size={18} aria-hidden="true" />}
          onClick={() => {
            void audio.play({ text: word.lemma, accent, speed: 1 });
          }}
        />
      </div>
      <p lang="az" className="text-read font-medium text-ink">
        {sense?.meaningAz.join(', ')}
      </p>
      {!hit.exact && clean(token) !== word.lemma ? (
        <p className="text-small text-ink-2">
          {t('story.word.form', { form: clean(token), lemma: word.lemma })}
        </p>
      ) : null}
      {inCards ? (
        <p className="flex items-center gap-1.5 text-small font-medium text-leaf">
          <Check size={16} aria-hidden="true" />
          {state === 'added' ? t('story.word.justAdded') : t('story.word.added')}
        </p>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={<BookmarkPlus size={18} aria-hidden="true" />}
          onClick={() => {
            const cards = createItemCards(itemId, 'word', word.cefr, new Date());
            db.cards
              .bulkPut(cards)
              .then(() => {
                setState('added');
              })
              .catch(() => undefined);
          }}
        >
          {t('story.word.add')}
        </Button>
      )}
    </div>
  );
}

interface TappableTextProps {
  text: string;
  lookup: Lookup;
  marks?: ReadonlySet<string>;
  className?: string;
}

function startsSentence(
  pieces: readonly { text: string; word: boolean }[],
  index: number,
): boolean {
  let gap = '';
  for (let at = index - 1; at >= 0; at -= 1) {
    const previous = pieces[at];
    if (!previous) break;
    if (previous.word) return /[.!?]/.test(gap);
    gap = previous.text + gap;
  }
  return true;
}

function isName(
  pieces: readonly { text: string; word: boolean }[],
  index: number,
  lookup: Lookup,
): boolean {
  const piece = pieces[index];
  if (!piece || !/^\p{Lu}/u.test(piece.text) || piece.text === 'I') return false;
  return lookup(piece.text) === null && !startsSentence(pieces, index);
}

export function TappableText({ text, lookup, marks, className }: TappableTextProps) {
  const pieces = splitTokens(text);
  return (
    <span lang="en" className={className}>
      {pieces.map((piece, index) => {
        if (!piece.word) return <span key={index}>{piece.text}</span>;
        if (isName(pieces, index, lookup)) return <span key={index}>{piece.text}</span>;
        const hit = lookup(piece.text);
        if (!hit) return <span key={index}>{piece.text}</span>;
        const marked = marks?.has(clean(piece.text)) === true;
        return (
          <Popover key={index}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "relative -mx-0.5 rounded-xs px-0.5 transition-colors fast after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] hover:bg-indigo-soft focus-visible:bg-indigo-soft",
                  marked &&
                    'bg-saffron-soft font-semibold underline decoration-saffron decoration-2 underline-offset-4',
                )}
              >
                {piece.text}
              </button>
            </PopoverTrigger>
            <PopoverContent showClose>
              <WordCard token={piece.text} hit={hit} />
            </PopoverContent>
          </Popover>
        );
      })}
    </span>
  );
}
