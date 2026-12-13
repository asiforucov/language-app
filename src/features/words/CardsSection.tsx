import '@/i18n/dict/words';
import { useState } from 'react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { useDatabase } from '@/data/db-context';
import type { Card } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { localDateKey } from '@/engine/dates';
import type { DictKey } from '@/i18n/dictionary';
import { useT, type TFunction } from '@/i18n/use-t';
import { formatDateAz } from '@/lib/datetime';
import { localTimeZone } from '@/lib/time-zone';
import { loadHistory } from './words-data';

const STATE_KEYS: readonly DictKey[] = [
  'words.state.0',
  'words.state.1',
  'words.state.2',
  'words.state.3',
];
const STATE_TONES: readonly BadgeTone[] = ['neutral', 'saffron', 'leaf', 'brick'];

function dueText(card: Card, now: Date, t: TFunction): string {
  if (card.fsrs.state === 0) return t('words.card.notStarted');
  const due = new Date(card.due);
  if (due.getTime() <= now.getTime()) return t('words.card.dueNow');
  return t('words.card.due', { date: formatDateAz(localDateKey(due, localTimeZone())) });
}

export function CardsSection({ cards }: { cards: readonly Card[] }) {
  const t = useT();
  const { db } = useDatabase();
  const [now] = useState(() => new Date());
  const ids = cards.map((card) => card.id);
  const history = useAsync(() => loadHistory(db, ids), [db, ids.join(',')]);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h3 className="text-small font-medium text-ink-2">{t('words.detail.cards')}</h3>
        {cards.length === 0 ? (
          <p className="text-small text-ink-2">{t('words.detail.noCards')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {cards.map((card) => (
              <li
                key={card.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-s border border-line px-3 py-2"
              >
                <span className="text-small font-medium text-ink">
                  {t(`words.cardKind.${card.cardKind}`)}
                </span>
                <Badge tone={STATE_TONES[card.fsrs.state] ?? 'neutral'}>
                  {t(STATE_KEYS[card.fsrs.state] ?? 'words.state.0')}
                </Badge>
                <span className="text-small text-ink-2">{dueText(card, now, t)}</span>
                {card.fsrs.state !== 0 ? (
                  <span className="tabular text-small text-ink-2">
                    {t('words.card.stability', { days: Math.round(card.fsrs.stability) })}
                    {card.fsrs.lapses > 0
                      ? `, ${t('words.card.lapses', { count: card.fsrs.lapses })}`
                      : ''}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      {cards.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-small font-medium text-ink-2">{t('words.detail.history')}</h3>
          {history.status === 'ready' && history.data.length === 0 ? (
            <p className="text-small text-ink-2">{t('words.detail.historyEmpty')}</p>
          ) : null}
          {history.status === 'ready' && history.data.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {history.data.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 text-small">
                  <span className="tabular text-ink-2">
                    {formatDateAz(localDateKey(new Date(row.ts), localTimeZone()))}
                  </span>
                  <Badge tone={row.rating >= 3 ? 'leaf' : row.rating === 2 ? 'saffron' : 'brick'}>
                    {t(`words.rating.${row.rating}`)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
