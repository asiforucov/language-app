import { cefrIndex, type CefrLevel, type Skill } from './taxonomy';

export const KNOWN_THRESHOLD = 0.8;
const HALF_LIFE_DAYS = 30;
const MIN_RECENCY_WEIGHT = 0.1;

export interface ItemSignals {
  reviewed: boolean;
  retrievability: number;
  stabilityDays: number;
  recent: readonly boolean[];
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function itemMastery(signals: ItemSignals): number {
  if (!signals.reviewed) return 0;
  const stability = clamp01(Math.log(1 + Math.max(0, signals.stabilityDays)) / Math.log(61));
  const lastAttempts = signals.recent.slice(-5);
  const recent =
    lastAttempts.length === 0 ? 0.5 : lastAttempts.filter(Boolean).length / lastAttempts.length;
  return clamp01(0.45 * clamp01(signals.retrievability) + 0.35 * stability + 0.2 * recent);
}

export function isKnown(mastery: number): boolean {
  return mastery >= KNOWN_THRESHOLD;
}

export function wordsKnown(masteries: readonly number[]): number {
  return masteries.filter(isKnown).length;
}

export interface SkillItem {
  skill: Skill;
  level: CefrLevel;
  mastery: number;
  lastSeen: Date;
}

export function recencyWeight(lastSeen: Date, now: Date): number {
  const days = Math.max(0, (now.getTime() - lastSeen.getTime()) / 86_400_000);
  return Math.max(MIN_RECENCY_WEIGHT, 0.5 ** (days / HALF_LIFE_DAYS));
}

export function skillMastery(
  items: readonly SkillItem[],
  now: Date,
): Partial<Record<Skill, number>> {
  const sums = new Map<Skill, { weighted: number; weight: number }>();
  for (const item of items) {
    const weight = recencyWeight(item.lastSeen, now) * (1 + cefrIndex(item.level) * 0.15);
    const entry = sums.get(item.skill) ?? { weighted: 0, weight: 0 };
    entry.weighted += item.mastery * weight;
    entry.weight += weight;
    sums.set(item.skill, entry);
  }
  const result: Partial<Record<Skill, number>> = {};
  for (const [skill, entry] of sums)
    result[skill] = entry.weight === 0 ? 0 : entry.weighted / entry.weight;
  return result;
}

export function overallMastery(skills: Partial<Record<Skill, number>>): number {
  const values = Object.values(skills);
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}
