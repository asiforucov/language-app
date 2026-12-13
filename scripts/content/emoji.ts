import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Loaded } from './lib/load';

export function collectEmoji(loaded: Loaded): Set<string> {
  const used = new Set<string>();
  for (const { item } of loaded.words) {
    if (item.image?.kind === 'emoji') used.add(item.image.value);
  }
  for (const { item } of loaded.units) {
    for (const exercise of item.exercises) {
      if (exercise.type === 'image-pick') exercise.options.forEach((option) => used.add(option.image));
    }
  }
  return used;
}

export function syncEmoji(used: ReadonlySet<string>, from: string, to: string) {
  mkdirSync(to, { recursive: true });
  let copied = 0;
  let removed = 0;
  for (const value of used) {
    const source = join(from, `${value}.svg`);
    const target = join(to, `${value}.svg`);
    if (existsSync(source) && !existsSync(target)) {
      copyFileSync(source, target);
      copied += 1;
    }
  }
  for (const name of readdirSync(to)) {
    if (name.endsWith('.svg') && !used.has(name.slice(0, -4))) {
      rmSync(join(to, name));
      removed += 1;
    }
  }
  return { copied, removed };
}
