import type { cheats } from './dict/cheats';
import type { course } from './dict/course';
import type { credits } from './dict/credits';
import type { errors } from './dict/errors';
import type { extras } from './dict/extras';
import type { games } from './dict/games';
import type { focus } from './dict/focus';
import type { gami } from './dict/gami';
import type { help } from './dict/help';
import type { media } from './dict/media';
import type { offline } from './dict/offline';
import type { passport } from './dict/passport';
import type { reflection } from './dict/reflection';
import type { phrasal } from './dict/phrasal';
import type { settings } from './dict/settings';
import type { toolkits } from './dict/toolkits';
import type { verbs } from './dict/verbs';
import type { stats } from './dict/stats';
import type { labs } from './dict/labs';
import type { lexicon } from './dict/lexicon';
import type { journal } from './dict/journal';
import type { lesson } from './dict/lesson';
import type { onboarding } from './dict/onboarding';
import { shell } from './dict/shell';
import type { today } from './dict/today';
import { ui } from './dict/ui';
import type { words } from './dict/words';
import type { Entry } from './types';

export type DictKey =
  | keyof typeof shell
  | keyof typeof ui
  | keyof typeof lesson
  | keyof typeof today
  | keyof typeof onboarding
  | keyof typeof course
  | keyof typeof words
  | keyof typeof lexicon
  | keyof typeof errors
  | keyof typeof labs
  | keyof typeof games
  | keyof typeof gami
  | keyof typeof media
  | keyof typeof passport
  | keyof typeof toolkits
  | keyof typeof verbs
  | keyof typeof phrasal
  | keyof typeof cheats
  | keyof typeof extras
  | keyof typeof settings
  | keyof typeof offline
  | keyof typeof credits
  | keyof typeof help
  | keyof typeof reflection
  | keyof typeof journal
  | keyof typeof focus
  | keyof typeof stats;

const registry: Record<string, Entry> = { ...shell, ...ui };

export function registerDictionary(entries: Readonly<Record<string, Entry>>): void {
  Object.assign(registry, entries);
}

export function entryFor(key: DictKey): Entry {
  const found = registry[key];
  if (!found) throw new Error(`Missing dictionary entry: ${key}`);
  return found;
}
