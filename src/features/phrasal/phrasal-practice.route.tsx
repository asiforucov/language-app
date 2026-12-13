import '@/i18n/dict/labs';
import '@/i18n/dict/phrasal';
import { useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { PHRASAL_TOPICS } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { DrillMissing, DrillWaiting } from '../lesson/DrillFrame';
import { LabRunner } from '../labs/LabRunner';
import { buildReviewData } from '../review/review-data';
import { addExamplesToCards } from '../words/example-cards';
import { buildPhrasalPractice, filterPhrasal, type PhrasalPractice } from './phrasal-forms';

const EMPTY_DATA = buildReviewData([], [], []);

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const location = useLocation();
  const [params] = useSearchParams();
  const particle = params.get('particle');
  const topicParam = params.get('topic');
  const topic = PHRASAL_TOPICS.find((entry) => entry === topicParam) ?? 'all';
  const query = params.get('q') ?? '';
  const loaded = useAsync<PhrasalPractice>(async () => {
    const all = await content.phrasalVerbs();
    const filtered = filterPhrasal(all, { particle, topic, query });
    return buildPhrasalPractice(filtered, all, `${particle ?? topic}-${Date.now().toString(36)}`);
  }, [particle, topic, query, location.key]);
  const practice = loaded.status === 'ready' ? loaded.data : null;
  const back = new URLSearchParams();
  if (particle !== null) back.set('particle', particle);
  if (topic !== 'all') back.set('topic', topic);
  if (query !== '') back.set('q', query);
  const exitTo = back.size > 0 ? `/phrasal?${back.toString()}` : '/phrasal';
  const remember = useCallback(
    async (now: Date) => {
      if (practice) await addExamplesToCards(db, practice.verbs, now);
    },
    [db, practice],
  );
  const frame = { exitTo, exitLabel: t('phrasal.practice.back'), label: t('phrasal.title') };
  if (loaded.status === 'loading') return <DrillWaiting />;
  if (loaded.status === 'error' || practice === null || practice.exercises.length === 0) {
    return (
      <DrillMissing
        {...frame}
        title={t('phrasal.practice.empty')}
        body={t('phrasal.practice.emptyBody')}
      />
    );
  }
  return (
    <LabRunner
      key={location.key}
      id="lab-phrasal"
      title={t('phrasal.practice.title')}
      exercises={practice.exercises}
      data={EMPTY_DATA}
      exitTo={exitTo}
      againTo={`${location.pathname}${location.search}`}
      backLabel="phrasal.practice.back"
      onDone={remember}
    />
  );
}
