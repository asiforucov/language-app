import { describe, expect, it } from 'vitest';
import { addDays } from '@/engine/dates';
import { realEnglishFor } from './real-english';

const DAYS = Array.from({ length: 40 }, (_, index) => addDays('2026-12-01', index));

function keysOver(level: Parameters<typeof realEnglishFor>[0], themes: ReadonlySet<string>) {
  return new Set(DAYS.map((day) => realEnglishFor(level, day, themes)?.key));
}

describe('the real English idea of the day', () => {
  it('is the same for the same date and covers the whole band when nothing is preferred', () => {
    expect(realEnglishFor('A1', '2026-12-01')).toEqual(realEnglishFor('A1', '2026-12-01'));
    expect(keysOver('A1', new Set())).toEqual(
      new Set(['today.real.song', 'today.real.objects', 'today.real.video']),
    );
  });

  it('keeps to the ideas that fit the learner when at least two of them do', () => {
    expect(keysOver('A1', new Set(['music', 'games']))).toEqual(
      new Set(['today.real.song', 'today.real.video']),
    );
    expect(keysOver('B2', new Set(['film', 'business']))).toEqual(
      new Set(['today.real.podcast', 'today.real.film', 'today.real.article']),
    );
    expect(keysOver('A2', new Set(['film', 'money']))).toEqual(
      new Set(['today.real.series', 'today.real.headline']),
    );
  });

  it('keeps the whole band when a single idea fits, so one idea does not repeat every day', () => {
    expect(keysOver('A1', new Set(['music'])).size).toBe(3);
    expect(keysOver('A1', new Set(['nature'])).size).toBe(3);
  });

  it('follows the level bands and links to the media page only when the idea has a link', () => {
    expect(keysOver('C1', new Set()).has('today.real.podcast')).toBe(true);
    expect(keysOver('B1', new Set()).has('today.real.series')).toBe(true);
    const ideas = DAYS.map((day) => realEnglishFor('A0', day));
    expect(ideas.find((idea) => idea?.key === 'today.real.objects')?.to).toBeNull();
    expect(ideas.find((idea) => idea?.key === 'today.real.song')?.to).toBe('/media?type=song');
  });
});
