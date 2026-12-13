import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from '@/lib/zod';
import type { UnitContext } from '@/data/content-loader';
import {
  chunkSchema,
  dialogueSchema,
  grammarSchema,
  storySchema,
  unitSchema,
  wordSchema,
} from '@/data/schemas';

function read(...parts: string[]): unknown {
  return JSON.parse(
    readFileSync(join(process.cwd(), 'tests', 'fixtures', 'golden-content', ...parts), 'utf8'),
  );
}

export function goldenContext(): UnitContext {
  const unit = unitSchema.parse(read('units', 'a1', 'u-a1-01.json'));
  const words = new Map(
    z
      .array(wordSchema)
      .parse(read('words', 'a1', 'u-a1-01.json'))
      .map((word) => [word.id, word]),
  );
  const chunks = new Map(
    z
      .array(chunkSchema)
      .parse(read('chunks', 'a1', 'u-a1-01.json'))
      .map((chunk) => [chunk.id, chunk]),
  );
  const grammar = new Map(
    ['g-a1-be-present', 'g-a1-subject-pronouns'].map((id) => {
      const point = grammarSchema.parse(read('grammar', 'a1', `${id}.json`));
      return [point.id, point] as const;
    }),
  );
  return {
    unit,
    words,
    chunks,
    grammar,
    story: storySchema.parse(read('stories', 'a1', 'st-a1-01.json')),
    dialogues: z.array(dialogueSchema).parse(read('dialogues', 'a1', 'u-a1-01.json')),
    notes: unit.notes ?? [],
    exercises: new Map(unit.exercises.map((exercise) => [exercise.id, exercise])),
    sense(id) {
      const [wordId, number] = id.split('#');
      const word = words.get(wordId ?? '');
      const sense = word?.senses.find((candidate) => candidate.n === Number(number));
      return word && sense ? { word, sense } : undefined;
    },
  };
}
