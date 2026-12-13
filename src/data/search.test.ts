import { describe, expect, it } from 'vitest';
import { buildSearchIndex, type SearchDoc } from './search';

function doc(
  id: string,
  title: string,
  subtitle: string,
  extra: Partial<SearchDoc> = {},
): SearchDoc {
  return { id, kind: 'word', title, subtitle, text: '', to: `/words/${id}`, level: 'A1', ...extra };
}

const docs = [
  doc('w-morning', 'morning', 'səhər', { text: 'Good morning! mornings' }),
  doc('w-teacher', 'teacher', 'müəllim'),
  doc('w-friend', 'friend', 'dost, yoldaş', { text: 'friends friendly' }),
  doc('ch-hello', 'Hello, I am ...', 'Salam, mən ...', { kind: 'chunk' }),
  doc('g-be', 'Olmaq feili', 'am, is, are ilə cümlə qurmaq', { kind: 'grammar' }),
];

describe('searching the index', () => {
  const index = buildSearchIndex(docs);

  it('finds an English word and an Azerbaijani meaning', () => {
    expect(index.search('teacher')[0]?.id).toBe('w-teacher');
    expect(index.search('müəllim')[0]?.id).toBe('w-teacher');
  });

  it('finds Azerbaijani words typed without the special letters', () => {
    expect(index.search('seher')[0]?.id).toBe('w-morning');
    expect(index.search('muellim')[0]?.id).toBe('w-teacher');
    expect(index.search('MÜƏLLİM')[0]?.id).toBe('w-teacher');
  });

  it('matches prefixes and tolerates a small typo in longer words', () => {
    expect(index.search('frie')[0]?.id).toBe('w-friend');
    expect(index.search('techer')[0]?.id).toBe('w-teacher');
  });

  it('puts a title match above a match in the body text', () => {
    const ranked = buildSearchIndex([
      doc('a', 'Other', 'x', { text: 'friend friend' }),
      doc('b', 'friend', 'y'),
    ]).search('friend');
    expect(ranked[0]?.id).toBe('b');
  });

  it('returns the kind, the link and the level and nothing for an empty query', () => {
    const hit = index.search('hello')[0];
    expect(hit).toMatchObject({ kind: 'chunk', to: '/words/ch-hello', level: 'A1' });
    expect(index.search('   ')).toEqual([]);
  });

  it('respects the limit', () => {
    expect(index.search('e', 2).length).toBeLessThanOrEqual(2);
  });
});

describe('speed', () => {
  it('answers in under 50 ms on 10 thousand entries', () => {
    const syllables = ['ba', 'ke', 'to', 'lu', 'mi', 'ra', 'so', 'nu', 'di', 'fa', 'gel', 'han'];
    const word = (n: number) =>
      Array.from({ length: 3 }, (_, i) => syllables[(n * (i + 3) + i * 7) % syllables.length]).join(
        '',
      );
    const many = Array.from({ length: 10_000 }, (_, n) =>
      doc(`w-${n}`, `${word(n)}${n}`, `${word(n + 1)} ${word(n + 2)}`, {
        text: `${word(n + 3)} ${word(n + 4)} ${word(n + 5)} ${word(n + 6)}`,
      }),
    );
    const big = buildSearchIndex(many);
    expect(big.size).toBe(10_000);
    const queries = [
      'bake',
      'tolumi',
      'rasonu',
      'dif',
      'gelha',
      'ke to',
      'lumi',
      'sonu',
      'han',
      'bakel',
    ];
    const timings = queries.map((query) => {
      const started = performance.now();
      big.search(query, 20);
      return performance.now() - started;
    });
    expect(Math.max(...timings)).toBeLessThan(50);
  });
});
