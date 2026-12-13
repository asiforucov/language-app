import type { DateKey } from '@/engine/dates';
import { NO_THEMES, preferFitting } from '@/engine/interests';
import { pickByDate } from '@/engine/mission-queues';
import { cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import type { DictKey } from '@/i18n/dictionary';

export interface RealEnglish {
  key: DictKey;
  to: string | null;
}

interface Idea extends RealEnglish {
  themes: readonly string[];
}

const IDEAS_MIN = 2;

const BANDS: readonly (readonly Idea[])[] = [
  [
    { key: 'today.real.song', to: '/media?type=song', themes: ['music'] },
    { key: 'today.real.objects', to: null, themes: ['home', 'daily'] },
    {
      key: 'today.real.video',
      to: '/media?type=youtube-channel',
      themes: ['film', 'games', 'it', 'travel'],
    },
  ],
  [
    {
      key: 'today.real.sixMinute',
      to: '/media?type=podcast',
      themes: ['business', 'it', 'culture', 'study'],
    },
    { key: 'today.real.series', to: '/media?type=series', themes: ['film'] },
    {
      key: 'today.real.headline',
      to: '/media?type=website',
      themes: ['business', 'money', 'culture'],
    },
  ],
  [
    {
      key: 'today.real.podcast',
      to: '/media?type=podcast',
      themes: ['business', 'it', 'culture', 'study'],
    },
    { key: 'today.real.film', to: '/media?type=film', themes: ['film'] },
    {
      key: 'today.real.article',
      to: '/media?type=website',
      themes: ['business', 'it', 'travel', 'food', 'culture'],
    },
  ],
];

export function realEnglishFor(
  level: CefrLevel,
  date: DateKey,
  themes: ReadonlySet<string> = NO_THEMES,
): RealEnglish | null {
  const band = BANDS[Math.floor(cefrIndex(level) / 2)] ?? [];
  const idea = pickByDate(
    preferFitting(band, (entry) => entry.themes, themes, IDEAS_MIN),
    date,
    'real',
  );
  return idea ? { key: idea.key, to: idea.to } : null;
}
