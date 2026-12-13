import { describe, expect, it } from 'vitest';
import { clipKey, normalizeSpoken } from './clip-key';

describe('clip keys', () => {
  it('ignore spacing, ellipses and curly quotes so every view asks for the same clip', () => {
    expect(normalizeSpoken('  My name   is ... ')).toBe('My name is');
    expect(normalizeSpoken('I’m from Baku')).toBe("I'm from Baku");
    expect(clipKey('My name is ...', 'us')).toBe(clipKey('My name is', 'us'));
    expect(clipKey('I’m ready', 'uk')).toBe(clipKey("I'm ready", 'uk'));
  });

  it('keep case, accent and wording apart', () => {
    const keys = new Set([
      clipKey('Hello', 'us'),
      clipKey('Hello', 'uk'),
      clipKey('hello', 'us'),
      clipKey('Hello!', 'us'),
    ]);
    expect(keys.size).toBe(4);
  });

  it('are short, stable and safe in a file name and a URL', () => {
    const key = clipKey('Good morning!', 'us');
    expect(key).toMatch(/^us-[0-9a-z]{11}$/);
    expect(clipKey('Good morning!', 'us')).toBe(key);
  });

  it('do not collide on a large realistic set of sentences', () => {
    const seen = new Set<string>();
    for (let index = 0; index < 60_000; index += 1) {
      seen.add(clipKey(`Sentence number ${index} about the word w${index % 997}.`, 'us'));
    }
    expect(seen.size).toBe(60_000);
  });
});
