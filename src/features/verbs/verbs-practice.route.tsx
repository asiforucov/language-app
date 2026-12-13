import '@/i18n/dict/labs';
import '@/i18n/dict/verbs';
import { useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { DrillMissing, DrillWaiting } from '../lesson/DrillFrame';
import { LabRunner } from '../labs/LabRunner';
import { buildReviewData } from '../review/review-data';
import {
  buildVerbPractice,
  filterVerbs,
  type VerbLevelFilter,
  type VerbPractice,
} from './verb-forms';
import { addExamplesToCards } from '../words/example-cards';

const EMPTY_DATA = buildReviewData([], [], []);

function parseLevel(value: string | null): VerbLevelFilter {
  return value === 'A2' || value === 'B1' ? value : 'all';
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const location = useLocation();
  const [params] = useSearchParams();
  const level = parseLevel(params.get('level'));
  const query = params.get('q') ?? '';
  const pattern = params.get('pattern');
  const loaded = useAsync<VerbPractice>(async () => {
    const all = await content.irregularVerbs();
    const filtered = filterVerbs(all, level, query).filter(
      (verb) => pattern === null || verb.pattern === pattern,
    );
    return buildVerbPractice(filtered, `${pattern ?? level}-${Date.now().toString(36)}`);
  }, [level, query, pattern, location.key]);
  const practice = loaded.status === 'ready' ? loaded.data : null;
  const back = new URLSearchParams();
  if (level !== 'all') back.set('level', level);
  if (query !== '') back.set('q', query);
  const exitTo = back.size > 0 ? `/verbs?${back.toString()}` : '/verbs';
  const remember = useCallback(
    async (now: Date) => {
      if (practice) await addExamplesToCards(db, practice.verbs, now);
    },
    [db, practice],
  );
  const frame = { exitTo, exitLabel: t('verbs.practice.back'), label: t('verbs.title') };
  if (loaded.status === 'loading') return <DrillWaiting />;
  if (loaded.status === 'error' || practice === null || practice.exercises.length === 0) {
    return (
      <DrillMissing
        {...frame}
        title={t('verbs.practice.empty')}
        body={t('verbs.practice.emptyBody')}
      />
    );
  }
  return (
    <LabRunner
      key={location.key}
      id="lab-verbs"
      title={t('verbs.practice.title')}
      exercises={practice.exercises}
      data={EMPTY_DATA}
      exitTo={exitTo}
      againTo={`${location.pathname}${location.search}`}
      backLabel="verbs.practice.back"
      onDone={remember}
    />
  );
}
