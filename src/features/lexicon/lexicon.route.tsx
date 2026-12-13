import '@/i18n/dict/lexicon';
import { Dumbbell, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useShellStore } from '@/app/shell-store';
import { AudioIconButton } from '@/components/AudioIconButton';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import { useT } from '@/i18n/use-t';
import { foldAz } from '@/lib/text';
import { useBank } from '../words/use-bank';
import {
  addLexEntry,
  addLexSentence,
  filterLexicon,
  filterSentences,
  LEX_LEVELS,
  LEX_TOPICS,
  loadLexicon,
  loadSentences,
  POS_GROUPS,
  type LexEntry,
  type LexFilter,
  type LexLevel,
  type LexSentence,
  type LexTopic,
} from './lexicon-data';

const PAGE = 60;
type Tab = 'words' | 'sentences';
const FORM_ORDER = ['plural', 'third', 'past', 'pp', 'ing', 'comp', 'sup'] as const;

function useLoaded<T>(load: () => Promise<T>, enabled: boolean) {
  const [state, setState] = useState<{ data?: T; failed: boolean }>({ failed: false });
  useEffect(() => {
    if (!enabled || state.data) return;
    let live = true;
    load().then(
      (data) => live && setState({ data, failed: false }),
      () => live && setState({ failed: true }),
    );
    return () => {
      live = false;
    };
  }, [enabled, load, state.data]);
  return state;
}

