import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'scripts', 'tests', 'content', '.github'];
const SCAN_FILES = ['docs/PROGRESS.md', 'docs/DECISIONS.md', 'docs/USER-GUIDE-AZ.md', 'index.html'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.css', '.json', '.md', '.html', '.yml', '.svg']);
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'audio', '.shots']);

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);
const EMOJI = new RegExp('\\p{Extended_Pictographic}|[\\u2713\\u2717\\u2718]|\\uFE0F|\\u20E3', 'u');

export interface HygieneIssue {
  file: string;
  line: number;
  rule: 'em-dash' | 'en-dash' | 'emoji';
}

export function scanText(file: string, text: string): HygieneIssue[] {
  const issues: HygieneIssue[] = [];
  text.split('\n').forEach((line, index) => {
    if (line.includes(EM_DASH)) issues.push({ file, line: index + 1, rule: 'em-dash' });
    if (line.includes(EN_DASH)) issues.push({ file, line: index + 1, rule: 'en-dash' });
    if (EMOJI.test(line)) issues.push({ file, line: index + 1, rule: 'emoji' });
  });
  return issues;
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (EXTENSIONS.has(extname(full))) out.push(full);
  }
}

export function collectFiles(root: string): string[] {
  const files: string[] = [];
  for (const dir of SCAN_DIRS) {
    try {
      walk(join(root, dir), files);
    } catch {
      continue;
    }
  }
  for (const file of SCAN_FILES) {
    try {
      statSync(join(root, file));
      files.push(join(root, file));
    } catch {
      continue;
    }
  }
  return files;
}

export function run(root: string): HygieneIssue[] {
  return collectFiles(root).flatMap((file) =>
    scanText(relative(root, file), readFileSync(file, 'utf8')),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const issues = run(ROOT);
  for (const issue of issues) console.error(`${issue.file}:${issue.line} ${issue.rule}`);
  if (issues.length > 0) {
    console.error(`hygiene: ${issues.length} issue(s)`);
    process.exit(1);
  }
  console.log('hygiene: ok');
}
