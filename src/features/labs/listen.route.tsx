import '@/i18n/dict/labs';
import { Headphones, Hash, Languages, ListChecks, Radio } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Panel } from '@/components/ui/Panel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { NUMBER_KINDS, paragraphsOf, type DictationKind, type NumberKind } from './generators';
import { DialoguePick } from './DialoguePick';
import { loadLabTexts, type LabTexts } from './lab-data';
import { LabTabs } from './LabTabs';

const DICTATION_KEYS: Record<DictationKind, DictKey> = {
  word: 'labs.dictation.word',
  sentence: 'labs.dictation.sentence',
  paragraph: 'labs.dictation.paragraph',
};

const NUMBER_KEYS: Record<NumberKind, DictKey> = {
  price: 'labs.numbers.price',
  phone: 'labs.numbers.phone',
  time: 'labs.numbers.time',
  date: 'labs.numbers.date',
  year: 'labs.numbers.year',
  spelling: 'labs.numbers.spelling',
  email: 'labs.numbers.email',
};

interface ToolCardProps {
  title: string;
  body: string;
  icon: ReactNode;
  lead?: boolean;
  ready: boolean;
  to: string;
  children?: ReactNode;
}

function ToolCard({ title, body, icon, lead = false, ready, to, children }: ToolCardProps) {
  const t = useT();
  return (
    <Panel
      variant={lead ? 'stage' : 'plain'}
      padding={lead ? 'lg' : 'md'}
      className={lead ? 'flex flex-col gap-5 lg:col-span-2' : 'flex flex-col gap-4'}
    >
      <header className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-soft text-indigo"
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-title-s font-semibold text-ink">{title}</h2>
          <p className="measure text-read text-ink-2">{body}</p>
        </div>
      </header>
      {children}
      <div className="flex flex-col items-start gap-2">
        {ready ? (
          <Button asChild variant={lead ? 'primary' : 'secondary'}>
            <Link to={to}>{t('labs.start')}</Link>
          </Button>
        ) : (
          <>
            <p className="text-small text-ink-2">{t('labs.notReady')}</p>
            <Button asChild variant="secondary">
              <Link to="/today">{t('labs.toLesson')}</Link>
            </Button>
          </>
        )}
      </div>
    </Panel>
  );
}

function Tools({ texts }: { texts: LabTexts }) {
  const t = useT();
  const [dictation, setDictation] = useState<DictationKind>('sentence');
  const [numbers, setNumbers] = useState<NumberKind>('price');
  const [episode, setEpisode] = useState('');
  const counts = useMemo(
    () => ({
      word: texts.words.length,
      sentence: texts.sentences.length,
      paragraph: paragraphsOf(texts.sentences).length,
    }),
    [texts],
  );
  const episodeId = texts.dialogues.some((dialogue) => dialogue.id === episode)
    ? episode
    : (texts.dialogues[0]?.id ?? '');
  const pairsReady = texts.pairSets.some((set) => set.pairs.length > 0);
  const chooseReady = texts.pool.some(
    (exercise) => exercise.type === 'listen-pick' || exercise.type === 'listen-type',
  );

  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
      <ToolCard
        lead
        title={t('labs.dictation.title')}
        body={t('labs.dictation.body')}
        icon={<Headphones size={22} />}
        ready={counts[dictation] > 0}
        to={`/practice/listen/dictation?kind=${dictation}`}
      >
        <div className="flex flex-col gap-1.5">
          <span id="dictation-kind" className="text-small font-medium text-ink-2">
            {t('labs.dictation.kind')}
          </span>
          <SegmentedControl
            aria-label={t('labs.dictation.kind')}
            value={dictation}
            onValueChange={(value) => {
              setDictation(value === 'word' || value === 'paragraph' ? value : 'sentence');
            }}
            options={(['word', 'sentence', 'paragraph'] as const).map((kind) => ({
              value: kind,
              label: t(DICTATION_KEYS[kind]),
            }))}
          />
        </div>
      </ToolCard>

      <ToolCard
        title={t('labs.numbers.title')}
        body={t('labs.numbers.body')}
        icon={<Hash size={22} />}
        ready
        to={`/practice/listen/numbers?kind=${numbers}`}
      >
        <div role="group" aria-label={t('labs.numbers.kind')} className="flex flex-wrap gap-2">
          {NUMBER_KINDS.map((kind) => (
            <Chip
              key={kind}
              selected={numbers === kind}
              onClick={() => {
                setNumbers(kind);
              }}
            >
              {t(NUMBER_KEYS[kind])}
            </Chip>
          ))}
        </div>
      </ToolCard>

      <ToolCard
        title={t('labs.pairs.title')}
        body={t('labs.pairs.body')}
        icon={<Languages size={22} />}
        ready={pairsReady}
        to="/practice/listen/pairs"
      />

      <ToolCard
        title={t('labs.episodes.title')}
        body={t('labs.episodes.body')}
        icon={<Radio size={22} />}
        ready={texts.dialogues.length > 0}
        to={`/practice/listen/episode?kind=${episodeId}`}
      >
        <DialoguePick texts={texts} value={episode} onChange={setEpisode} roleOnly={false} />
      </ToolCard>

      <ToolCard
        title={t('labs.choose.title')}
        body={t('labs.choose.body')}
        icon={<ListChecks size={22} />}
        ready={chooseReady}
        to="/practice/listen/choose"
      />
    </div>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => loadLabTexts(db, content, { open: true }), [db]);
  return (
    <>
      <PageHeader title={t('nav.listen')} description={t('labs.listen.lead')} />
      <LabTabs />
      {loaded.status === 'ready' ? (
        <Tools texts={loaded.data} />
      ) : (
        <div className="grid max-w-5xl gap-4 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-56 w-full lg:col-span-2" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}
    </>
  );
}
