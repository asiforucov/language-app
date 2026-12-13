import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent } from './lib/load';
import { formatConsole, formatMarkdown, summarise } from './lib/report';
import { runRules, type RuleOptions } from './lib/rules';

export function validateContent(root: string, options: RuleOptions = {}) {
  const loaded = loadContent(root);
  const result = runRules(loaded, options);
  const issues = [...loaded.issues, ...result.issues];
  return { loaded, result: { ...result, issues }, issues };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = join(process.cwd(), 'content');
  const { loaded, result, issues } = validateContent(root);
  const reports = join(process.cwd(), 'reports');
  mkdirSync(reports, { recursive: true });
  writeFileSync(join(reports, 'content-report.md'), formatMarkdown(result, loaded.fileCount));
  console.log(formatConsole(issues));
  if (summarise(issues).errors.length > 0) process.exit(1);
}
