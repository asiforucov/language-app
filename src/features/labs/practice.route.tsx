import '@/i18n/dict/labs';
import { useLocation, useParams, useSearchParams } from 'react-router';
import { content } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { useDatabase } from '@/data/db-context';
import type { Exercise, Lesson } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { DrillMissing, DrillWaiting } from '../lesson/DrillFrame';
import { loadReviewData, type ReviewData } from '../review/review-data';
import { buildPractice } from './builders';
import { loadLabTexts } from './lab-data';
import { LabRunner } from './LabRunner';

interface Loaded {
  title: DictKey;
  exercises: Exercise[];
  steps?: Lesson['steps'];
  data: ReviewData;
}

async function load(
  db: NarDb,
  lab: string,
  tool: string,
  kind: string | null,
): Promise<Loaded | null> {
  const [texts, data] = await Promise.all([
    loadLabTexts(db, content, { open: true }),
    db.customItems.toArray().then((customs) => loadReviewData(customs)),
  ]);
  const built = buildPractice(lab, tool, kind, texts, `${tool}-${Date.now().toString(36)}`);
  if (!built) return null;
  return {
    title: built.title,
    exercises: built.exercises,
    ...(built.steps ? { steps: built.steps } : {}),
    data: built.dialogues
      ? { ...data, lookup: { ...data.lookup, dialogues: built.dialogues } }
      : data,
  };
}

const LAB_NAV: Record<string, DictKey> = {
  listen: 'nav.listen',
  pronounce: 'nav.pronounce',
  speak: 'nav.speak',
  write: 'nav.write',
};

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { lab = '', tool = '' } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const kind = params.get('kind');
  const loaded = useAsync(() => load(db, lab, tool, kind), [db, lab, tool, kind, location.key]);
  const exitTo = `/lab/${lab}`;
  const frame = {
    exitTo,
    exitLabel: t('labs.session.back'),
    label: t(LAB_NAV[lab] ?? 'nav.explore'),
  };

  if (loaded.status === 'loading') return <DrillWaiting />;
  if (loaded.status === 'error') {
    return <DrillMissing {...frame} title={t('labs.session.error')} />;
  }
  if (loaded.data === null || loaded.data.exercises.length === 0) {
    return (
      <DrillMissing {...frame} title={t('labs.session.empty')} body={t('labs.session.emptyBody')} />
    );
  }
  return (
    <LabRunner
      key={location.key}
      id={`lab-${lab}-${tool}`}
      title={t(loaded.data.title)}
      exercises={loaded.data.exercises}
      steps={loaded.data.steps}
      data={loaded.data.data}
      exitTo={exitTo}
      againTo={`${location.pathname}${location.search}`}
    />
  );
}
