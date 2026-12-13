import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Exercise } from '@/data/schemas';
import {
  computeCoverage,
  buildFormsIndex,
  splitSentences,
  tokenize,
  wordCount,
} from '@/engine/coverage';
import {
  COVERAGE_MIN,
  CONTENT_PHASE,
  EXERCISE_TYPE_PHASE,
  MAX_CONSECUTIVE_SAME_TYPE,
  MAX_SONG_STRING,
  MIN_EXERCISE_TYPES_PER_UNIT,
  MIN_EXERCISES_PER_UNIT,
  MIN_MNEMONIC_SCORE,
  OUTPUT_TYPES,
  PRODUCTION_TYPES,
  SENTENCE_LIMITS,
} from '@/engine/content-rules';
import { ACHIEVEMENT_GROUPS, ACHIEVEMENT_ICONS, parseRule } from '@/engine/achievements';
import { checkAz } from '@/engine/az-guard';
import { parseQuestRule, UNTRACKED_QUEST_KINDS } from '@/engine/quests';
import { cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { folderLevel, type Entry, type Loaded } from './load';
import { collectStrings, type TextEntry } from './scan';
import { issue, type Issue, type Severity } from './types';

export interface UnitStats {
  id: string;
  words: number;
  chunks: number;
  exercises: number;
  types: Record<string, number>;
  storyCoverage?: number;
  dialogueCoverage: number[];
}

export interface RuleOptions {
  phase?: number;
  imageExists?: (value: string) => boolean;
}

const EMOJI_DIR = join(process.cwd(), 'node_modules', '@twemoji', 'svg');

function defaultImageExists(value: string): boolean {
  return existsSync(join(EMOJI_DIR, `${value}.svg`));
}

export interface RuleResult {
  issues: Issue[];
  stats: UnitStats[];
}

const ISSUE_CAP_PER_RULE = 40;

export function unitPosition(unitId: string): number {
  const match = /^u-(a0|a1|a2|b1|b2|c1)-(\d{2})$/.exec(unitId);
  if (!match) return Number.POSITIVE_INFINITY;
  const level = match[1]?.toUpperCase() as CefrLevel;
  return cefrIndex(level) * 100 + Number(match[2]);
}

function levelEndPosition(level: CefrLevel): number {
  return cefrIndex(level) * 100 + 99;
}

const UNPLACED_POSITION = 99;

function suffixOf(unitId: string): string {
  return unitId.slice(2);
}

export function runRules(loaded: Loaded, options: RuleOptions = {}): RuleResult {
  const issues: Issue[] = [];
  const counts = new Map<string, number>();
  const phase = options.phase ?? CONTENT_PHASE;
  const imageExists = options.imageExists ?? defaultImageExists;

  const add = (severity: Severity, code: string, file: string, message: string, path?: string) => {
    const seen = counts.get(code) ?? 0;
    counts.set(code, seen + 1);
    if (seen < ISSUE_CAP_PER_RULE) issues.push(issue(severity, code, file, message, path));
    else if (seen === ISSUE_CAP_PER_RULE) {
      issues.push(issue('warning', 'report.truncated', file, `Further "${code}" findings are hidden`));
    }
  };

  const wordsById = new Map<string, Entry<Loaded['words'][number]['item']>>();
  const senseIds = new Set<string>();
  const chunksById = new Map<string, Loaded['chunks'][number]>();
  const grammarById = new Map<string, Loaded['grammar'][number]>();
  const unitsById = new Map<string, Loaded['units'][number]>();
  const storiesById = new Map<string, Loaded['stories'][number]>();
  const dialoguesById = new Map<string, Loaded['dialogues'][number]>();
  const readingsById = new Map<string, Loaded['readings'][number]>();
  const resourcesById = new Map<string, Loaded['resources'][number]>();
  const mpById = new Map<string, Loaded['minimalPairs'][number]>();
  const exercisesById = new Map<string, { exercise: Exercise; unitId: string; file: string }>();
  const idOwners = new Map<string, string>();

  const register = (id: string, file: string) => {
    const owner = idOwners.get(id);
    if (owner !== undefined) {
      add('error', 'id.duplicate', file, `Id "${id}" is already used in ${owner}`);
    } else idOwners.set(id, file);
  };

  for (const entry of loaded.words) {
    register(entry.item.id, entry.file);
    wordsById.set(entry.item.id, entry);
    for (const sense of entry.item.senses) {
      senseIds.add(`${entry.item.id}#${sense.n}`);
      for (const example of sense.examples) register(example.id, entry.file);
    }
  }
  for (const entry of loaded.chunks) {
    register(entry.item.id, entry.file);
    chunksById.set(entry.item.id, entry);
    for (const example of entry.item.examples) register(example.id, entry.file);
  }
  for (const entry of loaded.grammar) {
    register(entry.item.id, entry.file);
    grammarById.set(entry.item.id, entry);
  }
  for (const entry of loaded.units) {
    register(entry.item.id, entry.file);
    unitsById.set(entry.item.id, entry);
    for (const lesson of entry.item.lessons) register(lesson.id, entry.file);
    for (const exercise of entry.item.exercises) {
      register(exercise.id, entry.file);
      exercisesById.set(exercise.id, { exercise, unitId: entry.item.id, file: entry.file });
    }
    for (const note of entry.item.notes ?? []) register(note.id, entry.file);
  }
  for (const entry of loaded.stories) {
    register(entry.item.id, entry.file);
    storiesById.set(entry.item.id, entry);
    for (const page of entry.item.pages) for (const p of page.paragraphs) register(p.id, entry.file);
  }
  for (const entry of loaded.dialogues) {
    register(entry.item.id, entry.file);
    dialoguesById.set(entry.item.id, entry);
    for (const line of entry.item.lines) register(line.id, entry.file);
  }
  for (const entry of loaded.readings) {
    register(entry.item.id, entry.file);
    readingsById.set(entry.item.id, entry);
  }
  for (const entry of loaded.resources) {
    register(entry.item.id, entry.file);
    resourcesById.set(entry.item.id, entry);
  }
  for (const entry of loaded.minimalPairs) {
    register(entry.item.id, entry.file);
    mpById.set(entry.item.id, entry);
  }

  const knownItem = (id: string): boolean =>
    senseIds.has(id) ||
    chunksById.has(id) ||
    grammarById.has(id) ||
    mpById.has(id) ||
    wordsById.has(id) ||
    id.startsWith('sound-');
  const knownRef = (id: string): boolean =>
    idOwners.has(id) || senseIds.has(id) || exercisesById.has(id);

  const mustExist = (ok: boolean, file: string, path: string, label: string, id: string) => {
    if (!ok) add('error', 'ref.broken', file, `${label} "${id}" does not exist`, path);
  };

  const planned = new Set(loaded.levels.flatMap((entry) => entry.item.unitIds));
  const levelIds = new Set(loaded.levels.map((entry) => entry.item.id));
  for (const level of ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'] as const) {
    if (loaded.levels.length > 0 && !levelIds.has(level)) {
      add('error', 'levels.missing', 'levels.json', `Level ${level} is missing`);
    }
  }
  for (const entry of loaded.levels) {
    const missing = entry.item.unitIds.filter((id) => !unitsById.has(id));
    if (missing.length > 0) {
      add(
        'warning',
        'unit.planned',
        entry.file,
        `${entry.item.id}: ${entry.item.unitIds.length - missing.length} of ${entry.item.unitIds.length} units authored (${missing[0]} ... ${missing.at(-1)} planned)`,
      );
    }
  }
  if (loaded.levels.length > 0) {
    for (const entry of loaded.units) {
      if (!planned.has(entry.item.id)) {
        add('error', 'unit.not-in-level', entry.file, `Unit ${entry.item.id} is missing from levels.json`);
      }
    }
  }

  const allEarlierExist = (unitId: string): boolean => {
    const position = unitPosition(unitId);
    const earlier = [...planned].filter((id) => unitPosition(id) < position);
    return planned.size > 0 && earlier.every((id) => unitsById.has(id));
  };

  const introducedBy = new Map<string, string>();
  for (const entry of loaded.units) {
    for (const wordId of entry.item.wordIds) {
      const previous = introducedBy.get(wordId);
      if (previous !== undefined && previous !== entry.item.id) {
        add('error', 'word.double-intro', entry.file, `Word "${wordId}" is introduced in ${previous} and ${entry.item.id}`);
      }
      introducedBy.set(wordId, entry.item.id);
    }
  }
  const chunkIntroducedBy = new Map<string, string>();
  for (const entry of loaded.units) {
    for (const chunkId of entry.item.chunkIds) {
      const previous = chunkIntroducedBy.get(chunkId);
      if (previous !== undefined && previous !== entry.item.id) {
        add('error', 'chunk.double-intro', entry.file, `Chunk "${chunkId}" is introduced in ${previous} and ${entry.item.id}`);
      }
      chunkIntroducedBy.set(chunkId, entry.item.id);
    }
  }

  const wordPosition = (wordId: string): number => {
    const unit = wordsById.get(wordId)?.item.introducedIn;
    return unit ? unitPosition(unit) : UNPLACED_POSITION;
  };
  const chunkPosition = (chunkId: string): number => {
    const unit = chunksById.get(chunkId)?.item.introducedIn;
    return unit ? unitPosition(unit) : UNPLACED_POSITION;
  };
  const grammarPosition = (grammarId: string): number => {
    const units = grammarById.get(grammarId)?.item.taughtIn ?? [];
    return units.length === 0 ? UNPLACED_POSITION : Math.min(...units.map(unitPosition));
  };
  const itemPosition = (id: string): number | undefined => {
    if (senseIds.has(id)) return wordPosition(id.split('#')[0] ?? id);
    if (chunksById.has(id)) return chunkPosition(id);
    if (grammarById.has(id)) return grammarPosition(id);
    return undefined;
  };

  for (const entry of loaded.words) {
    const word = entry.item;
    const unit = introducedBy.get(word.id);
    const folder = folderLevel(entry.file);
    if (folder !== undefined && folder !== word.cefr) {
      add('error', 'file.level-mismatch', entry.file, `Word ${word.id} is ${word.cefr} but stored in the ${folder} folder`);
    }
    if (word.introducedIn !== undefined) {
      mustExist(unitsById.has(word.introducedIn), entry.file, `${word.id}.introducedIn`, 'Unit', word.introducedIn);
      if (unit === undefined) {
        add('error', 'word.introduced-unlisted', entry.file, `Word ${word.id} says introducedIn ${word.introducedIn} but that unit does not list it`);
      } else if (unit !== word.introducedIn) {
        add('error', 'word.introduced-mismatch', entry.file, `Word ${word.id} is listed by ${unit} but says introducedIn ${word.introducedIn}`);
      }
    } else if (unit !== undefined) {
      add('error', 'word.introduced-mismatch', entry.file, `Word ${word.id} is listed by ${unit} but has no introducedIn`);
    } else {
      add('warning', 'word.unplaced', entry.file, `Word ${word.id} is not introduced in any unit yet`);
    }
    if (word.mnemonic && word.mnemonic.score < MIN_MNEMONIC_SCORE) {
      add('error', 'mnemonic.score', entry.file, `Word ${word.id} has a mnemonic scored ${word.mnemonic.score}; keep only 7 or more`);
    }
    word.senses.forEach((sense) => {
      if (sense.examples.length < 2) {
        add('warning', 'word.examples', entry.file, `Word ${word.id} sense ${sense.n} has fewer than 2 examples`);
      }
    });
    for (const id of word.confusableWith ?? []) {
      mustExist(wordsById.has(id), entry.file, `${word.id}.confusableWith`, 'Word', id);
    }
    if (word.noteAz !== undefined && word.noteAz.length > 160) {
      add('error', 'word.note-length', entry.file, `Word ${word.id} noteAz is longer than 160 characters`);
    }
    if (['A0', 'A1', 'A2'].includes(word.cefr) && !word.respellAz) {
      add('warning', 'word.respell', entry.file, `Word ${word.id} has no respelling`);
    }
    if (word.image?.kind === 'emoji' && !imageExists(word.image.value)) {
      add('error', 'image.missing', entry.file, `Word ${word.id} uses picture ${word.image.value}, which is not in the Twemoji set`);
    }
    if (
      ['A0', 'A1'].includes(word.cefr) &&
      word.pos === 'noun' &&
      !word.image &&
      word.themes.some((theme) => ['home', 'food', 'nature'].includes(theme))
    ) {
      add('warning', 'word.image', entry.file, `Concrete noun ${word.id} has no image`);
    }
    const unitEntry = unit ? unitsById.get(unit) : undefined;
    if (unitEntry && !word.themes.some((theme) => unitEntry.item.themes.includes(theme))) {
      add('warning', 'word.theme-mismatch', entry.file, `Word ${word.id} themes do not overlap with unit ${unitEntry.item.id}`);
    }
  }

  for (const entry of loaded.chunks) {
    const chunk = entry.item;
    const folder = folderLevel(entry.file);
    if (folder !== undefined && folder !== chunk.cefr) {
      add('error', 'file.level-mismatch', entry.file, `Chunk ${chunk.id} is ${chunk.cefr} but stored in the ${folder} folder`);
    }
    const unit = chunkIntroducedBy.get(chunk.id);
    if (chunk.introducedIn !== undefined) {
      mustExist(unitsById.has(chunk.introducedIn), entry.file, `${chunk.id}.introducedIn`, 'Unit', chunk.introducedIn);
      if (unit !== chunk.introducedIn) {
        add('error', 'chunk.introduced-mismatch', entry.file, `Chunk ${chunk.id} says introducedIn ${chunk.introducedIn} but ${unit ?? 'no unit'} lists it`);
      }
    } else if (unit !== undefined) {
      add('error', 'chunk.introduced-mismatch', entry.file, `Chunk ${chunk.id} is listed by ${unit} but has no introducedIn`);
    }
  }

  for (const entry of loaded.grammar) {
    const grammar = entry.item;
    const folder = folderLevel(entry.file);
    if (folder !== undefined && folder !== grammar.cefr) {
      add('error', 'file.level-mismatch', entry.file, `Grammar ${grammar.id} is ${grammar.cefr} but stored in the ${folder} folder`);
    }
    if (!grammar.id.startsWith(`g-${grammar.cefr.toLowerCase()}-`)) {
      add('error', 'id.convention', entry.file, `Grammar id ${grammar.id} does not match level ${grammar.cefr}`);
    }
    grammar.related?.forEach((id) => {
      mustExist(grammarById.has(id), entry.file, `${grammar.id}.related`, 'Grammar point', id);
    });
    grammar.testYourselfIds.forEach((id) => {
      mustExist(exercisesById.has(id), entry.file, `${grammar.id}.testYourselfIds`, 'Exercise', id);
    });
    grammar.taughtIn.forEach((id) => {
      mustExist(unitsById.has(id), entry.file, `${grammar.id}.taughtIn`, 'Unit', id);
    });
  }

  const checkNumbering = (ids: string[], prefix: string, file: string, label: string) => {
    ids.forEach((id, index) => {
      if (id !== `${prefix}${index + 1}`) {
        add('error', 'id.sequence', file, `${label} id "${id}" should be "${prefix}${index + 1}"`);
      }
    });
  };

  for (const entry of loaded.stories) {
    const story = entry.item;
    const folder = folderLevel(entry.file);
    if (folder !== undefined && folder !== story.level) {
      add('error', 'file.level-mismatch', entry.file, `Story ${story.id} is ${story.level} but stored in the ${folder} folder`);
    }
    if (story.unitId.slice(2) !== story.id.slice(3)) {
      add('error', 'id.convention', entry.file, `Story ${story.id} must belong to unit u-${story.id.slice(3)}`);
    }
    mustExist(unitsById.has(story.unitId), entry.file, `${story.id}.unitId`, 'Unit', story.unitId);
    story.newWordIds.forEach((id) => {
      mustExist(wordsById.has(id), entry.file, `${story.id}.newWordIds`, 'Word', id);
    });
    story.questionIds.forEach((id) => {
      mustExist(exercisesById.has(id), entry.file, `${story.id}.questionIds`, 'Exercise', id);
    });
    checkNumbering(
      story.pages.flatMap((page) => page.paragraphs.map((p) => p.id)),
      `${story.id}-p`,
      entry.file,
      'Paragraph',
    );
  }

  for (const entry of loaded.dialogues) {
    const dialogue = entry.item;
    const folder = folderLevel(entry.file);
    if (folder !== undefined && folder !== dialogue.level) {
      add('error', 'file.level-mismatch', entry.file, `Dialogue ${dialogue.id} is ${dialogue.level} but stored in the ${folder} folder`);
    }
    if (!dialogue.id.startsWith(`dl-${suffixOf(dialogue.unitId)}-`)) {
      add('error', 'id.convention', entry.file, `Dialogue ${dialogue.id} does not match unit ${dialogue.unitId}`);
    }
    mustExist(unitsById.has(dialogue.unitId), entry.file, `${dialogue.id}.unitId`, 'Unit', dialogue.unitId);
    checkNumbering(
      dialogue.lines.map((line) => line.id),
      `${dialogue.id}-l`,
      entry.file,
      'Line',
    );
    dialogue.lines.forEach((line, index) => {
      line.chunkIds?.forEach((id) => {
        mustExist(chunksById.has(id), entry.file, `${dialogue.id}.lines.${index}.chunkIds`, 'Chunk', id);
      });
    });
  }

  for (const entry of loaded.resources) {
    const resource = entry.item;
    if (resource.type === 'song') {
      const long: TextEntry[] = [];
      collectStrings(resource, '', false, long);
      for (const text of long) {
        if (text.value.length > MAX_SONG_STRING) {
          add('error', 'resource.song-long-string', entry.file, `Song ${resource.id} has a string over ${MAX_SONG_STRING} characters at ${text.path}`);
        }
      }
    }
  }

  const lessonExerciseUse = new Set<string>();
  const stats: UnitStats[] = [];

  for (const entry of loaded.units) {
    const unit = entry.item;
    const file = entry.file;
    const suffix = suffixOf(unit.id);
    const folder = folderLevel(file);
    if (file.split('/').at(-1) !== `${unit.id}.json`) {
      add('error', 'file.name-mismatch', file, `Unit ${unit.id} must be stored as ${unit.id}.json`);
    }
    if (folder !== undefined && folder !== unit.level) {
      add('error', 'file.level-mismatch', file, `Unit ${unit.id} is ${unit.level} but stored in the ${folder} folder`);
    }
    if (!unit.id.startsWith(`u-${unit.level.toLowerCase()}-`) || Number(unit.id.slice(-2)) !== unit.order) {
      add('error', 'id.convention', file, `Unit ${unit.id} does not match level ${unit.level} and order ${unit.order}`);
    }
    unit.lessons.forEach((lesson) => {
      if (!lesson.id.startsWith(`l-${suffix}-`)) {
        add('error', 'id.convention', file, `Lesson ${lesson.id} does not belong to unit ${unit.id}`);
      }
    });
    unit.exercises.forEach((exercise) => {
      if (!exercise.id.startsWith(`ex-${suffix}-`)) {
        add('error', 'id.convention', file, `Exercise ${exercise.id} does not belong to unit ${unit.id}`);
      }
      if (cefrIndex(exercise.cefr) > cefrIndex(unit.level)) {
        add('error', 'exercise.level', file, `Exercise ${exercise.id} is ${exercise.cefr}, above the unit level ${unit.level}`);
      }
      const available = EXERCISE_TYPE_PHASE[exercise.type];
      if (available > phase) {
        add('error', 'exercise.type-gated', file, `Exercise ${exercise.id} uses "${exercise.type}", which is not available before phase ${available}`);
      }
    });
    unit.notes?.forEach((note) => {
      if (!note.id.startsWith(`n-${suffix}-`)) {
        add('error', 'id.convention', file, `Note ${note.id} does not belong to unit ${unit.id}`);
      }
    });

    const exerciseIds = new Set(unit.exercises.map((exercise) => exercise.id));
    const noteIds = new Set((unit.notes ?? []).map((note) => note.id));
    unit.wordIds.forEach((id) => {
      mustExist(wordsById.has(id), file, `${unit.id}.wordIds`, 'Word', id);
    });
    unit.chunkIds.forEach((id) => {
      mustExist(chunksById.has(id), file, `${unit.id}.chunkIds`, 'Chunk', id);
    });
    unit.grammarIds.forEach((id) => {
      mustExist(grammarById.has(id), file, `${unit.id}.grammarIds`, 'Grammar point', id);
      const taught = grammarById.get(id)?.item.taughtIn ?? [];
      if (grammarById.has(id) && !taught.includes(unit.id)) {
        add('error', 'grammar.taught-mismatch', file, `Grammar ${id} is listed by ${unit.id} but its taughtIn does not include it`);
      }
    });
    if (unit.storyId !== undefined) {
      mustExist(storiesById.has(unit.storyId), file, `${unit.id}.storyId`, 'Story', unit.storyId);
    }
    unit.dialogueIds.forEach((id) => {
      mustExist(dialoguesById.has(id), file, `${unit.id}.dialogueIds`, 'Dialogue', id);
    });
    unit.mediaIds.forEach((id) => {
      mustExist(resourcesById.has(id), file, `${unit.id}.mediaIds`, 'Resource', id);
    });
    unit.bossExerciseIds.forEach((id) => {
      mustExist(exerciseIds.has(id), file, `${unit.id}.bossExerciseIds`, 'Exercise', id);
    });
    unit.writingTaskIds?.forEach((id) => {
      const target = unit.exercises.find((exercise) => exercise.id === id);
      mustExist(target !== undefined, file, `${unit.id}.writingTaskIds`, 'Exercise', id);
      if (target && target.type !== 'free-write') {
        add('error', 'unit.task-type', file, `Writing task ${id} must be a free-write exercise`);
      }
    });
    unit.speakingTaskIds?.forEach((id) => {
      const target = unit.exercises.find((exercise) => exercise.id === id);
      mustExist(target !== undefined, file, `${unit.id}.speakingTaskIds`, 'Exercise', id);
      if (target && !['speak-aloud', 'timed-talk', 'shadow'].includes(target.type)) {
        add('error', 'unit.task-type', file, `Speaking task ${id} must be speak-aloud, timed-talk or shadow`);
      }
    });

    const taughtWordIds = new Set<string>();
    unit.lessons.forEach((lesson, lessonIndex) => {
      let run = 0;
      let runType = '';
      lesson.steps.forEach((step, stepIndex) => {
        const where = `${lesson.id}.steps.${stepIndex}`;
        if (step.type === 'exercise') {
          mustExist(exerciseIds.has(step.exerciseId), file, where, 'Exercise', step.exerciseId);
          lessonExerciseUse.add(step.exerciseId);
          const type = unit.exercises.find((exercise) => exercise.id === step.exerciseId)?.type ?? '';
          run = type === runType ? run + 1 : 1;
          runType = type;
          if (run > MAX_CONSECUTIVE_SAME_TYPE) {
            add('error', 'lesson.consecutive-type', file, `Lesson ${lesson.id} has more than ${MAX_CONSECUTIVE_SAME_TYPE} consecutive "${type}" exercises`, where);
          }
          return;
        }
        run = 0;
        runType = '';
        if (step.type === 'intro-word') {
          mustExist(senseIds.has(step.itemId), file, where, 'Word sense', step.itemId);
          taughtWordIds.add(step.itemId.split('#')[0] ?? step.itemId);
        } else if (step.type === 'intro-chunk') {
          mustExist(chunksById.has(step.itemId), file, where, 'Chunk', step.itemId);
        } else if (step.type === 'intro-grammar') {
          mustExist(grammarById.has(step.grammarId), file, where, 'Grammar point', step.grammarId);
        } else if (step.type === 'story-page') {
          const story = storiesById.get(step.storyId);
          mustExist(story !== undefined, file, where, 'Story', step.storyId);
          if (story && step.page >= story.item.pages.length) {
            add('error', 'ref.broken', file, `Story ${step.storyId} has no page ${step.page}`, where);
          }
        } else if (step.type === 'dialogue') {
          mustExist(dialoguesById.has(step.dialogueId), file, where, 'Dialogue', step.dialogueId);
        } else {
          mustExist(noteIds.has(step.noteId), file, where, 'Note', step.noteId);
        }
      });
      if (lessonIndex === unit.lessons.length - 1 && lesson.kind === 'boss') {
        const unusedBoss = unit.bossExerciseIds.filter(
          (id) => !lesson.steps.some((step) => step.type === 'exercise' && step.exerciseId === id),
        );
        if (unusedBoss.length > 0) {
          add('warning', 'lesson.boss-mismatch', file, `Boss lesson does not use ${unusedBoss.join(', ')}`);
        }
      }
    });
    for (const wordId of unit.wordIds) {
      if (!taughtWordIds.has(wordId)) {
        add('warning', 'unit.word-not-taught', file, `Word ${wordId} is listed but no lesson has an intro-word step for it`);
      }
    }
    for (const exercise of unit.exercises) {
      if (!lessonExerciseUse.has(exercise.id)) {
        add('warning', 'exercise.unused', file, `Exercise ${exercise.id} is not used by any lesson step`);
      }
    }

    const unitPos = unitPosition(unit.id);
    for (const exercise of unit.exercises) {
      if (exercise.type === 'image-pick') {
        exercise.options.forEach((option, index) => {
          if (!imageExists(option.image)) {
            add('error', 'image.missing', file, `Exercise ${exercise.id} option ${index} uses picture ${option.image}, which is not in the Twemoji set`, `${exercise.id}.options`);
          }
        });
      }
      for (const target of exercise.targets) {
        if (!knownItem(target)) {
          add('error', 'ref.broken', file, `Exercise ${exercise.id} targets "${target}", which does not exist`, `${exercise.id}.targets`);
          continue;
        }
        const position = itemPosition(target);
        if (position === undefined) continue;
        const unplaced = position === UNPLACED_POSITION;
        const tooLate = unplaced ? unit.level === 'A0' : position > unitPos;
        if (tooLate) {
          add('error', 'exercise.target-before-intro', file, `Exercise ${exercise.id} targets "${target}" before it is introduced`, `${exercise.id}.targets`);
        }
      }
      checkExerciseRefs(exercise, file);
    }

    const types: Record<string, number> = {};
    for (const exercise of unit.exercises) types[exercise.type] = (types[exercise.type] ?? 0) + 1;
    const typeCount = Object.keys(types).length;
    if (unit.exercises.length < MIN_EXERCISES_PER_UNIT) {
      add('error', 'unit.exercise-count', file, `Unit ${unit.id} has ${unit.exercises.length} exercises; at least ${MIN_EXERCISES_PER_UNIT} are required`);
    }
    if (typeCount < MIN_EXERCISE_TYPES_PER_UNIT) {
      add('error', 'unit.type-variety', file, `Unit ${unit.id} uses ${typeCount} exercise types; at least ${MIN_EXERCISE_TYPES_PER_UNIT} are required`);
    }
    const listening = unit.exercises.filter((exercise) => exercise.skill === 'listening').length;
    const production = unit.exercises.filter((exercise) => PRODUCTION_TYPES.includes(exercise.type)).length;
    const output = unit.exercises.filter((exercise) => OUTPUT_TYPES.includes(exercise.type)).length;
    if (listening < 3) add('warning', 'unit.composition', file, `Unit ${unit.id} has ${listening} listening exercises (3 recommended)`);
    if (production < 3) add('warning', 'unit.composition', file, `Unit ${unit.id} has ${production} production exercises (3 recommended)`);
    if (output < 2) add('warning', 'unit.composition', file, `Unit ${unit.id} has ${output} output exercises (2 recommended)`);
    if (unit.chunkIds.length < 8 || unit.chunkIds.length > 20) {
      add('warning', 'unit.chunk-count', file, `Unit ${unit.id} has ${unit.chunkIds.length} chunks (8 to 20 recommended)`);
    }
    const repeated = new Map<string, number>();
    for (const exercise of unit.exercises) {
      const options = 'options' in exercise && Array.isArray(exercise.options) ? exercise.options : [];
      if (options.length > 0 && typeof options[0] === 'string') {
        const key = [...(options as string[])].sort().join('|');
        repeated.set(key, (repeated.get(key) ?? 0) + 1);
      }
    }
    for (const [key, count] of repeated) {
      if (count > 2) add('warning', 'exercise.distractors', file, `The option set "${key}" is reused ${count} times in ${unit.id}`);
    }
    stats.push({
      id: unit.id,
      words: unit.wordIds.length,
      chunks: unit.chunkIds.length,
      exercises: unit.exercises.length,
      types,
      dialogueCoverage: [],
    });
  }

  function checkExerciseRefs(exercise: Exercise, file: string): void {
    if (exercise.type === 'true-false') {
      mustExist(knownRef(exercise.refId), file, `${exercise.id}.refId`, 'Reference', exercise.refId);
    } else if (exercise.type === 'speak-aloud') {
      exercise.chunkIds?.forEach((id) => {
        mustExist(chunksById.has(id), file, `${exercise.id}.chunkIds`, 'Chunk', id);
      });
    } else if (exercise.type === 'timed-talk') {
      exercise.chunkIds.forEach((id) => {
        mustExist(chunksById.has(id), file, `${exercise.id}.chunkIds`, 'Chunk', id);
      });
    } else if (exercise.type === 'shadow') {
      exercise.lineIds.forEach((id) => {
        mustExist(idOwners.has(id), file, `${exercise.id}.lineIds`, 'Dialogue line', id);
      });
    }
  }

  const formsIndex = buildFormsIndex(loaded.words.map((entry) => entry.item));
  const properNames = new Set(loaded.properNames);
  const knownAt = (position: number): Set<string> => {
    const known = new Set<string>(properNames);
    for (const group of loaded.functionWords) {
      if (unitPosition(group.unitId) <= position) group.words.forEach((word) => known.add(word.toLowerCase()));
    }
    for (const entry of loaded.words) {
      const unit = entry.item.introducedIn;
      if ((unit ? unitPosition(unit) : UNPLACED_POSITION) <= position) {
        tokenize(entry.item.lemma).forEach((token) => known.add(token));
      }
    }
    for (const entry of loaded.chunks) {
      const unit = entry.item.introducedIn;
      if ((unit ? unitPosition(unit) : UNPLACED_POSITION) <= position) {
        tokenize(entry.item.text).forEach((token) => known.add(token));
      }
    }
    return known;
  };

  const reportCoverage = (
    kind: 'story' | 'dialogue' | 'reading',
    id: string,
    file: string,
    text: string,
    position: number,
    strict: boolean,
  ): number => {
    const result = computeCoverage(text, knownAt(position), formsIndex);
    const minimum = COVERAGE_MIN[kind];
    if (result.ratio < minimum) {
      add(
        strict ? 'error' : 'warning',
        `coverage.${kind}`,
        file,
        `${kind} ${id} covers ${(result.ratio * 100).toFixed(1)}% known words (minimum ${minimum * 100}%); unknown: ${result.unknown.slice(0, 12).join(', ')}`,
      );
    }
    return result.ratio;
  };

  for (const entry of loaded.stories) {
    const story = entry.item;
    const text = story.pages
      .flatMap((page) => [
        ...page.paragraphs.map((p) => p.en),
        ...(page.choice ? [page.choice.promptEn, ...page.choice.options.map((o) => o.en)] : []),
      ])
      .join(' ');
    const ratio = reportCoverage('story', story.id, entry.file, text, unitPosition(story.unitId), allEarlierExist(story.unitId));
    const stat = stats.find((candidate) => candidate.id === story.unitId);
    if (stat) stat.storyCoverage = ratio;
  }
  for (const entry of loaded.dialogues) {
    const dialogue = entry.item;
    const ratio = reportCoverage(
      'dialogue',
      dialogue.id,
      entry.file,
      dialogue.lines.map((line) => line.en).join(' '),
      unitPosition(dialogue.unitId),
      allEarlierExist(dialogue.unitId),
    );
    stats.find((candidate) => candidate.id === dialogue.unitId)?.dialogueCoverage.push(ratio);
  }
  for (const entry of loaded.readings) {
    const reading = entry.item;
    const levelUnits = [...planned].filter((id) => id.startsWith(`u-${reading.level.toLowerCase()}-`));
    const strict = levelUnits.length > 0 && levelUnits.every((id) => unitsById.has(id));
    reportCoverage(
      'reading',
      reading.id,
      entry.file,
      reading.paragraphs.map((p) => p.en).join(' '),
      levelEndPosition(reading.level),
      strict,
    );
  }

  const PLACEMENT_SHAPE = {
    vocab: 'true-false',
    pseudo: 'true-false',
    grammar: 'cloze-choice',
    reading: 'mcq-meaning',
    listening: 'listen-pick',
  } as const;
  const PLACEMENT_MIN = { vocab: 6, pseudo: 3, grammar: 5, reading: 3, listening: 3 } as const;
  const placementCounts = new Map<string, number>();
  for (const entry of loaded.placement) {
    const { item } = entry;
    register(item.id, entry.file);
    const exercise = item.exercise;
    if (exercise.id !== item.id) {
      add('error', 'placement.id', entry.file, `${item.id}: the exercise id must equal the item id`);
    }
    if (!item.id.startsWith(`pl-${item.level.toLowerCase()}-`)) {
      add('error', 'placement.id', entry.file, `${item.id}: expected the prefix pl-${item.level.toLowerCase()}-`);
    }
    if (exercise.cefr !== item.level) {
      add('error', 'placement.level', entry.file, `${item.id}: the exercise level ${exercise.cefr} differs from ${item.level}`);
    }
    if (exercise.type !== PLACEMENT_SHAPE[item.section]) {
      add('error', 'placement.shape', entry.file, `${item.id}: a ${item.section} item must be a ${PLACEMENT_SHAPE[item.section]} exercise, not ${exercise.type}`);
    }
    if (exercise.type === 'true-false') {
      if (item.section === 'vocab' && !exercise.answer) {
        add('error', 'placement.answer', entry.file, `${item.id}: a real word must have answer true`);
      }
      if (item.section === 'pseudo' && exercise.answer) {
        add('error', 'placement.answer', entry.file, `${item.id}: a made-up word must have answer false`);
      }
    }
    if (item.level === 'B1' || item.level === 'B2' || item.level === 'C1') {
      add('warning', 'placement.level-unused', entry.file, `${item.id}: the placement test stops at A2, this item is never asked`);
    }
    const key = `${item.level}/${item.section}`;
    placementCounts.set(key, (placementCounts.get(key) ?? 0) + 1);
  }
  if (loaded.placement.length > 0) {
    for (const level of ['A0', 'A1', 'A2'] as const) {
      for (const [section, minimum] of Object.entries(PLACEMENT_MIN)) {
        const have = placementCounts.get(`${level}/${section}`) ?? 0;
        if (have < minimum) {
          add('warning', 'placement.coverage', 'placement', `${level} has ${have} ${section} items, at least ${minimum} are wanted`);
        }
      }
    }
  }

  const sentenceChecks: { file: string; id: string; level: CefrLevel; text: string }[] = [];
  for (const entry of loaded.placement) {
    const exercise = entry.item.exercise;
    if (exercise.type === 'mcq-meaning') {
      sentenceChecks.push({ file: entry.file, id: entry.item.id, level: entry.item.level, text: exercise.stem.en });
    }
    if (exercise.type === 'listen-pick') {
      sentenceChecks.push({ file: entry.file, id: entry.item.id, level: entry.item.level, text: exercise.audioText });
    }
  }
  for (const entry of loaded.words) {
    for (const sense of entry.item.senses) {
      for (const example of sense.examples) {
        sentenceChecks.push({ file: entry.file, id: example.id, level: example.cefr ?? entry.item.cefr, text: example.en });
      }
    }
  }
  for (const entry of loaded.chunks) {
    sentenceChecks.push({ file: entry.file, id: entry.item.id, level: entry.item.cefr, text: entry.item.text });
    for (const example of entry.item.examples) {
      sentenceChecks.push({ file: entry.file, id: example.id, level: example.cefr ?? entry.item.cefr, text: example.en });
    }
  }
  for (const entry of loaded.stories) {
    for (const page of entry.item.pages) {
      for (const p of page.paragraphs) sentenceChecks.push({ file: entry.file, id: p.id, level: entry.item.level, text: p.en });
    }
  }
  for (const entry of loaded.dialogues) {
    for (const line of entry.item.lines) {
      sentenceChecks.push({ file: entry.file, id: line.id, level: entry.item.level, text: line.en });
    }
  }
  for (const entry of loaded.readings) {
    for (const p of entry.item.paragraphs) {
      sentenceChecks.push({ file: entry.file, id: `${entry.item.id}/${p.id}`, level: entry.item.level, text: p.en });
    }
  }
  for (const entry of loaded.toolkits) {
    for (const section of entry.item.sections) {
      for (const phrase of section.phrases) {
        sentenceChecks.push({ file: entry.file, id: phrase.id, level: phrase.level, text: phrase.en });
      }
    }
  }
  for (const entry of loaded.irregularVerbs) {
    sentenceChecks.push({ file: entry.file, id: entry.item.id, level: entry.item.level, text: entry.item.example.en });
  }
  for (const entry of loaded.phrasalVerbs) {
    sentenceChecks.push({ file: entry.file, id: entry.item.id, level: entry.item.level, text: entry.item.example.en });
  }
  for (const entry of loaded.facts) {
    if (entry.item.en) {
      sentenceChecks.push({ file: entry.file, id: entry.item.id, level: entry.item.level, text: entry.item.en });
    }
  }
  for (const check of sentenceChecks) {
    const limit = SENTENCE_LIMITS[check.level];
    for (const sentence of splitSentences(check.text)) {
      const words = wordCount(sentence);
      if (words > limit.hard) {
        add('error', 'sentence.too-long', check.file, `${check.id}: ${words} words at ${check.level} (hard limit ${limit.hard}): "${sentence}"`);
      } else if (words > limit.soft) {
        add('warning', 'sentence.long', check.file, `${check.id}: ${words} words at ${check.level} (soft limit ${limit.soft})`);
      }
    }
  }

  const textSources: { file: string; value: unknown }[] = [
    ...loaded.words.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.chunks.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.grammar.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.units.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.stories.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.dialogues.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.readings.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.resources.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.levels.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.placement.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.achievements.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.quests.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.toolkits.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.irregularVerbs.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.phrasalVerbs.map((entry) => ({ file: entry.file, value: entry.item })),
    ...loaded.facts.map((entry) => ({ file: entry.file, value: entry.item })),
  ];
  for (const source of textSources) {
    const strings: TextEntry[] = [];
    collectStrings(source.value, '', false, strings);
    for (const entry of strings) {
      if (!entry.az) {
        for (const problem of checkAz(entry.value).filter((p) => p.rule === 'dash')) {
          add('error', 'text.dash', source.file, `Dash character in text at ${entry.path}`, problem.match);
        }
        continue;
      }
      for (const problem of checkAz(entry.value)) {
        if (problem.rule === 'turkish-form') add('error', 'az.turkish', source.file, `Turkish form "${problem.match}" at ${entry.path}`);
        else if (problem.rule === 'script') add('error', 'az.cyrillic', source.file, `Cyrillic text at ${entry.path}`);
        else if (problem.rule === 'dash') add('error', 'text.dash', source.file, `Dash character in Azerbaijani text at ${entry.path}`);
      }
      if (entry.value.length >= 100 && !entry.value.includes('ə') && !entry.value.includes('Ə')) {
        add('warning', 'az.no-az-letters', source.file, `Long Azerbaijani string without the letter ə at ${entry.path}: possible Turkish or English slip`);
      }
    }
  }

  const translationPairs: { file: string; id: string; en: string; az: string }[] = [];
  for (const entry of loaded.stories) {
    for (const page of entry.item.pages) {
      for (const p of page.paragraphs) translationPairs.push({ file: entry.file, id: p.id, en: p.en, az: p.az });
    }
  }
  for (const entry of loaded.dialogues) {
    for (const line of entry.item.lines) translationPairs.push({ file: entry.file, id: line.id, en: line.en, az: line.az });
  }
  for (const pair of translationPairs) {
    if (pair.en.trim().toLowerCase() === pair.az.trim().toLowerCase()) {
      add('warning', 'translation.identical', pair.file, `${pair.id}: the Azerbaijani text is identical to the English text`);
    }
  }

  const achievementIds = new Set<string>();
  const achievementTitles = new Set<string>();
  for (const entry of loaded.achievements) {
    const item = entry.item;
    if (achievementIds.has(item.id)) add('error', 'id.duplicate', entry.file, `Achievement id "${item.id}" is used twice`);
    achievementIds.add(item.id);
    if (achievementTitles.has(item.titleAz)) {
      add('warning', 'achievement.title', entry.file, `Two achievements are called "${item.titleAz}"`);
    }
    achievementTitles.add(item.titleAz);
    if (parseRule(item.rule) === null) {
      add('error', 'achievement.rule', entry.file, `Achievement ${item.id} has an unknown or malformed rule`);
    }
    if (!(ACHIEVEMENT_GROUPS as readonly string[]).includes(item.group)) {
      add('error', 'achievement.group', entry.file, `Achievement ${item.id} has the unknown group "${item.group}"`);
    }
    if (!(ACHIEVEMENT_ICONS as readonly string[]).includes(item.icon)) {
      add('error', 'achievement.icon', entry.file, `Achievement ${item.id} has the unknown icon "${item.icon}"`);
    }
  }
  if (loaded.achievements.length > 0 && loaded.achievements.length < 40) {
    add('warning', 'achievement.count', 'achievements.json', `Only ${loaded.achievements.length} achievements; the spec asks for at least 40`);
  }

  const questIds = new Set<string>();
  for (const entry of loaded.quests) {
    const item = entry.item;
    if (questIds.has(item.id)) add('error', 'id.duplicate', entry.file, `Quest id "${item.id}" is used twice`);
    questIds.add(item.id);
    const rule = parseQuestRule(item.rule);
    if (rule === null) {
      add('error', 'quest.rule', entry.file, `Quest ${item.id} has an unknown or malformed rule`);
    } else if (UNTRACKED_QUEST_KINDS.includes(rule.kind)) {
      add('error', 'quest.untracked', entry.file, `Quest ${item.id} uses "${rule.kind}", which the app does not record yet`);
    }
  }
  if (loaded.quests.length > 0) {
    const daily = loaded.quests.filter((entry) => entry.item.cadence === 'daily');
    const weekly = loaded.quests.filter((entry) => entry.item.cadence === 'weekly');
    if (daily.length < 6) add('warning', 'quest.count', 'quests.json', `Only ${daily.length} daily quests; the picker needs at least 6`);
    if (weekly.length < 4) add('warning', 'quest.count', 'quests.json', `Only ${weekly.length} weekly quests; the picker needs at least 4`);
    if (daily.filter((entry) => entry.item.achievable === true).length < 3) {
      add('warning', 'quest.achievable', 'quests.json', 'Fewer than 3 daily quests are marked achievable');
    }
  }

  for (const entry of loaded.toolkits) {
    const toolkit = entry.item;
    register(toolkit.id, entry.file);
    for (const section of toolkit.sections) {
      register(section.id, entry.file);
      if (!section.id.startsWith(`${toolkit.id}-`)) {
        add('error', 'toolkit.id', entry.file, `Section ${section.id} must start with ${toolkit.id}-`);
      }
      if (section.phrases.length > 16) {
        add('warning', 'toolkit.long', entry.file, `Section ${section.id} has ${section.phrases.length} phrases; split it above 16`);
      }
      for (const unit of section.unitIds ?? []) {
        mustExist(unitsById.has(unit), entry.file, `${section.id}.unitIds`, 'Unit', unit);
      }
      for (const phrase of section.phrases) {
        register(phrase.id, entry.file);
        if (!phrase.id.startsWith(`${section.id}-`)) {
          add('error', 'toolkit.id', entry.file, `Phrase ${phrase.id} must start with ${section.id}-`);
        }
      }
    }
  }

  const verbBases = new Set<string>();
  const patternSizes = new Map<string, number>();
  for (const entry of loaded.irregularVerbs) {
    const verb = entry.item;
    register(verb.id, entry.file);
    if (verbBases.has(verb.base.toLowerCase())) {
      add('error', 'verb.duplicate', entry.file, `The verb "${verb.base}" is listed twice`);
    }
    verbBases.add(verb.base.toLowerCase());
    patternSizes.set(verb.pattern, (patternSizes.get(verb.pattern) ?? 0) + 1);
    const forms = [verb.base, verb.past, verb.participle, verb.altPast, verb.altParticiple]
      .filter((form): form is string => form !== undefined)
      .map((form) => form.toLowerCase());
    const words = new Set(tokenize(verb.example.en).map((word) => word.toLowerCase()));
    if (!forms.some((form) => words.has(form))) {
      add('warning', 'verb.example', entry.file, `The example of ${verb.id} uses none of its forms`);
    }
  }
  for (const [pattern, size] of patternSizes) {
    if (size < 2) {
      add('warning', 'verb.pattern', 'irregular-verbs.json', `The pattern "${pattern}" has a single verb`);
    }
  }
  for (const entry of loaded.phrasalVerbs) {
    const phrasal = entry.item;
    register(phrasal.id, entry.file);
    if (phrasal.text !== `${phrasal.verb} ${phrasal.particle}`) {
      add('error', 'phrasal.text', entry.file, `${phrasal.id}: text must be the verb and the particle`);
    }
    const words = new Set(tokenize(phrasal.example.en).map((word) => word.toLowerCase()));
    if (!words.has(phrasal.verb.toLowerCase()) && !words.has(`${phrasal.verb.toLowerCase()}s`)) {
      add('warning', 'phrasal.example', entry.file, `The example of ${phrasal.id} does not use the verb`);
    }
  }
  for (const entry of loaded.facts) register(entry.item.id, entry.file);

  const checkpointLevels = new Set<string>();
  for (const entry of loaded.checkpoints) {
    const item = entry.item;
    if (checkpointLevels.has(item.level)) add('error', 'id.duplicate', entry.file, `Checkpoint ${item.level} is defined twice`);
    checkpointLevels.add(item.level);
    const used = new Set<string>();
    const check = (id: string, where: string) => {
      const found = exercisesById.get(id);
      if (!found) {
        add('error', 'checkpoint.ref', entry.file, `${where}: exercise ${id} does not exist`);
        return;
      }
      const unit = unitsById.get(found.unitId);
      if (unit && unit.item.level !== item.level) {
        add('error', 'checkpoint.level', entry.file, `${where}: exercise ${id} belongs to ${unit.item.level}, not ${item.level}`);
      }
      if (used.has(id)) add('error', 'checkpoint.duplicate', entry.file, `${where}: exercise ${id} is used twice in the checkpoint`);
      used.add(id);
    };
    for (const section of item.sections) {
      if (section.exerciseIds.length < 3) {
        add('warning', 'checkpoint.small', entry.file, `Section ${section.id} has only ${section.exerciseIds.length} exercises`);
      }
      for (const id of section.exerciseIds) check(id, `section ${section.id}`);
    }
    check(item.writingTask, 'writingTask');
    for (const id of item.speakingTasks) check(id, 'speakingTasks');
  }

  return { issues, stats };
}
