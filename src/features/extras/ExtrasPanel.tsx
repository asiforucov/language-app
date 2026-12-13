import '@/i18n/dict/extras';
import { Check, Plus } from 'lucide-react';
import { type ReactNode } from 'react';
import { AudioIconButton } from '@/components/AudioIconButton';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import type { Fact } from '@/data/schemas';
import { useReload } from '@/data/use-reload';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { addExamplesToCards } from '../words/example-cards';
import { addPhraseToCards, addWordToCards, loadExtras } from './extras-data';

const KIND_KEYS: Record<Fact['kind'], DictKey> = {
  english: 'extras.kind.english',
  usuk: 'extras.kind.usuk',
  music: 'extras.kind.music',
  tech: 'extras.kind.tech',
  culture: 'extras.kind.culture',
};

function ExtraCard({
  label,
  children,
  footer,
}: {
  label: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Panel padding="sm" className="flex flex-col gap-2 md:p-4">
      <h3 className="text-small font-medium text-ink-2">{label}</h3>
      {children}
      {footer ? <div className="flex flex-wrap items-center gap-2">{footer}</div> : null}
    </Panel>
  );
}

function AddButton({ carded, onAdd }: { carded: boolean; onAdd: () => void }) {
  const t = useT();
  if (carded) {
    return (
      <span className="inline-flex items-center gap-1.5 text-small font-medium text-leaf">
        <Check size={16} aria-hidden="true" />
        {t('extras.inCards')}
      </span>
    );
  }
  return (
    <Button
      variant="tertiary"
      size="sm"
      icon={<Plus size={16} aria-hidden="true" />}
      onClick={onAdd}
    >
      {t('extras.add')}
    </Button>
  );
}

export function ExtrasPanel() {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => loadExtras(db, content), [db]);
  if (state.status === 'loading') {
    return <Skeleton className="h-64 w-full" aria-busy="true" />;
  }
  if (state.status === 'error') {
    return <p className="text-small text-ink-2">{t('extras.error')}</p>;
  }
  const extras = state.data;
  const done = (count: number) => {
    if (count > 0) showToast({ tone: 'success', message: t('extras.added') });
    reload();
  };
  const settle = (work: Promise<number>) => {
    work.then(done).catch(() => undefined);
  };
  const cards: ReactNode[] = [];
  if (extras.word) {
    const { word, meaningAz, carded } = extras.word;
    const extra = extras.word;
    cards.push(
      <ExtraCard
        key="word"
        label={t('extras.word')}
        footer={
          <AddButton
            carded={carded}
            onAdd={() => {
              settle(addWordToCards(db, extra, new Date()));
            }}
          />
        }
      >
        <div className="flex items-center gap-1">
          <AudioIconButton text={word.lemma} label={t('extras.listen', { text: word.lemma })} />
          <p lang="en" className="font-display text-title-s font-semibold text-ink">
            {word.lemma}
          </p>
        </div>
        <p lang="az" className="text-body text-ink-2">
          {meaningAz}
        </p>
      </ExtraCard>,
    );
  }
  if (extras.phrase) {
    const { chunk, carded } = extras.phrase;
    const extra = extras.phrase;
    cards.push(
      <ExtraCard
        key="phrase"
        label={t('extras.phrase')}
        footer={
          <AddButton
            carded={carded}
            onAdd={() => {
              settle(addPhraseToCards(db, extra, new Date()));
            }}
          />
        }
      >
        <div className="flex items-center gap-1">
          <AudioIconButton text={chunk.text} label={t('extras.listen', { text: chunk.text })} />
          <p lang="en" className="font-display text-title-s font-semibold text-ink">
            {chunk.text}
          </p>
        </div>
        <p lang="az" className="text-body text-ink-2">
          {chunk.meaningAz}
        </p>
      </ExtraCard>,
    );
  }
  if (extras.phrasal) {
    const { verb, carded } = extras.phrasal;
    cards.push(
      <ExtraCard
        key="phrasal"
        label={t('extras.phrasal')}
        footer={
          <AddButton
            carded={carded}
            onAdd={() => {
              settle(addExamplesToCards(db, [verb], new Date()));
            }}
          />
        }
      >
        <div className="flex items-center gap-1">
          <AudioIconButton text={verb.text} label={t('extras.listen', { text: verb.text })} />
          <p lang="en" className="font-display text-title-s font-semibold text-ink">
            {verb.text}
          </p>
        </div>
        <p lang="az" className="text-body text-ink-2">
          {verb.meaningAz}
        </p>
        <p lang="en" className="text-small text-ink">
          {verb.example.en}
        </p>
      </ExtraCard>,
    );
  }
  if (extras.fact) {
    const { fact } = extras;
    cards.push(
      <ExtraCard key="fact" label={t('extras.fact')}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="saffron">{t(KIND_KEYS[fact.kind])}</Badge>
          <p lang="az" className="text-body font-medium text-ink">
            {fact.titleAz}
          </p>
        </div>
        <p lang="az" className="text-small text-ink-2">
          {fact.textAz}
        </p>
        {fact.en ? (
          <div className="flex items-center gap-1">
            <AudioIconButton text={fact.en} label={t('extras.listen', { text: fact.en })} />
            <p lang="en" className="text-small text-ink">
              {fact.en}
            </p>
          </div>
        ) : null}
      </ExtraCard>,
    );
  }
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby="extras-title" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="extras-title" className="font-display text-title-s font-semibold text-ink">
          {t('extras.title')}
        </h2>
        <p className="text-small text-ink-2">{t('extras.lead')}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1">{cards}</div>
    </section>
  );
}
