import type { UnitContext } from '@/data/content-loader';
import type { Lesson } from '@/data/schemas';
import type { SessionDeps } from '@/engine/lesson-session';
import type { SenseInfo } from '@/engine/retry-format';

export function buildDeps(ctx: UnitContext, lesson: Lesson): SessionDeps {
  const info = (id: string): SenseInfo | undefined => {
    const found = ctx.sense(id);
    return found
      ? { lemma: found.word.lemma, meaningAz: found.sense.meaningAz[0] ?? '' }
      : undefined;
  };
  const senseIds = ctx.unit.wordIds.flatMap((wordId) =>
    (ctx.words.get(wordId)?.senses ?? []).map((sense) => `${wordId}#${sense.n}`),
  );
  return {
    lesson,
    bank: ctx.exercises,
    pool: {
      exercises: ctx.unit.exercises,
      sense: info,
      neighbours: (id) =>
        senseIds
          .filter((candidate) => candidate !== id)
          .map(info)
          .filter((value): value is SenseInfo => value !== undefined),
    },
  };
}

export function nextLessonId(ctx: UnitContext, lessonId: string): string | null {
  const at = ctx.unit.lessons.findIndex((lesson) => lesson.id === lessonId);
  return ctx.unit.lessons[at + 1]?.id ?? null;
}

export function highlightSentence(
  ctx: UnitContext,
  lesson: Lesson,
): { en: string; az: string } | null {
  for (const step of [...lesson.steps].reverse()) {
    if (step.type === 'intro-chunk') {
      const example = ctx.chunks.get(step.itemId)?.examples[0];
      if (example) return { en: example.en, az: example.az };
    }
    if (step.type === 'intro-word') {
      const example = ctx.sense(step.itemId)?.sense.examples[0];
      if (example) return { en: example.en, az: example.az };
    }
  }
  return null;
}
