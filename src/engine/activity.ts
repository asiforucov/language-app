import type { SessionItem, SessionState } from './lesson-session';
import type { Strand } from './taxonomy';

export type StrandMinutes = Record<Strand, number>;

export const ANSWER_SECONDS_CAP = 90;

const TEACH_SECONDS: Record<string, number> = {
  'intro-word': 20,
  'intro-chunk': 20,
  'intro-grammar': 60,
  'story-page': 60,
  dialogue: 90,
  note: 15,
};

export function emptyStrands(): StrandMinutes {
  return { input: 0, output: 0, language: 0, fluency: 0 };
}

export function strandOfItem(item: SessionItem): Strand {
  const exercise = item.exercise;
  if (exercise) {
    if (exercise.type === 'timed-talk' || exercise.type === 'shadow') return 'fluency';
    if (exercise.type === 'speak-aloud' || exercise.type === 'free-write') return 'output';
    if (exercise.skill === 'listening' || exercise.skill === 'reading') return 'input';
    if (exercise.skill === 'speaking' || exercise.skill === 'writing') return 'output';
    return 'language';
  }
  const step = item.step;
  if (step.type === 'story-page') return 'input';
  if (step.type === 'dialogue') {
    if (step.mode === 'roleplay') return 'output';
    if (step.mode === 'shadow') return 'fluency';
    return 'input';
  }
  return 'language';
}

export interface SessionActivity {
  minutes: number;
  strands: StrandMinutes;
}

export function sessionActivity(state: SessionState): SessionActivity {
  const strands = emptyStrands();
  const answered = new Set(state.history.map((entry) => entry.key));
  for (const entry of state.history) {
    const item = state.items.find((candidate) => candidate.key === entry.key);
    if (!item) continue;
    strands[strandOfItem(item)] += Math.min(entry.outcome.ms / 1000, ANSWER_SECONDS_CAP);
  }
  state.items.forEach((item, index) => {
    if (index >= state.index || answered.has(item.key) || item.exercise) return;
    strands[strandOfItem(item)] += TEACH_SECONDS[item.step.type] ?? 20;
  });
  const minutes =
    (Object.keys(strands) as Strand[]).reduce((sum, key) => sum + strands[key], 0) / 60;
  const scaled = (Object.keys(strands) as Strand[]).reduce<StrandMinutes>((acc, key) => {
    acc[key] = Math.round((strands[key] / 60) * 100) / 100;
    return acc;
  }, emptyStrands());
  return { minutes: Math.round(minutes * 100) / 100, strands: scaled };
}
