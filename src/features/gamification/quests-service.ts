import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Quest } from '@/data/schemas';
import { addDays, localDateKey, type DateKey } from '@/engine/dates';
import {
  evaluateQuest,
  parseQuestRule,
  pickDailyQuests,
  pickWeeklyQuests,
  periodKeyFor,
  UNTRACKED_QUEST_KINDS,
  type ActivityEvent,
  type Period,
  type QuestDef,
} from '@/engine/quests';
import { weekStart } from '@/engine/stats';
import { MAX_FREEZES } from '@/engine/streak';
import { localTimeZone } from '@/lib/time-zone';
import { BOSS_PASS } from '../lesson/lesson-persistence';

export type QuestLoader = Pick<ContentLoader, 'quests'>;

export interface QuestView {
  quest: Quest;
  periodKey: string;
  progress: number;
  target: number;
  done: boolean;
  claimed: boolean;
}

export interface QuestBoard {
  daily: QuestView[];
  weekly: QuestView[];
}

function toDef(quest: Quest): QuestDef | null {
  const rule = parseQuestRule(quest.rule);
  if (rule === null || UNTRACKED_QUEST_KINDS.includes(rule.kind)) return null;
  return {
    id: quest.id,
    cadence: quest.cadence,
    rule,
    xp: quest.xp,
    ...(quest.freeze ? { freeze: true } : {}),
    ...(quest.achievable ? { achievable: true } : {}),
  };
}

export async function questEvents(
  db: NarDb,
  from: DateKey,
  to: DateKey,
  timeZone: string,
): Promise<ActivityEvent[]> {
  const low = `${addDays(from, -1)}T00:00:00.000Z`;
  const high = `${addDays(to, 1)}T23:59:59.999Z`;
  const inside = (date: DateKey) => date >= from && date <= to;
  const [logs, attempts, ledger, immersion, units, cards] = await Promise.all([
    db.reviewLogs.where('ts').between(low, high, true, true).toArray(),
    db.attempts.where('ts').between(low, high, true, true).toArray(),
    db.xpLedger.where('date').between(from, to, true, true).toArray(),
    db.immersionLog.where('date').between(from, to, true, true).toArray(),
    db.unitProgress.toArray(),
    db.cards.toArray(),
  ]);
  const events: ActivityEvent[] = [];
  for (const log of logs) {
    const date = localDateKey(new Date(log.ts), timeZone);
    if (inside(date)) events.push({ type: 'review', correct: log.rating >= 2, date });
  }
  for (const attempt of attempts) {
    const date = localDateKey(new Date(attempt.ts), timeZone);
    if (!inside(date)) continue;
    if (attempt.type === 'free-write') {
      events.push({ type: 'writing', task: attempt.exerciseId, date });
    }
    if (attempt.type === 'timed-talk') events.push({ type: 'talk', date });
  }
  for (const row of ledger) {
    if (row.source.startsWith('lesson:')) events.push({ type: 'lesson', date: row.date });
    if (row.source.startsWith('game:')) events.push({ type: 'game', date: row.date });
  }
  for (const row of immersion) {
    events.push({ type: 'immersion', minutes: row.minutes, date: row.date });
  }
  for (const unit of units) {
    if (unit.completedAt === undefined || (unit.bossScore ?? 0) < BOSS_PASS) continue;
    const date = localDateKey(new Date(unit.completedAt), timeZone);
    if (inside(date)) events.push({ type: 'boss', passed: true, date });
  }
  const seen = new Set<string>();
  for (const card of cards) {
    if (card.itemKind !== 'word' || seen.has(card.itemId)) continue;
    const date = localDateKey(new Date(card.createdAt), timeZone);
    if (!inside(date)) continue;
    seen.add(card.itemId);
    events.push({ type: 'new-word', date });
  }
  return events;
}

export async function loadQuestBoard(
  db: NarDb,
  loader: QuestLoader,
  now: Date,
): Promise<QuestBoard> {
  const timeZone = localTimeZone();
  const today = localDateKey(now, timeZone);
  const known = new Map<string, Quest>();
  const pool: QuestDef[] = [];
  for (const quest of await loader.quests()) {
    const def = toDef(quest);
    if (def === null) continue;
    known.set(quest.id, quest);
    pool.push(def);
  }
  if (pool.length === 0) return { daily: [], weekly: [] };
  const first = weekStart(today);
  const events = await questEvents(db, first, today, timeZone);
  const claimed = new Map(
    (await db.quests.toArray()).map((row) => [row.id, row.claimedAt !== undefined]),
  );
  const view = (def: QuestDef, period: Period): QuestView => {
    const periodKey = periodKeyFor(def.cadence, today);
    const progress = evaluateQuest(def, events, period);
    return {
      quest: known.get(def.id) as Quest,
      periodKey,
      progress: progress.progress,
      target: progress.target,
      done: progress.done,
      claimed: claimed.get(`${def.id}:${periodKey}`) === true,
    };
  };
  return {
    daily: pickDailyQuests(pool, today).map((def) => view(def, { from: today, to: today })),
    weekly: pickWeeklyQuests(pool, today).map((def) =>
      view(def, { from: first, to: addDays(first, 6) }),
    ),
  };
}

export async function settleQuests(
  db: NarDb,
  loader: QuestLoader,
  now: Date,
): Promise<QuestView[]> {
  const board = await loadQuestBoard(db, loader, now);
  const date = localDateKey(now, localTimeZone());
  const finished: QuestView[] = [];
  for (const view of [...board.daily, ...board.weekly]) {
    const id = `${view.quest.id}:${view.periodKey}`;
    const claimedAt = view.claimed
      ? ((await db.quests.get(id))?.claimedAt ?? now.toISOString())
      : undefined;
    const claimNow = view.done && !view.claimed;
    await db.quests.put({
      id,
      periodKey: view.periodKey,
      progress: view.progress,
      target: view.target,
      done: view.done,
      ...(claimNow ? { claimedAt: now.toISOString() } : claimedAt ? { claimedAt } : {}),
    });
    if (!claimNow) continue;
    finished.push(view);
    if (view.quest.xp > 0) {
      await db.xpLedger.add({
        date,
        ts: now.toISOString(),
        source: `quest:${id}`,
        amount: view.quest.xp,
      });
    }
    const streak = await db.streak.get('me');
    if (view.quest.freeze && streak) {
      await db.streak.put({ ...streak, freezes: Math.min(MAX_FREEZES, streak.freezes + 1) });
    }
  }
  return finished;
}
