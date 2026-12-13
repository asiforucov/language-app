import '@/i18n/dict/labs';
import '@/i18n/dict/lexicon';
import { useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { Exercise } from '@/data/schemas';
import { createRng } from '@/engine/rng';
import { useT } from '@/i18n/use-t';
import { foldAz } from '@/lib/text';
import { DrillMissing, DrillWaiting } from '../lesson/DrillFrame';
import { LabRunner } from '../labs/LabRunner';
import { buildReviewData } from '../review/review-data';
import { loadBank } from '../words/words-data';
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
import {
  buildSentencePractice,
  buildWordPractice,
  SENTENCES_PER_SESSION,
  WORDS_PER_SESSION,
} from './word-practice';

const EMPTY_DATA = buildReviewData([], [], []);
const FRESH_WINDOW = 240;

interface Session {
  exercises: Exercise[];
  words: LexEntry[];
  sentences: LexSentence[];
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const location = useLocation();
  const [params] = useSearchParams();
  const kind = params.get('kind') === 'sentences' ? 'sentences' : 'words';
  const lvlParam = params.get('level');
  const level = (LEX_LEVELS as readonly string[]).includes(lvlParam ?? '') ? (lvlParam as LexLevel) : 'all';
  const posParam = params.get('pos');
  const pos = ([...POS_GROUPS, 'other'] as readonly string[]).includes(posParam ?? '') ? (posParam as LexFilter['pos']) : 'all';
  const query = params.get('q') ?? '';
  const topicParam = params.get('topic');
  const topic = (LEX_TOPICS as readonly string[]).includes(topicParam ?? '') ? (topicParam as LexTopic) : 'all';

  const loaded = useAsync<Session>(async () => {
    const seed = Date.now().toString(36);
    if (kind === 'sentences') {
      const all = await loadSentences();
      const pool = filterSentences(all, query, level).filter((s) => s.en.split(' ').length >= 4);
      const picked = createRng(seed).sample(pool, SENTENCES_PER_SESSION);
      return { exercises: buildSentencePractice(picked, all, seed), words: [], sentences: picked };
    }
    const [all, bank] = await Promise.all([loadLexicon(), loadBank(db, content)]);
    const known = new Set(bank.entries.map((e) => foldAz(e.title)));
    const list = filterLexicon(all, { query, level, pos, topic }).filter((e) => e.a.length > 0);
    const fresh = list.filter((e) => !known.has(foldAz(e.l))).slice(0, FRESH_WINDOW);
    const rng = createRng(seed);
    const picked = rng.sample(fresh.length >= WORDS_PER_SESSION ? fresh : list, WORDS_PER_SESSION);
    return { exercises: buildWordPractice(picked, list.length > 30 ? list : all, seed), words: picked, sentences: [] };
  }, [kind, level, pos, query, topic, location.key]);

  const session = loaded.status === 'ready' ? loaded.data : null;
  const back = new URLSearchParams();
  if (level !== 'all') back.set('level', level);
  if (query !== '') back.set('q', query);
  const exitTo = back.size > 0 ? `/lexicon?${back.toString()}` : '/lexicon';
  const remember = useCallback(
    async (now: Date) => {
      for (const w of session?.words ?? []) await addLexEntry(db, w, now);
      for (const s of session?.sentences ?? []) await addLexSentence(db, s, now);
    },
    [db, session],
  );
  const frame = { exitTo, exitLabel: t('lex.practice.back'), label: t('nav.lexicon') };
  if (loaded.status === 'loading') return <DrillWaiting />;
  if (loaded.status === 'error' || session === null || session.exercises.length === 0) {
    return <DrillMissing {...frame} title={t('lex.practice.empty')} body={t('lex.practice.emptyBody')} />;
  }
  return (
    <LabRunner
      key={location.key}
      id="lab-lexicon"
      title={t(kind === 'words' ? 'lex.practice.title' : 'lex.practice.sentTitle')}
      exercises={session.exercises}
      data={EMPTY_DATA}
      exitTo={exitTo}
      againTo={`${location.pathname}${location.search}`}
      backLabel="lex.practice.back"
      onDone={remember}
    />
  );
}
