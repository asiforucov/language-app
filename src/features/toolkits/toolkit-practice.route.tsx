import '@/i18n/dict/labs';
import '@/i18n/dict/toolkits';
import { useCallback } from 'react';
import { useLocation, useParams } from 'react-router';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { DrillMissing, DrillWaiting } from '../lesson/DrillFrame';
import { LabRunner } from '../labs/LabRunner';
import { addPhrasesToCards, loadToolkitPractice, slugOf } from './toolkit-data';

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { section = '' } = useParams();
  const location = useLocation();
  const loaded = useAsync(
    () => loadToolkitPractice(db, content, section, `${section}-${Date.now().toString(36)}`),
    [db, section, location.key],
  );
  const practice = loaded.status === 'ready' ? loaded.data : null;
  const exitTo = practice
    ? `/tools/${slugOf(practice.toolkit)}?s=${practice.section.id}`
    : '/tools/business';
  const remember = useCallback(
    async (now: Date) => {
      if (!practice) return;
      const practised = practice.section.phrases.filter((phrase) =>
        practice.phraseIds.includes(phrase.id),
      );
      await addPhrasesToCards(db, practised, now);
    },
    [db, practice],
  );
  const frame = {
    exitTo,
    exitLabel: t('tools.practice.back'),
    label: t('nav.tools'),
  };
  if (loaded.status === 'loading') return <DrillWaiting />;
  if (loaded.status === 'error' || practice === null || practice.exercises.length === 0) {
    return (
      <DrillMissing
        {...frame}
        title={t('tools.practice.empty')}
        body={t('tools.practice.emptyBody')}
      />
    );
  }
  return (
    <LabRunner
      key={location.key}
      id={`lab-tools-${practice.section.id}`}
      title={t('tools.practice.title', { section: practice.section.titleAz })}
      exercises={practice.exercises}
      data={practice.data}
      exitTo={exitTo}
      againTo={`${location.pathname}${location.search}`}
      backLabel="tools.practice.back"
      onDone={remember}
    />
  );
}
