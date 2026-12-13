import { describe, expect, it } from 'vitest';
import { checkAz } from './az-guard';

describe('checkAz', () => {
  it('accepts natural Azerbaijani with placeholders that stand alone', () => {
    expect(checkAz('Təkrar üçün {count} kart var')).toEqual([]);
    expect(checkAz('Həftə {n}')).toEqual([]);
    expect(checkAz('{n} günlük seriya')).toEqual([]);
    expect(checkAz('Cavab: {a} / {b}')).toEqual([]);
    expect(checkAz('Bu gün 35% hazırdır')).toEqual([]);
  });

  it('rejects a suffix glued to a placeholder', () => {
    expect(checkAz('{n}-ci həftə')).toEqual([{ rule: 'placeholder-suffix', match: '{n}-' }]);
    expect(checkAz('{name}in kartı')[0]?.rule).toBe('placeholder-suffix');
  });

  it('allows a suffix on a fixed written number', () => {
    expect(checkAz('25-dən az')).toEqual([]);
    expect(checkAz('Bu 3-cü dərsdir')).toEqual([]);
  });

  it('rejects Turkish forms and respects the allow list', () => {
    expect(checkAz('Çok yaxşı, lütfen devam et').map((i) => i.match)).toEqual([
      'çok',
      'lütfen',
      'devam',
    ]);
    expect(checkAz('Bugün çox yaxşıdır').map((i) => i.match)).toEqual(['bugün']);
    expect(checkAz('Çok', ['çok'])).toEqual([]);
  });

  it('ignores respelling syllables written with hyphens', () => {
    expect(checkAz('Vurğu ikinci hecadadır: di-VE-lı-pır.')).toEqual([]);
    expect(checkAz('bu ve o').map((i) => i.match)).toEqual(['ve']);
  });

  it('does not flag valid Azerbaijani words that look similar', () => {
    expect(checkAz('Davam et. Hesab açıq. Sual çox. Bu gün və sabah.')).toEqual([]);
  });

  it('does not read an English contraction as a Turkish word', () => {
    expect(checkAz("«I've been there» deməkdir")).toEqual([]);
    expect(checkAz('«I\u2019ve been there» deməkdir')).toEqual([]);
    expect(checkAz("«don't» və «we'll» yazılır")).toEqual([]);
  });

  it('still finds a Turkish word wrapped in apostrophes', () => {
    expect(checkAz("'çok' yazma").map((issue) => issue.match)).toEqual(['çok']);
  });

  it('rejects dashes and Cyrillic letters', () => {
    const em = String.fromCharCode(0x2014);
    const en = String.fromCharCode(0x2013);
    expect(checkAz(`bir ${em} iki`)).toEqual([{ rule: 'dash', match: em }]);
    expect(checkAz(`5${en}7`)).toEqual([{ rule: 'dash', match: en }]);
    expect(checkAz('Привет')).toEqual([{ rule: 'script', match: 'Привет' }]);
  });

  it('accepts the fixed phrase for an ambulance but still flags the Turkish word on its own', () => {
    expect(checkAz('Təcili yardım çağırın.')).toEqual([]);
    expect(checkAz('Mənə yardım et.').map((issue) => issue.match)).toEqual(['yardım']);
  });
});
