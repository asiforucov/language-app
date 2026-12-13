import '@/i18n/dict/errors';
import '@/i18n/dict/lesson';
import '@/i18n/dict/today';
import { useLocation, useParams, useSearchParams } from 'react-router';

import { content } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { useDatabase } from '@/data/db-context';
import type { Exercise } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { isErrorTag, type ErrorTag } from '@/engine/error-tags';
import { useT } from '@/i18n/use-t';
import { DrillMissing, DrillWaiting } from '../lesson/DrillFrame';
import { loadReviewData, type ReviewData } from '../review/review-data';
import { FixitRunner } from './FixitRunner';
import { FIXIT_SIZE, pickFixit } from './notebook';
import { loadFixitPool } from './notebook-data';

interface Loaded {
  exercises: Exercise[];
  data: ReviewData;
}

async function load(db: NarDb, tag: ErrorTag): Promise<Loaded> {
  const [pool, rows, data] = await Promise.all([
    loadFixitPool(db, content),
    db.errorNotebook.where('tag').equals(tag).toArray(),
    db.customItems.toArray().then((customs) => loadReviewData(customs)),
  ]);
  const exercises = pickFixit({
    pool,
    tag,
    pastIds: rows.filter((row) => row.resolved === 0).map((row) => row.exerciseId),
    seed: `${tag}-${Date.now()}`,
    size: FIXIT_SIZE,
  });
  return { exercises, data };
}

function Runner({ tag }: { tag: ErrorTag }) {
  const { db } = useDatabase();
  const t = useT();
  const location = useLocation();
  const [params] = useSearchParams();
  const blockId = /^\d{4}-\d{2}-\d{2}-[a-z]+-\d+$/.test(params.get('block') ?? '')
    ? params.get('block')
    : null;
  const loaded = useAsync(() => load(db, tag), [db, tag, location.key]);

  const frame = {
    exitTo: '/errors',
    exitLabel: t('errors.fixit.toNotebook'),
    label: t('today.block.fixit'),
  };
  if (loaded.status === 'loading') return <DrillWaiting />;
  if (loaded.status === 'error') return <DrillMissing {...frame} title={t('errors.fixit.error')} />;
  if (loaded.data.exercises.length === 0) {
    return (
      <DrillMissing {...frame} title={t('errors.fixit.empty')} body={t('errors.fixit.emptyBody')} />
    );
  }
  return (
    <FixitRunner
      key={location.key}
      exercises={loaded.data.exercises}
      tag={tag}
      data={loaded.data.data}
      blockId={blockId}
    />
  );
}

export function Component() {
  const t = useT();
  const { tag = '' } = useParams();
  if (!isErrorTag(tag)) {
    return (
      <DrillMissing
        exitTo="/errors"
        exitLabel={t('errors.fixit.toNotebook')}
        label={t('today.block.fixit')}
        title={t('errors.fixit.empty')}
      />
    );
  }
  return <Runner tag={tag} />;
}
