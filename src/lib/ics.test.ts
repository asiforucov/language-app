import { describe, expect, it } from 'vitest';
import { buildIcs, escapeIcsText, foldIcsLine } from './ics';

const NOW = new Date(2026, 11, 1, 9, 30, 0);

describe('buildIcs', () => {
  const text = buildIcs({
    time: '20:05',
    now: NOW,
    title: 'NarEnglish: günün missiyası',
    description: 'Missiyanı aç, və başla.',
    url: 'https://example.test/today',
  });

  it('is a calendar with one daily recurring event at the chosen local time', () => {
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('RRULE:FREQ=DAILY');
    expect(lines).toContain('DTSTART:20261201T200500');
    expect(lines).toContain('UID:narenglish-daily-reminder@narenglish');
    expect(lines.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    expect(text.endsWith('\r\n')).toBe(true);
    expect(text.includes('\n') && !text.replace(/\r\n/g, '').includes('\n')).toBe(true);
  });

  it('keeps the title and escapes what the format reserves', () => {
    expect(text).toContain('SUMMARY:NarEnglish: günün missiyası');
    expect(text).toContain('DESCRIPTION:Missiyanı aç\\, və başla.');
    expect(text).toContain('BEGIN:VALARM');
    expect(text).toContain('TRIGGER:PT0M');
  });

  it('stamps the file in UTC', () => {
    expect(text).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
  });
});

describe('text rules of the format', () => {
  it('escapes backslash, semicolon, comma and newline', () => {
    expect(escapeIcsText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });

  it('folds long lines at 75 bytes and never splits a letter', () => {
    const long = `SUMMARY:${'ə'.repeat(60)}`;
    const folded = foldIcsLine(long);
    expect(folded.length).toBeGreaterThan(1);
    for (const [index, part] of folded.entries()) {
      const body = index === 0 ? part : part.slice(1);
      expect(new TextEncoder().encode(body).length).toBeLessThanOrEqual(index === 0 ? 75 : 74);
      if (index > 0) expect(part.startsWith(' ')).toBe(true);
    }
    expect(folded.map((part, index) => (index === 0 ? part : part.slice(1))).join('')).toBe(long);
  });

  it('leaves a short line alone', () => {
    expect(foldIcsLine('BEGIN:VEVENT')).toEqual(['BEGIN:VEVENT']);
  });
});
