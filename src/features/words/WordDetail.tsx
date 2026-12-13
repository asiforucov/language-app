import '@/i18n/dict/words';
import { ArrowLeft, Check, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, type To } from 'react-router';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { Panel } from '@/components/ui/Panel';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { CardsSection } from './CardsSection';
import { ChunkContent, CustomContent, WordContent } from './EntryContent';
import { ListPicker } from './ListPicker';
import { NoteEditor } from './NoteEditor';
import type { Band, EntryKind, WordEntry } from './word-bank';
import { addItemCards, deleteCustom, toggleStar, type Bank } from './words-data';

export const KIND_KEYS: Record<EntryKind, DictKey> = {
  word: 'words.kind.word',
  chunk: 'words.kind.chunk',
  custom: 'words.kind.custom',
  sentence: 'words.kind.sentence',
};

export const BAND_KEYS: Record<Band, DictKey> = {
  new: 'words.band.new',
  learning: 'words.band.learning',
  solid: 'words.band.solid',
};

export const BAND_TONES: Record<Band, BadgeTone> = {
  new: 'neutral',
  learning: 'saffron',
  solid: 'leaf',
};

interface WordDetailProps {
  entry: WordEntry;
  bank: Bank;
  backTo: To;
  onChanged: () => void;
}

function Body({ entry, bank }: { entry: WordEntry; bank: Bank }) {
  if (entry.kind === 'word') {
    const word = bank.words.get(entry.itemId.split('#')[0] ?? '');
    const number = Number(entry.itemId.split('#')[1] ?? 1);
    const sense = word?.senses.find((candidate) => candidate.n === number);
    return word && sense ? <WordContent word={word} sense={sense} /> : null;
  }
  if (entry.kind === 'chunk') {
    const chunk = bank.chunks.get(entry.itemId);
    return chunk ? <ChunkContent chunk={chunk} /> : null;
  }
  const item = bank.customs.get(entry.itemId);
  return item ? <CustomContent item={item} /> : null;
}

export function WordDetail({ entry, bank, backTo, onChanged }: WordDetailProps) {
  const t = useT();
  const { db } = useDatabase();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const inCards = entry.cards.length > 0;
  const own = entry.kind === 'custom' || entry.kind === 'sentence';

  const addCards = () => {
    addItemCards(db, entry.itemId, entry.kind, entry.level, new Date()).then(() => {
      showToast({ message: t('toast.addedToCards'), tone: 'success' });
      onChanged();
    }, onChanged);
  };

  return (
    <Panel variant="stage" padding="lg" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button asChild variant="tertiary" size="sm" className="-ml-3 self-start xl:hidden">
          <Link to={backTo} preventScrollReset>
            <ArrowLeft size={16} aria-hidden="true" />
            {t('words.back')}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <h2
              lang="en"
              className="font-display text-page font-semibold text-ink [overflow-wrap:anywhere]"
            >
              {entry.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">{entry.level}</Badge>
              <Badge>{t(KIND_KEYS[entry.kind])}</Badge>
              {inCards ? (
                <Badge tone={BAND_TONES[entry.band]}>{t(BAND_KEYS[entry.band])}</Badge>
              ) : null}
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            aria-pressed={entry.starred}
            icon={
              <Star size={18} fill={entry.starred ? 'currentColor' : 'none'} aria-hidden="true" />
            }
            onClick={() => {
              toggleStar(db, entry.itemId, !entry.starred, new Date()).then(onChanged, onChanged);
            }}
          >
            {t('words.star')}
          </Button>
        </div>
      </div>

      <Body entry={entry} bank={bank} />

      <div className="flex flex-wrap items-center gap-2">
        {inCards ? (
          <span className="inline-flex min-h-9 items-center gap-1.5 text-small font-medium text-leaf">
            <Check size={16} aria-hidden="true" />
            {t('words.inCards')}
          </span>
        ) : (
          <Button size="sm" onClick={addCards}>
            {t('action.addToCards')}
          </Button>
        )}
        <ListPicker
          lists={bank.lists}
          memberOf={entry.listIds}
          itemId={entry.itemId}
          onChanged={onChanged}
        />
        {own ? (
          <Button
            variant="dangerQuiet"
            size="sm"
            icon={<Trash2 size={18} aria-hidden="true" />}
            onClick={() => {
              setConfirming(true);
            }}
          >
            {t('words.delete')}
          </Button>
        ) : null}
      </div>

      <CardsSection cards={entry.cards} />
      <NoteEditor itemId={entry.itemId} />

      {own ? (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={t('words.delete.title')}
          description={t('words.delete.body')}
          confirmLabel={t('words.delete')}
          cancelLabel={t('action.cancel')}
          tone="danger"
          onConfirm={() => {
            deleteCustom(db, entry.itemId).then(() => {
              onChanged();
              void navigate(backTo);
            }, onChanged);
          }}
        />
      ) : null}
    </Panel>
  );
}
