import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Checkpoint, Dialogue, Exercise, Lesson, Story } from '@/data/schemas';
import type { CefrLevel } from '@/engine/taxonomy';
import type { ContentLookup } from '../lesson/lesson-env';
import { loadStored, type StoredLesson } from '../lesson/lesson-persistence';
import { loadReviewData, type ReviewData } from '../review/review-data';

export type CheckpointLoader = Pick<
  ContentLoader,
  'checkpoint' | 'unitSummaries' | 'unit' | 'stories' | 'dialogues' | 'levels'
>;

export interface CheckpointRun {
  level: CefrLevel;
  checkpoint: Checkpoint;
  id: string;
  city: string;
  steps: Lesson['steps'];
  bank: Map<string, Exercise>;
  exercises: Exercise[];
  ctx: ContentLookup;
  data: ReviewData;
  stored: StoredLesson | null;
}

export function checkpointId(level: CefrLevel): string {
  return `cp-${level.toLowerCase()}`;
}

function refOf(exercise: Exercise): string | undefined {
  return 'refId' in exercise && typeof exercise.refId === 'string' ? exercise.refId : undefined;
}

export function buildSteps(
  checkpoint: Checkpoint,
  bank: ReadonlyMap<string, Exercise>,
  stories: ReadonlyMap<string, Story>,
  dialogues: ReadonlyMap<string, Dialogue>,
): Lesson['steps'] {
  const steps: Lesson['steps'] = [];
  const shown = new Set<string>();
  const add = (id: string) => {
    const exercise = bank.get(id);
    if (!exercise) return;
    const ref = refOf(exercise);
    if (ref !== undefined && !shown.has(ref)) {
      const story = stories.get(ref);
      if (story) {
        story.pages.forEach((_, page) => {
          steps.push({ type: 'story-page', storyId: story.id, page });
        });
        shown.add(ref);
      } else if (dialogues.has(ref)) {
        steps.push({ type: 'dialogue', dialogueId: ref, mode: 'listen' });
        shown.add(ref);
      }
    }
    steps.push({ type: 'exercise', exerciseId: id });
  };
  for (const section of checkpoint.sections) section.exerciseIds.forEach(add);
  add(checkpoint.writingTask);
  checkpoint.speakingTasks.forEach(add);
  return steps;
}

export async function loadCheckpointRun(
  db: NarDb,
  loader: CheckpointLoader,
  level: CefrLevel,
): Promise<CheckpointRun | null> {
  const checkpoint = await loader.checkpoint(level);
  if (!checkpoint) return null;
  const [summaries, levels, stories, dialogues, data] = await Promise.all([
    loader.unitSummaries(),
    loader.levels(),
    loader.stories(level),
    loader.dialogues(level),
    loadReviewData([]),
  ]);
  const units = await Promise.all(
    summaries.filter((unit) => unit.level === level).map((unit) => loader.unit(unit.id)),
  );
  const bank = new Map<string, Exercise>();
  for (const unit of units) {
    for (const exercise of unit?.exercises ?? []) bank.set(exercise.id, exercise);
  }
  const storyMap = new Map(stories.map((story) => [story.id, story]));
  const dialogueMap = new Map(dialogues.map((dialogue) => [dialogue.id, dialogue]));
  const id = checkpointId(level);
  const wanted = new Set([
    ...checkpoint.sections.flatMap((section) => section.exerciseIds),
    checkpoint.writingTask,
    ...checkpoint.speakingTasks,
  ]);
  return {
    level,
    checkpoint,
    id,
    city: levels.find((entry) => entry.id === level)?.stamp.cityAz ?? level,
    steps: buildSteps(checkpoint, bank, storyMap, dialogueMap),
    bank,
    exercises: [...wanted].flatMap((exerciseId) => {
      const exercise = bank.get(exerciseId);
      return exercise ? [exercise] : [];
    }),
    ctx: { ...data.lookup, stories, dialogues },
    data,
    stored: await loadStored(db, id),
  };
}
