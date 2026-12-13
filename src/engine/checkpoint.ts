import type { Checkpoint } from '@/data/schemas';
import type { Outcome } from './lesson-session';

export const WRITING_MINUTES = 8;
export const SPEAKING_MINUTES_EACH = 3;
export const WRITING_SECTION = 'writing';
export const SPEAKING_SECTION = 'speaking';

export interface SectionScore {
  id: string;
  score: number;
  items: number;
  weight: number;
  auto: boolean;
}

export interface CheckpointResult {
  overall: number;
  sections: SectionScore[];
  passed: boolean;
  weak: string[];
}

function mean(ids: readonly string[], outcomes: ReadonlyMap<string, Outcome>): number {
  if (ids.length === 0) return 0;
  const total = ids.reduce((sum, id) => sum + (outcomes.get(id)?.score ?? 0), 0);
  return total / ids.length;
}

export function scoreCheckpoint(
  checkpoint: Checkpoint,
  outcomes: ReadonlyMap<string, Outcome>,
): CheckpointResult {
  const sections: SectionScore[] = checkpoint.sections.map((section) => ({
    id: section.id,
    score: mean(section.exerciseIds, outcomes),
    items: section.exerciseIds.length,
    weight: section.minutes,
    auto: true,
  }));
  sections.push({
    id: WRITING_SECTION,
    score: mean([checkpoint.writingTask], outcomes),
    items: 1,
    weight: WRITING_MINUTES,
    auto: false,
  });
  if (checkpoint.speakingTasks.length > 0) {
    sections.push({
      id: SPEAKING_SECTION,
      score: mean(checkpoint.speakingTasks, outcomes),
      items: checkpoint.speakingTasks.length,
      weight: SPEAKING_MINUTES_EACH * checkpoint.speakingTasks.length,
      auto: false,
    });
  }
  const weight = sections.reduce((sum, section) => sum + section.weight, 0);
  const overall =
    weight === 0
      ? 0
      : sections.reduce((sum, section) => sum + section.score * section.weight, 0) / weight;
  const { overall: needAll, perSection } = checkpoint.passRule;
  const passed =
    overall >= needAll && sections.every((section) => !section.auto || section.score >= perSection);
  const weak = sections.filter((section) => section.score < needAll).map((section) => section.id);
  return { overall, sections, passed, weak };
}

export function checkpointMinutes(checkpoint: Checkpoint): number {
  const sections = checkpoint.sections.reduce((sum, section) => sum + section.minutes, 0);
  return sections + WRITING_MINUTES + SPEAKING_MINUTES_EACH * checkpoint.speakingTasks.length;
}
