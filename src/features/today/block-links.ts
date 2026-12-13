import type { InputItem, OutputTask } from '@/engine/session-builder';

const DRILL_HREF: Readonly<Record<string, string>> = {
  'ls-dictation': '/practice/listen/dictation?kind=sentence',
  'ls-numbers': '/practice/listen/numbers?kind=price',
  'ls-pairs': '/practice/listen/pairs',
};

export function inputHref(item: InputItem): string {
  switch (item.kind) {
    case 'story':
      return `/lab/read/${item.id}`;
    case 'dialogue':
      return `/practice/listen/episode?kind=${item.id}`;
    case 'reading':
      return '/lab/read';
    case 'listening':
      return DRILL_HREF[item.id] ?? '/lab/listen';
  }
}

export function outputHref(task: OutputTask): string {
  switch (task.kind) {
    case 'roleplay':
      return `/practice/speak/roleplay?kind=${task.id}`;
    case 'say-it':
      return '/practice/speak/say';
    case 'timed-talk':
      return '/practice/speak/talk';
    case 'writing':
      return `/lab/write/${task.id}`;
  }
}
