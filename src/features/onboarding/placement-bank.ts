import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from '@/lib/zod';
import { placementItemSchema, type PlacementItem } from '@/data/schemas';
import {
  gradePlacement,
  nextItemOf,
  placementStateOf,
  type PlacementResponse,
  type PlacementSession,
} from './onboarding-data';

export function realPlacementBank(): PlacementItem[] {
  return ['a0', 'a1', 'a2'].flatMap((level) =>
    z
      .array(placementItemSchema)
      .parse(
        JSON.parse(
          readFileSync(join(process.cwd(), 'content', 'placement', `${level}.json`), 'utf8'),
        ),
      ),
  );
}

export function playedSession(
  bank: readonly PlacementItem[],
  knowsEverything: boolean,
  seed = 'x',
): PlacementSession {
  const answers: PlacementSession['answers'] = [];
  let state = placementStateOf(answers, bank);
  for (let guard = 0; state && !state.done && guard < 20; guard += 1) {
    const item = nextItemOf(state, bank, seed);
    if (!item) break;
    const exercise = item.exercise;
    const response: PlacementResponse =
      item.section === 'vocab' || item.section === 'pseudo'
        ? { kind: knowsEverything && item.section === 'vocab' ? 'known' : 'unknown' }
        : knowsEverything && 'answer' in exercise && typeof exercise.answer === 'number'
          ? { kind: 'answer', response: { kind: 'choice', index: exercise.answer } }
          : { kind: 'unknown' };
    answers.push({
      itemId: item.id,
      level: item.level,
      section: item.section,
      ...gradePlacement(item, response),
    });
    state = placementStateOf(answers, bank);
  }
  return { seed, answers };
}
