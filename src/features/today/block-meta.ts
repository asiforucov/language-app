import {
  BookOpenText,
  Flag,
  Gamepad2,
  Headphones,
  Layers,
  MessageCircle,
  NotebookPen,
  Sunrise,
  Trophy,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { DictKey } from '@/i18n/dictionary';
import type { BlockKind, BlockPayload, InputKind, OutputKind } from '@/engine/session-builder';
import { GAME_COPY, gameInfo } from '../games/game-core';

interface BlockMeta {
  icon: LucideIcon;
  label: DictKey;
  why: DictKey;
}

export const BLOCK_META: Record<BlockKind, BlockMeta> = {
  warmup: { icon: Sunrise, label: 'today.block.warmup', why: 'today.why.warmup' },
  review: { icon: Layers, label: 'today.block.review', why: 'today.why.review' },
  lesson: { icon: BookOpenText, label: 'today.block.lesson', why: 'today.why.lesson' },
  boss: { icon: Trophy, label: 'today.block.boss', why: 'today.why.boss' },
  input: { icon: Headphones, label: 'today.block.input', why: 'today.why.input' },
  output: { icon: MessageCircle, label: 'today.block.output', why: 'today.why.output' },
  game: { icon: Gamepad2, label: 'today.block.game', why: 'today.why.game' },
  fixit: { icon: Wrench, label: 'today.block.fixit', why: 'today.why.fixit' },
  checkpoint: { icon: Flag, label: 'today.block.checkpoint', why: 'today.why.checkpoint' },
  reflection: { icon: NotebookPen, label: 'today.block.reflection', why: 'today.why.reflection' },
};

export const REASON_KEYS: Partial<Record<string, DictKey>> = {
  'first-day': 'today.reason.first-day',
  'catch-up': 'today.reason.catch-up',
  evening: 'today.reason.evening',
  short: 'today.reason.short',
  weekly: 'today.reason.weekly',
};

export interface BlockDetail {
  name: DictKey | null;
  kind: DictKey | null;
  text: string | null;
}

const NONE: BlockDetail = { name: null, kind: null, text: null };

const DRILL_NAMES: Readonly<Record<string, DictKey>> = {
  'ls-dictation': 'labs.dictation.title',
  'ls-numbers': 'labs.numbers.title',
  'ls-pairs': 'labs.pairs.title',
};

const INPUT_KINDS: Record<InputKind, DictKey | null> = {
  story: 'nav.story',
  dialogue: 'nav.listen',
  reading: 'nav.read',
  listening: null,
};

const OUTPUT_KINDS: Record<OutputKind, DictKey | null> = {
  roleplay: 'labs.speak.roleplay',
  writing: 'nav.write',
  'say-it': null,
  'timed-talk': null,
};

const OUTPUT_NAMES: Partial<Record<OutputKind, DictKey>> = {
  'say-it': 'labs.speak.say',
  'timed-talk': 'labs.speak.talk',
};

export function detailOf(payload: BlockPayload): BlockDetail {
  switch (payload.kind) {
    case 'input':
      return {
        name: DRILL_NAMES[payload.item.id] ?? null,
        kind: INPUT_KINDS[payload.item.kind],
        text: null,
      };
    case 'output':
      return {
        name: OUTPUT_NAMES[payload.task.kind] ?? null,
        kind: OUTPUT_KINDS[payload.task.kind],
        text: null,
      };
    case 'game': {
      const game = gameInfo(payload.gameId);
      return { ...NONE, name: game ? GAME_COPY[game.id].title : null };
    }
    case 'checkpoint':
      return { ...NONE, text: payload.level };
    default:
      return NONE;
  }
}
