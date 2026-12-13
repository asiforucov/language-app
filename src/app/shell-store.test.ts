import { describe, expect, it } from 'vitest';
import { dueBadge } from './shell-store';

describe('the review badge', () => {
  it('shows small counts as they are and caps big backlogs so they never look scary', () => {
    expect(dueBadge(0)).toBe('0');
    expect(dueBadge(62)).toBe('62');
    expect(dueBadge(99)).toBe('99');
    expect(dueBadge(100)).toBe('99+');
    expect(dueBadge(2400)).toBe('99+');
  });
});
