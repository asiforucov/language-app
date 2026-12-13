import type { RuleResult } from './rules';
import type { Issue } from './types';

export interface Summary {
  errors: Issue[];
  warnings: Issue[];
}

export function summarise(issues: readonly Issue[]): Summary {
  return {
    errors: issues.filter((entry) => entry.severity === 'error'),
    warnings: issues.filter((entry) => entry.severity === 'warning'),
  };
}

function line(entry: Issue): string {
  const where = entry.path ? `${entry.file} ${entry.path}` : entry.file;
  return `${entry.severity === 'error' ? 'error' : 'warn '} ${entry.code.padEnd(26)} ${where}: ${entry.message}`;
}

export function formatConsole(issues: readonly Issue[]): string {
  const { errors, warnings } = summarise(issues);
  const lines = [...errors, ...warnings].map(line);
  lines.push(`${errors.length} error(s), ${warnings.length} warning(s)`);
  return lines.join('\n');
}

export function formatMarkdown(result: RuleResult, fileCount: number): string {
  const { errors, warnings } = summarise(result.issues);
  const rows = result.stats.map((stat) => {
    const types = Object.entries(stat.types)
      .map(([type, count]) => `${type} ${count}`)
      .join(', ');
    const story = stat.storyCoverage === undefined ? '-' : `${(stat.storyCoverage * 100).toFixed(1)}%`;
    const dialogues =
      stat.dialogueCoverage.length === 0
        ? '-'
        : stat.dialogueCoverage.map((ratio) => `${(ratio * 100).toFixed(1)}%`).join(', ');
    return `| ${stat.id} | ${stat.words} | ${stat.chunks} | ${stat.exercises} | ${story} | ${dialogues} | ${types} |`;
  });
  return [
    '# Content report',
    '',
    `${fileCount} files, ${errors.length} errors, ${warnings.length} warnings`,
    '',
    '| Unit | Words | Chunks | Exercises | Story coverage | Dialogue coverage | Types |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    '## Errors',
    ...(errors.length === 0 ? ['None'] : errors.map((entry) => `- ${line(entry)}`)),
    '',
    '## Warnings',
    ...(warnings.length === 0 ? ['None'] : warnings.map((entry) => `- ${line(entry)}`)),
    '',
  ].join('\n');
}
