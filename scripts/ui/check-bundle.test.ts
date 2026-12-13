import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENTRY_BUDGET_GZIP, inspectBundle } from './check-bundle';

function fakeDist(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'bundle-'));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}

describe('inspectBundle', () => {
  it('finds the entry chunk and measures its gzip size', () => {
    const report = inspectBundle(
      fakeDist({ 'index-abc.js': 'a'.repeat(10_000), 'today.route-x.js': 'b' }),
    );
    expect(report.entryFile).toBe('index-abc.js');
    expect(report.entryGzip).toBeGreaterThan(0);
    expect(report.entryGzip).toBeLessThan(ENTRY_BUDGET_GZIP);
    expect(report.forbidden).toEqual([]);
  });

  it('flags dev-only chunks that leaked into the build', () => {
    const report = inspectBundle(
      fakeDist({
        'index-abc.js': 'x',
        'fixtures-1.js': 'x',
        'gallery.route-2.js': 'x',
        'focus-demo.route-3.js': 'x',
      }),
    );
    expect(report.forbidden.sort()).toEqual([
      'fixtures-1.js',
      'focus-demo.route-3.js',
      'gallery.route-2.js',
    ]);
  });

  it('reports a missing entry chunk', () => {
    expect(inspectBundle(fakeDist({ 'other.js': 'x' })).entryFile).toBeNull();
  });
});
