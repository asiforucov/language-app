import { describe, expect, it } from 'vitest';
import { scanText } from './hygiene';

const emDash = String.fromCharCode(0x2014);
const enDash = String.fromCharCode(0x2013);
const rocket = String.fromCodePoint(0x1f680);

describe('hygiene scan', () => {
  it('accepts plain text with Azerbaijani letters, IPA and arrows', () => {
    expect(scanText('a.md', 'Əlifba: ə ğ ı İ /θɪŋk/ -> sol')).toEqual([]);
  });

  it('flags em dash, en dash and emoji with line numbers', () => {
    const text = ['ok', `a ${emDash} b`, `1${enDash}2`, `go ${rocket}`].join('\n');
    expect(scanText('a.md', text)).toEqual([
      { file: 'a.md', line: 2, rule: 'em-dash' },
      { file: 'a.md', line: 3, rule: 'en-dash' },
      { file: 'a.md', line: 4, rule: 'emoji' },
    ]);
  });

  it('flags text-style ticks used as icons', () => {
    expect(scanText('a.md', String.fromCharCode(0x2713))).toHaveLength(1);
  });
});
