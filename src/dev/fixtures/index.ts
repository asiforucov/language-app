import type { NarDb } from '@/data/db';
import {
  applyDemoLearner,
  applyMistakesLearner,
  applyProgressLearner,
  seedOnboarded,
} from './demo-learner';

export async function applyFixtureFromUrl(search: string, db: NarDb): Promise<string | null> {
  const name = new URLSearchParams(search).get('fixture');
  if (name === 'demo') {
    await applyDemoLearner(db);
    return name;
  }
  if (name === 'progress') {
    await applyProgressLearner(db);
    return name;
  }
  if (name === 'mistakes') {
    await applyMistakesLearner(db);
    return name;
  }
  if (name === 'onboarded') {
    await seedOnboarded(db, new Date());
    return name;
  }
  return null;
}
