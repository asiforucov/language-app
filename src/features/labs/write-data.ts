import { syncProgress } from '@/app/shell-sync';
import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Exercise, UnitBundle } from '@/data/schemas';
import { emptyStrands } from '@/engine/activity';
import { wordCount } from '@/engine/coverage';
import { checkWriting } from '@/engine/error-patterns';
import type { CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { loadReachedUnits } from '../course/reached';
import { recordXp } from '../gamification/xp-service';
import { recordDayActivity } from '../today/day-activity';
import { WRITE_TEMPLATES } from './write-templates';

export type WriteLoader = Pick<ContentLoader, 'unitSummaries' | 'unit'>;

export interface WriteTask {
  id: string;
  kind: 'unit' | 'template';
  titleAz: string;
  level: CefrLevel;
  promptAz: string;
  promptEn: string;
  minWords: number;
  maxWords: number;
  requiredChunks: readonly string[];
  chunkHints: readonly string[];
  checklistAz: readonly string[];
  rubric: readonly { criterionAz: string; levelsAz: readonly string[] }[];
  models: readonly string[];
  frame: string;
}

export interface TaskStatus {
  draft: boolean;
  rating: 1 | 2 | 3 | 4 | null;
}

export const TEMPLATE_PREFIX = 't-';
const RUBRIC = [
  {
    criterionAz: 'Məlumat',
    levelsAz: ['Çox az məlumat var', 'Əsas məlumat var', 'Hamısı yazılıb'],
  },
  {
    criterionAz: 'Cümlələr',
    levelsAz: ['Cümlələr yarımçıqdır', 'Əsasən düzgündür', 'Hamısı düzgündür'],
  },
] as const;

function fromExercise(
  bundle: UnitBundle,
  exercise: Extract<Exercise, { type: 'free-write' }>,
): WriteTask {
  return {
    id: exercise.id,
    kind: 'unit',
    titleAz: bundle.titleAz,
    level: bundle.level,
    promptAz: exercise.promptAz,
    promptEn: exercise.promptEn,
    minWords: exercise.minWords,
    maxWords: exercise.maxWords,
    requiredChunks: exercise.requiredChunks,
    chunkHints: exercise.requiredChunks,
    checklistAz: exercise.checklistAz,
    rubric: exercise.rubric,
    models: exercise.models,
    frame: '',
  };
}

export function templateTasks(): WriteTask[] {
  return WRITE_TEMPLATES.map((template) => ({
    id: `${TEMPLATE_PREFIX}${template.id}`,
    kind: 'template' as const,
    titleAz: template.titleAz,
    level: 'A1' as const,
    promptAz: template.whenAz,
    promptEn: template.titleAz,
    minWords: template.minWords,
    maxWords: template.maxWords,
    requiredChunks: [],
    chunkHints: template.chunks,
    checklistAz: template.checklistAz,
    rubric: RUBRIC,
    models: [template.model],
    frame: template.frame,
  }));
}

function freeWrite(exercises: readonly Exercise[]) {
  return exercises.flatMap((exercise) => (exercise.type === 'free-write' ? [exercise] : []));
}

export async function loadUnitTasks(db: NarDb, loader: WriteLoader): Promise<WriteTask[]> {
  const reached = await loadReachedUnits(db, loader);
  return reached.flatMap(({ bundle }) =>
    freeWrite(bundle.exercises)
      .filter((exercise) => bundle.writingTaskIds?.includes(exercise.id) ?? true)
      .map((exercise) => fromExercise(bundle, exercise)),
  );
}

export async function loadStatuses(
  db: NarDb,
  taskIds: readonly string[],
): Promise<Map<string, TaskStatus>> {
  const [drafts, attempts] = await Promise.all([
    db.writingDrafts.bulkGet([...taskIds]),
    db.attempts
      .where('exerciseId')
      .anyOf([...taskIds])
      .toArray(),
  ]);
  const latest = new Map<string, number>();
  for (const attempt of attempts.sort((a, b) => a.ts.localeCompare(b.ts))) {
    latest.set(attempt.exerciseId, Math.round((attempt.partial ?? 0) * 3) + 1);
  }
  return new Map(
    taskIds.map((id, index) => {
      const rating = latest.get(id);
      return [
        id,
        {
          draft: (drafts[index]?.text.trim() ?? '') !== '',
          rating: rating === undefined ? null : (Math.min(4, Math.max(1, rating)) as 1 | 2 | 3 | 4),
        },
      ];
    }),
  );
}

export async function loadTask(loader: WriteLoader, taskId: string): Promise<WriteTask | null> {
  if (taskId.startsWith(TEMPLATE_PREFIX)) {
    return templateTasks().find((task) => task.id === taskId) ?? null;
  }
  const match = /^ex-([a-z0-9]+)-(\d{2})-\d+$/.exec(taskId);
  if (!match) return null;
  const bundle = await loader.unit(`u-${match[1] ?? ''}-${match[2] ?? ''}`);
  const exercise = bundle
    ? freeWrite(bundle.exercises).find((entry) => entry.id === taskId)
    : undefined;
  return bundle && exercise ? fromExercise(bundle, exercise) : null;
}

export async function loadDraft(db: NarDb, taskId: string): Promise<string | null> {
  return (await db.writingDrafts.get(taskId))?.text ?? null;
}

export async function saveDraft(db: NarDb, taskId: string, text: string, now: Date): Promise<void> {
  if (text.trim() === '') {
    await db.writingDrafts.delete(taskId);
    return;
  }
  await db.writingDrafts.put({ taskId, text, updatedAt: now.toISOString() });
}

export const MAX_WRITING_MINUTES = 30;

export async function submitWriting(
  db: NarDb,
  task: WriteTask,
  text: string,
  rating: 1 | 2 | 3 | 4,
  seconds: number,
  now: Date,
): Promise<void> {
  const report = checkWriting(text, {
    minWords: task.minWords,
    maxWords: task.maxWords,
    requiredChunks: task.requiredChunks,
    level: task.level,
  });
  const minutes = Math.min(MAX_WRITING_MINUTES, Math.max(1, Math.round(seconds / 60)));
  const tags = [...new Set(report.findings.map((finding) => finding.tag))];
  const seen = new Set<string>();
  const rows = report.findings.flatMap((finding) => {
    const key = `${finding.id}:${finding.match.toLowerCase()}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [
      {
        tag: finding.tag,
        ts: now.toISOString(),
        exerciseId: task.id,
        given: finding.match,
        expected: finding.hintAz,
        resolved: 0 as const,
      },
    ];
  });
  await db.transaction('rw', [db.attempts, db.errorNotebook], async () => {
    await db.attempts.add({
      exerciseId: task.id,
      type: 'free-write',
      ts: now.toISOString(),
      correct: rating >= 3,
      partial: (rating - 1) / 3,
      given: text.slice(0, 600),
      errorTags: tags,
      ms: minutes * 60_000,
      hintsUsed: 0,
      translationPeeks: 0,
    });
    if (rows.length > 0) await db.errorNotebook.bulkAdd(rows);
  });
  await recordDayActivity(db, {
    now,
    timeZone: localTimeZone(),
    activity: { minutes, strands: { ...emptyStrands(), output: minutes } },
  });
  await recordXp(db, { kind: 'writing', words: wordCount(text) }, `writing:${task.id}`, now, 'day');
  await syncProgress(db, now);
}
