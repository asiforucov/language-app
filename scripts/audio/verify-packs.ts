import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest, type PackManifest } from '@/audio/manifest';
import { collectPlans } from './collect';

const ROOT = process.cwd();
const OUT = join(ROOT, 'public', 'audio');
const BYTES_PER_MS = 6;
const SIZE_TOLERANCE = 0.25;

export interface Problem {
  where: string;
  message: string;
}

export function checkManifest(
  manifest: PackManifest,
  sizeOf: (file: string) => number | null,
): Problem[] {
  const problems: Problem[] = [];
  manifest.packs.forEach((pack, position) => {
    const size = sizeOf(pack.file);
    if (size === null) {
      problems.push({ where: pack.id, message: `file ${pack.file} is missing` });
      return;
    }
    const expected = pack.ms * BYTES_PER_MS;
    if (Math.abs(size - expected) > expected * SIZE_TOLERANCE) {
      problems.push({
        where: pack.id,
        message: `file size ${size} does not fit ${pack.ms} ms (about ${Math.round(expected)} bytes)`,
      });
    }
    for (const [key, entry] of Object.entries(manifest.clips)) {
      if (entry[0] !== position) continue;
      if (entry[1] + entry[2] > pack.ms + 1) {
        problems.push({ where: pack.id, message: `clip ${key} ends after the pack` });
      }
    }
  });
  return problems;
}

export function missingClips(
  manifest: PackManifest,
  plans: readonly { id: string; unit: string; clips: readonly { key: string; text: string }[] }[],
): Problem[] {
  const built = new Set(manifest.packs.map((pack) => pack.unit));
  const problems: Problem[] = [];
  for (const plan of plans) {
    if (!built.has(plan.unit)) continue;
    for (const clip of plan.clips) {
      if (!manifest.clips[clip.key]) {
        problems.push({ where: plan.id, message: `no clip for "${clip.text}"` });
      }
    }
  }
  return problems;
}

function main(): void {
  const path = join(OUT, 'manifest.json');
  if (!existsSync(path)) {
    console.log('audio:verify: no packs built yet, nothing to check');
    return;
  }
  const manifest = parseManifest(JSON.parse(readFileSync(path, 'utf8')));
  if (!manifest) {
    console.error('audio:verify: manifest.json is damaged');
    process.exit(1);
  }
  const { plans } = collectPlans(join(ROOT, 'content'));
  const problems = [
    ...checkManifest(manifest, (file) => {
      const full = join(OUT, file);
      return existsSync(full) ? statSync(full).size : null;
    }),
    ...missingClips(manifest, plans),
  ];
  for (const problem of problems.slice(0, 40))
    console.error(`${problem.where}: ${problem.message}`);
  if (problems.length > 40) console.error(`... and ${problems.length - 40} more`);
  const total = manifest.packs.reduce((sum, pack) => sum + pack.ms, 0);
  console.log(
    `audio:verify: ${manifest.packs.length} packs, ${Object.keys(manifest.clips).length} clips, ${Math.round(total / 60000)} minutes, ${problems.length} problem(s)`,
  );
  if (problems.length > 0) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
