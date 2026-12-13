import { spawnSync } from 'node:child_process';

interface Step {
  name: string;
  args: string[];
}

const e2eArgs = process.env['CI']
  ? ['run', 'test:e2e', '--', '--grep-invert', '@visual']
  : ['run', 'test:e2e', '--', '--grep', '@smoke|@visual'];

const STEPS: Step[] = [
  { name: 'lint', args: ['run', 'lint'] },
  { name: 'typecheck', args: ['run', 'typecheck'] },
  { name: 'fonts', args: ['run', 'check:fonts'] },
  { name: 'contrast', args: ['run', 'check:contrast'] },
  { name: 'unit and component tests', args: ['run', 'test:run'] },
  { name: 'content validation', args: ['run', 'validate:content'] },
  { name: 'audio packs', args: ['run', 'audio:verify'] },
  { name: 'build', args: ['run', 'build'] },
  { name: 'bundle', args: ['run', 'check:bundle'] },
  { name: 'e2e', args: e2eArgs },
];

const only = process.argv.slice(2);
const results: { name: string; seconds: number; ok: boolean }[] = [];

for (const step of STEPS) {
  if (only.length > 0 && !only.includes(step.name)) continue;
  console.log(`\n=== ${step.name} ===`);
  const started = Date.now();
  const outcome = spawnSync('npm', step.args, { stdio: 'inherit', shell: false });
  const ok = outcome.status === 0;
  results.push({ name: step.name, seconds: (Date.now() - started) / 1000, ok });
  if (!ok) break;
}

console.log('\n=== verify summary ===');
for (const result of results) {
  console.log(
    `${result.ok ? 'pass' : 'FAIL'}  ${result.name.padEnd(28)} ${result.seconds.toFixed(1)}s`,
  );
}

const failed = results.some((result) => !result.ok);
const complete = only.length > 0 || results.length === STEPS.length;
if (failed || !complete) process.exit(1);
console.log('verify: green');
