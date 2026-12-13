import { createRng } from './rng';
import { isoWeekKey, type DateKey } from './dates';

export type QuestRule =
  | { kind: 'reviews'; count: number; minAccuracy?: number }
  | { kind: 'lessons'; count: number }
  | { kind: 'chunks-in-roleplay'; count: number }
  | { kind: 'dialogue-other-accent'; count: number }
  | { kind: 'immersion-minutes'; minutes: number }
  | { kind: 'bosses'; count: number }
  | { kind: 'writing'; count: number; task?: string }
  | { kind: 'talks'; count: number }
  | { kind: 'fixit'; count: number }
  | { kind: 'game-rounds'; count: number }
  | { kind: 'new-words'; count: number };

export type ActivityEvent =
  | { type: 'review'; correct: boolean; date: DateKey }
  | { type: 'lesson'; date: DateKey }
  | { type: 'roleplay'; chunks: number; date: DateKey }
  | { type: 'dialogue'; otherAccent: boolean; date: DateKey }
  | { type: 'immersion'; minutes: number; date: DateKey }
  | { type: 'boss'; passed: boolean; date: DateKey }
  | { type: 'writing'; task?: string; date: DateKey }
  | { type: 'talk'; date: DateKey }
  | { type: 'fixit'; date: DateKey }
  | { type: 'game'; date: DateKey }
  | { type: 'new-word'; date: DateKey };

export const UNTRACKED_QUEST_KINDS: readonly QuestRule['kind'][] = [
  'chunks-in-roleplay',
  'dialogue-other-accent',
  'fixit',
];

function whole(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

export function parseQuestRule(raw: unknown): QuestRule | null {
  if (typeof raw !== 'object' || raw === null || !('kind' in raw)) return null;
  const rule = raw as Record<string, unknown>;
  const count = whole(rule['count']);
  switch (rule['kind']) {
    case 'reviews': {
      const min = rule['minAccuracy'];
      if (count === null) return null;
      if (min === undefined) return { kind: 'reviews', count };
      return typeof min === 'number' && min > 0 && min <= 1
        ? { kind: 'reviews', count, minAccuracy: min }
        : null;
    }
    case 'writing': {
      const task = rule['task'];
      if (count === null) return null;
      if (task === undefined) return { kind: 'writing', count };
      return typeof task === 'string' && task !== '' ? { kind: 'writing', count, task } : null;
    }
    case 'immersion-minutes': {
      const minutes = whole(rule['minutes']);
      return minutes === null ? null : { kind: 'immersion-minutes', minutes };
    }
    case 'lessons':
    case 'chunks-in-roleplay':
    case 'dialogue-other-accent':
    case 'bosses':
    case 'talks':
    case 'fixit':
    case 'game-rounds':
    case 'new-words':
      return count === null ? null : { kind: rule['kind'], count };
    default:
      return null;
  }
}

export interface QuestDef {
  id: string;
  cadence: 'daily' | 'weekly';
  rule: QuestRule;
  xp: number;
  freeze?: boolean;
  achievable?: boolean;
}

export interface Period {
  from: DateKey;
  to: DateKey;
}

export interface QuestProgress {
  progress: number;
  target: number;
  done: boolean;
}

function inPeriod(event: ActivityEvent, period: Period): boolean {
  return event.date >= period.from && event.date <= period.to;
}

export function evaluateQuest(
  def: Pick<QuestDef, 'rule'>,
  events: readonly ActivityEvent[],
  period: Period,
): QuestProgress {
  const inside = events.filter((event) => inPeriod(event, period));
  const rule = def.rule;
  const result = (progress: number, target: number, extra = true): QuestProgress => ({
    progress: Math.min(progress, target),
    target,
    done: progress >= target && extra,
  });
  switch (rule.kind) {
    case 'reviews': {
      const reviews = inside.filter((event) => event.type === 'review');
      const right = reviews.filter((event) => event.correct).length;
      const accurate = reviews.length === 0 || right / reviews.length >= (rule.minAccuracy ?? 0);
      return result(reviews.length, rule.count, accurate);
    }
    case 'lessons':
      return result(inside.filter((event) => event.type === 'lesson').length, rule.count);
    case 'chunks-in-roleplay':
      return result(
        inside.reduce((sum, event) => sum + (event.type === 'roleplay' ? event.chunks : 0), 0),
        rule.count,
      );
    case 'dialogue-other-accent':
      return result(
        inside.filter((event) => event.type === 'dialogue' && event.otherAccent).length,
        rule.count,
      );
    case 'immersion-minutes':
      return result(
        inside.reduce((sum, event) => sum + (event.type === 'immersion' ? event.minutes : 0), 0),
        rule.minutes,
      );
    case 'bosses':
      return result(
        inside.filter((event) => event.type === 'boss' && event.passed).length,
        rule.count,
      );
    case 'writing':
      return result(
        inside.filter(
          (event) =>
            event.type === 'writing' && (rule.task === undefined || event.task === rule.task),
        ).length,
        rule.count,
      );
    case 'talks':
      return result(inside.filter((event) => event.type === 'talk').length, rule.count);
    case 'fixit':
      return result(inside.filter((event) => event.type === 'fixit').length, rule.count);
    case 'game-rounds':
      return result(inside.filter((event) => event.type === 'game').length, rule.count);
    case 'new-words':
      return result(inside.filter((event) => event.type === 'new-word').length, rule.count);
  }
}

export function periodKeyFor(cadence: QuestDef['cadence'], date: DateKey): string {
  return cadence === 'daily' ? date : isoWeekKey(date);
}

function pick(
  pool: readonly QuestDef[],
  cadence: QuestDef['cadence'],
  seed: string,
  count: number,
): QuestDef[] {
  const rng = createRng(`${cadence}:${seed}`);
  const candidates = pool.filter((quest) => quest.cadence === cadence);
  const shuffled = rng.shuffle([...candidates].sort((a, b) => a.id.localeCompare(b.id)));
  const chosen: QuestDef[] = [];
  const easy = shuffled.find((quest) => quest.achievable === true);
  if (easy) chosen.push(easy);
  for (const quest of shuffled) {
    if (chosen.length >= count) break;
    if (chosen.some((entry) => entry.id === quest.id || entry.rule.kind === quest.rule.kind))
      continue;
    chosen.push(quest);
  }
  for (const quest of shuffled) {
    if (chosen.length >= count) break;
    if (!chosen.some((entry) => entry.id === quest.id)) chosen.push(quest);
  }
  return chosen.slice(0, count);
}

export function pickDailyQuests(pool: readonly QuestDef[], date: DateKey, count = 3): QuestDef[] {
  return pick(pool, 'daily', date, count);
}

export function pickWeeklyQuests(pool: readonly QuestDef[], date: DateKey, count = 2): QuestDef[] {
  return pick(pool, 'weekly', isoWeekKey(date), count);
}