function WordRow({ entry, have, onAdd }: { entry: LexEntry; have: boolean; onAdd: () => void }) {
  const t = useT();
  const forms = FORM_ORDER.flatMap((k) => (entry.f?.[k] ? [entry.f[k]] : []));
  return (
    <li className="flex flex-col gap-2 rounded-m border border-line bg-paper p-4">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span lang="en" className="text-title-s font-semibold text-ink">
              {entry.l}
            </span>
            {entry.i ? <span className="text-small text-ink-2">{entry.i}</span> : null}
          </div>
          {entry.a.length > 0 ? (
            <span lang="az" className="text-read font-medium text-indigo">
              {entry.a.join(', ')}
            </span>
          ) : (
            <span lang="en" title={t('lex.noAz')} className="text-body text-ink-2">
              {entry.d}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge tone="neutral">{t(`lex.pos.${entry.p === 'verb' || entry.p === 'noun' || entry.p === 'adj' || entry.p === 'adv' || entry.p === 'phrase' ? entry.p : 'other'}` as 'lex.pos.noun')}</Badge>
          <Badge tone="indigo">{entry.c}</Badge>
          <AudioIconButton text={entry.l} label={t('lex.listen', { word: entry.l })} />
        </div>
      </div>
      {forms.length > 0 ? (
        <p lang="en" className="text-small text-ink-2">
          {forms.join(' · ')}
        </p>
      ) : null}
      {entry.e ? (
        <p className="text-small text-ink-2">
          <span lang="en" className="text-ink">
            {entry.e[0]}
          </span>
          <br />
          <span lang="az">{entry.e[1]}</span>
        </p>
      ) : null}
      <div>
        {have ? (
          <Badge tone="leaf">{t('lex.have')}</Badge>
        ) : (
          <Button size="sm" variant="secondary" icon={<Plus size={16} aria-hidden="true" />} onClick={onAdd} aria-label={t('lex.addAria', { word: entry.l })}>
            {t('lex.add')}
          </Button>
        )}
      </div>
    </li>
  );
}

function SentenceRow({ s, onAdd }: { s: LexSentence; onAdd: () => void }) {
  const t = useT();
  return (
    <li className="flex items-start gap-3 rounded-m border border-line bg-paper p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span lang="en" className="text-read text-ink">
          {s.en}
        </span>
        <span lang="az" className="text-body text-ink-2">
          {s.az}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Badge tone="indigo">{s.c}</Badge>
        <AudioIconButton text={s.en} label={t('lex.listen', { word: s.en })} />
        <Button size="sm" variant="secondary" onClick={onAdd} aria-label={t('lex.mine')} icon={<Plus size={16} aria-hidden="true" />}>
          {t('lex.add')}
        </Button>
      </div>
    </li>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const level = useShellStore((state) => state.level);
  const bank = useBank();
  const [tab, setTab] = useState<Tab>('words');
  const [query, setQuery] = useState('');
  const [lvl, setLvl] = useState<LexFilter['level']>(() => (LEX_LEVELS as readonly string[]).includes(level) ? (level as LexLevel) : 'all');
  const [pos, setPos] = useState<LexFilter['pos']>('all');
  const [topic, setTopic] = useState<LexTopic | 'all'>('all');
  const [paging, setPaging] = useState({ key: '', pages: 1 });
  const words = useLoaded(loadLexicon, true);
  const sents = useLoaded(loadSentences, tab === 'sentences');

  const filterKey = `${tab}|${query}|${lvl}|${pos}|${topic}`;
  const pages = paging.key === filterKey ? paging.pages : 1;

  const known = useMemo(
    () => new Set(bank.state.status === 'ready' ? bank.state.data.entries.map((e) => foldAz(e.title)) : []),
    [bank.state],
  );
  const list = useMemo(
    () => (words.data ? filterLexicon(words.data, { query, level: lvl, pos, topic }) : []),
    [words.data, query, lvl, pos, topic],
  );
  const sentList = useMemo(() => (sents.data ? filterSentences(sents.data, query, lvl) : []), [sents.data, query, lvl]);

  const add = async (entry: LexEntry) => {
    const result = await addLexEntry(db, entry, new Date());
    showToast({ tone: 'success', message: t(result === 'added' ? 'lex.addedOne' : 'lex.existsOne', { word: entry.l }) });
    bank.reload();
  };
  const addNext = async () => {
    let n = 0;
    for (const entry of list) {
      if (n >= 10) break;
      if (known.has(foldAz(entry.l))) continue;
      if ((await addLexEntry(db, entry, new Date())) === 'added') n += 1;
    }
    showToast({ tone: 'success', message: t('lex.addedMany', { count: n }) });
    bank.reload();
  };
  const addSentence = async (s: LexSentence) => {
    const result = await addLexSentence(db, s, new Date());
    showToast({ tone: 'success', message: t(result === 'added' ? 'lex.sentAdded' : 'lex.sentExists') });
  };

  const practiceParams = new URLSearchParams({ kind: tab });
  if (lvl !== 'all') practiceParams.set('level', lvl);
  if (tab === 'words' && pos !== 'all') practiceParams.set('pos', pos);
  if (tab === 'words' && topic !== 'all') practiceParams.set('topic', topic);
  if (query.trim() !== '') practiceParams.set('q', query.trim());
  const practiceQuery = practiceParams.toString();
  const failed = tab === 'words' ? words.failed : sents.failed;
  const loading = tab === 'words' ? !words.data && !words.failed : !sents.data && !sents.failed;
  const shown = (tab === 'words' ? list : sentList).slice(0, pages * PAGE);
  const total = tab === 'words' ? list.length : sentList.length;

  return (
    <>
      <PageHeader title={t('nav.lexicon')} description={t('lex.lead')} />
      <div className="flex max-w-3xl flex-col gap-4">
        <SegmentedControl
          aria-label={t('lex.tab')}
          value={tab}
          onValueChange={(v) => setTab(v as Tab)}
          options={[
            { value: 'words', label: t('lex.tab.words') },
            { value: 'sentences', label: t('lex.tab.sentences') },
          ]}
        />
        <div className="relative">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('lex.search')}
            aria-label={t('lex.search')}
            className="pl-10"
          />
        </div>
        <div role="group" aria-label={t('lex.level')} className="flex flex-wrap gap-2">
          <Chip selected={lvl === 'all'} onClick={() => setLvl('all')}>{t('lex.all')}</Chip>
          {LEX_LEVELS.map((l) => (
            <Chip key={l} selected={lvl === l} onClick={() => setLvl(l)}>{l}</Chip>
          ))}
        </div>
        {tab === 'words' ? (
          <div
            role="group"
            aria-label={t('lex.topic')}
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] [scrollbar-width:none] md:mx-0 md:px-0"
          >
            <Chip selected={topic === 'all'} onClick={() => setTopic('all')}>{t('lex.all')}</Chip>
            {LEX_TOPICS.map((k) => (
              <Chip key={k} selected={topic === k} onClick={() => setTopic(k)} className="shrink-0">
                {t(`lex.topic.${k}` as 'lex.topic.food')}
              </Chip>
            ))}
          </div>
        ) : null}
        {tab === 'words' ? (
          <div role="group" aria-label={t('lex.pos')} className="flex flex-wrap gap-2">
            <Chip selected={pos === 'all'} onClick={() => setPos('all')}>{t('lex.all')}</Chip>
            {POS_GROUPS.map((p) => (
              <Chip key={p} selected={pos === p} onClick={() => setPos(p)}>{t(`lex.pos.${p}` as 'lex.pos.noun')}</Chip>
            ))}
          </div>
        ) : null}

        {failed ? (
          <EmptyState title={t('lex.error')} description={t('lex.errorHint')} />
        ) : loading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-24 w-full" />)}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="tabular text-small text-ink-2">{t('lex.count', { count: total })}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="primary" icon={<Dumbbell size={16} aria-hidden="true" />}>
                  <Link to={`/practice/lexicon?${practiceQuery}`}>
                    {t(tab === 'words' ? 'lex.practice.words' : 'lex.practice.sentences')}
                  </Link>
                </Button>
                {tab === 'words' && list.some((e) => !known.has(foldAz(e.l))) ? (
                  <Button size="sm" variant="secondary" onClick={() => void addNext()}>
                    {t('lex.addNext', { count: 10 })}
                  </Button>
                ) : null}
              </div>
            </div>
            {total === 0 ? (
              <EmptyState title={t('lex.empty')} description={t('lex.emptyHint')} />
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {tab === 'words'
                  ? (shown as LexEntry[]).map((e) => (
                      <WordRow key={`${e.l}|${e.p}`} entry={e} have={known.has(foldAz(e.l))} onAdd={() => void add(e)} />
                    ))
                  : (shown as LexSentence[]).map((s) => <SentenceRow key={s.id} s={s} onAdd={() => void addSentence(s)} />)}
              </ul>
            )}
            {shown.length < total ? (
              <Button variant="secondary" onClick={() => setPaging({ key: filterKey, pages: pages + 1 })}>{t('lex.more')}</Button>
            ) : null}
          </>
        )}
        <Panel variant="muted" padding="sm">
          <p lang="az" className="text-small text-ink-2">{t('lex.source')}</p>
        </Panel>
      </div>
    </>
  );
}
