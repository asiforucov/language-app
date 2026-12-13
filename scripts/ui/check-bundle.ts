import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const ENTRY_BUDGET_GZIP = 200 * 1024;
export const FORBIDDEN_CHUNKS = /fixtures|gallery|focus-demo/i;

export interface BundleReport {
  entryGzip: number;
  forbidden: string[];
  entryFile: string | null;
}

export function inspectBundle(assetsDir: string): BundleReport {
  const files = readdirSync(assetsDir).filter((name) => name.endsWith('.js'));
  const entry = files.find((name) => name.startsWith('index-')) ?? null;
  const entryGzip = entry ? gzipSync(readFileSync(join(assetsDir, entry))).length : 0;
  return {
    entryGzip,
    forbidden: files.filter((name) => FORBIDDEN_CHUNKS.test(name)),
    entryFile: entry,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const report = inspectBundle(join(process.cwd(), 'dist', 'assets'));
  const kb = (report.entryGzip / 1024).toFixed(1);
  console.log(
    `entry ${report.entryFile ?? 'missing'}: ${kb} KB gzip (budget ${ENTRY_BUDGET_GZIP / 1024} KB)`,
  );
  let failed = false;
  if (!report.entryFile) {
    console.error('no entry chunk found');
    failed = true;
  }
  if (report.entryGzip > ENTRY_BUDGET_GZIP) {
    console.error('entry chunk is over budget');
    failed = true;
  }
  if (report.forbidden.length > 0) {
    console.error(`dev-only chunks shipped: ${report.forbidden.join(', ')}`);
    failed = true;
  }
  if (failed) process.exit(1);
}
