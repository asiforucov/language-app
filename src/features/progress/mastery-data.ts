import type { Card, ReviewLogRow } from '@/data/schemas';
import { isKnown, itemMastery } from '@/engine/mastery';
import { createScheduler, retrievability } from '@/engine/srs';
import type { CefrLevel } from '@/engine/taxonomy';

const RECENT = 5;

function ratingsByCard(logs: readonly ReviewLogRow[]): Map<string, boolean[]> {
  const byCard = new Map<string, boolean[]>();
  for (const log of [...logs].sort((a, b) => a.ts.localeCompare(b.ts))) {
    const list = byCard.get(log.cardId) ?? [];
    list.push(log.rating >= 2);
    byCard.set(log.cardId, list);
  }
  return byCard;
}

export interface ItemMastery {
  itemId: string;
  kind: Card['itemKind'];
  level: CefrLevel;
  mastery: number;
  lastSeen: Date | null;
}

export function itemMasteries(
  cards: readonly Card[],
  logs: readonly ReviewLogRow[],
  now: Date,
): ItemMastery[] {
  const scheduler = createScheduler();
  const recent = ratingsByCard(logs);
  const groups = new Map<string, Card[]>();
  for (const card of cards) {
    if (card.itemKind !== 'word' && card.itemKind !== 'chunk') continue;
    groups.set(card.itemId, [...(groups.get(card.itemId) ?? []), card]);
  }
  const result: ItemMastery[] = [];
  for (const [itemId, group] of groups) {
    const reviewed = group.filter((card) => card.fsrs.state !== 0);
    const first = group[0];
    if (!first) continue;
    const seen = reviewed
      .map((card) => card.fsrs.last_review)
      .filter((value): value is string => typeof value === 'string')
      .sort();
    const lastSeen = seen.at(-1);
    const mastery = itemMastery({
      reviewed: reviewed.length > 0,
      retrievability:
        reviewed.length === 0
          ? 0
          : reviewed.reduce((sum, card) => sum + retrievability(card, now, scheduler), 0) /
            reviewed.length,
      stabilityDays:
        reviewed.length === 0
          ? 0
          : reviewed.reduce((sum, card) => sum + card.fsrs.stability, 0) / reviewed.length,
      recent: group.flatMap((card) => recent.get(card.id) ?? []).slice(-RECENT),
    });
    result.push({
      itemId,
      kind: first.itemKind,
      level: first.level,
      mastery,
      lastSeen: lastSeen ? new Date(lastSeen) : null,
    });
  }
  return result;
}

export function knownWords(items: readonly ItemMastery[]): number {
  return items.filter((item) => item.kind === 'word' && isKnown(item.mastery)).length;
}
