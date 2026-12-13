import { describe, expect, it } from 'vitest';
import { formatBytes, formatLocalDateTime } from './format';

describe('formatBytes', () => {
  it('uses bytes, kilobytes and megabytes with a decimal comma', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1,5 MB');
    expect(formatBytes(250 * 1024 * 1024)).toBe('250 MB');
    expect(formatBytes(2.5 * 1024 * 1024 * 1024)).toBe('2,5 GB');
  });
});

describe('formatLocalDateTime', () => {
  it('writes day, month, year and the local time', () => {
    const date = new Date(2026, 11, 1, 9, 5);
    expect(formatLocalDateTime(date.toISOString())).toBe('01.12.2026 09:05');
  });
});
