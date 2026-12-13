import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { syncProgress } from '@/app/shell-sync';
import { localDateKey } from '@/engine/dates';
import { createItemCards } from '@/engine/srs';
import type { Card } from '@/data/schemas';
import { awardXp, EMPTY_XP_CONTEXT } from '@/engine/xp';
import { localTimeZone } from '@/lib/time-zone';
import { loadLabTexts } from '../labs/lab-data';
import { loadSentences } from '../lexicon/lexicon-data';
import { loadReviewData, type ReviewData } from '../review/review-data';
import { recordDayActivity } from '../today/day-activity';
import { accuracyOf, isRecord, type GameId, type Tally } from './game-core';
import type { KnownInput } from './game-items';

export type GameLoader = Pick<
  ContentLoader,
  'unitSummaries' | 'unit' | 'dialogues' | 'stories' | 'words' | 'chunks' | 'minimalPairs'
>;

export interface GameSetup {
  input: KnownInput;
  data: ReviewData;
  scores: Partial<Record<GameId, number>>;
}

const SCORE_KEY = 'gameScores';

export async function loadScores(db: NarDb): Promise<Partial<Record<GameId, number>>> {
  const value: unknown = (await db.settings.get(SCORE_KEY))?.value;
  if (typeof value !== 'object' || value === null) return {};
  const scores: Partial<Record<GameId, number>> = {};
  for (const [key, score] of Object.entries(value)) {
    if (typeof score === 'number' && Number.isFinite(score)) scores[key as GameId] = score;
  }
  return scores;
}

const PAD_WORDS = 40;

async function padCards(loader: GameLoader, cards: readonly Card[]): Promise<Card[]> {
  const known = cards.filter((card) => card.itemKind === 'word');
  if (known.length >= PAD_WORDS) return [];
  const have = new Set(cards.map((card) => card.itemId));
  const words = (await Promise.all([loader.words('A0'), loader.words('A1')])).flat();
  const now = new Date();
  const extra: Card[] = [];
  for (const word of words) {
    if (known.length + extra.length / 2 >= PAD_WORDS) break;
    const id = `${word.id}#1`;
    if (!have.has(id)) extra.push(...createItemCards(id, 'word', word.cefr, now));
  }
  return extra;
}

export async function loadGameSetup(db: NarDb, loader: GameLoader): Promise<GameSetup> {
  const [stored, customs, texts, scores, sentences] = await Promise.all([
    db.cards.toArray(),
    db.customItems.toArray(),
    loadLabTexts(db, loader, { open: true }),
    loadScores(db),
    loadSentences().catch(() => []),
  ]);
  const cards = [...stored, ...(await padCards(loader, stored))];
  const resolved = await loadReviewData(customs);
  return {
    data: resolved,
    scores,
    input: {
      cards,
      sources: resolved.sources,
      words: resolved.lookup.words,
      chunks: resolved.lookup.chunks,
      texts,
      sentences,
    },
  };
}

const STATS_KEY = 'gameStats';

export interface GameTotals {
  rounds: number;
  answers: number;
  right: number;
}

export async function loadGameStats(db: NarDb): Promise<Partial<Record<GameId, GameTotals>>> {
  const value: unknown = (await db.settings.get(STATS_KEY))?.value;
  if (typeof value !== 'object' || value === null) return {};
  const stats: Partial<Record<GameId, GameTotals>> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { rounds, answers, right } = entry as Record<string, unknown>;
    if (typeof rounds === 'number' && typeof answers === 'number' && typeof right === 'number') {
      stats[key as GameId] = { rounds, answers, right };
    }
  }
  return stats;
}

async function addGameStats(db: NarDb, gameId: GameId, tally: Tally, now: Date): Promise<void> {
  const stats = await loadGameStats(db);
  const before = stats[gameId] ?? { rounds: 0, answers: 0, right: 0 };
  await db.settings.put({
    key: STATS_KEY,
    value: {
      ...stats,
      [gameId]: {
        rounds: before.rounds + 1,
        answers: before.answers + tally.right + tally.wrong,
        right: before.right + tally.right,
      },
    },
    updatedAt: now.toISOString(),
  });
}

export interface GameOutcome {
  record: boolean;
  xp: number;
}

export async function finishGame(
  db: NarDb,
  gameId: GameId,
  tally: Tally,
  seconds: number,
  now: Date,
): Promise<GameOutcome> {
  const timeZone = localTimeZone();
  const date = localDateKey(now, timeZone);
  const scores = await loadScores(db);
  const record = isRecord(tally, scores[gameId]);
  if (record) {
    await db.settings.put({
      key: SCORE_KEY,
      value: { ...scores, [gameId]: tally.score },
      updatedAt: now.toISOString(),
    });
  }
  const answered = tally.right + tally.wrong;
  if (answered > 0) await addGameStats(db, gameId, tally, now);
  let xp = 0;
  if (answered > 0) {
    const source = `game:${gameId}:${date}`;
    const rounds = await db.xpLedger.where('source').equals(source).count();
    const award = awardXp(
      { kind: 'game', gameId, score: accuracyOf(tally) },
      { ...EMPTY_XP_CONTEXT, gameRoundsToday: { [gameId]: rounds } },
    );
    xp = Math.round(award.amount);
    await db.xpLedger.add({ date, ts: now.toISOString(), source, amount: xp });
    const minutes = Math.round((Math.max(1, seconds) / 60) * 100) / 100;
    await recordDayActivity(db, {
      now,
      timeZone,
      activity: { minutes, strands: { input: 0, output: 0, language: 0, fluency: minutes } },
    });
    await syncProgress(db, now);
  }
  return { record, xp };
}
