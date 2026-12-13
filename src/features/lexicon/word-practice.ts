import type { Exercise } from '@/data/schemas';
import { createRng, type Rng } from '@/engine/rng';
import type { CefrLevel } from '@/engine/taxonomy';
import { foldAz } from '@/lib/text';
import { posGroup, type LexEntry, type LexLevel, type LexSentence } from './lexicon-data';

export const WORDS_PER_SESSION = 8;
export const SENTENCES_PER_SESSION = 8;

const asCefr = (level: LexLevel): CefrLevel => (level === 'C2' ? 'C1' : level);
const tokens = (s: string) => s.split(/\s+/).filter(Boolean);
const core = (w: string) => w.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '').toLowerCase();

function frame(level: LexLevel, id: string, explainAz: string, skill: Exercise['skill'] = 'vocabulary') {
  return { id, cefr: asCefr(level), skill, strand: 'language' as const, targets: [] as string[], explainAz, difficulty: 2 as const };
}

function distractors<T>(pool: readonly T[], rng: Rng, avoid: (x: T) => boolean, n = 3): T[] {
  return rng.sample(pool.filter((x) => !avoid(x)), n);
}

export function buildWordPractice(
  picked: readonly LexEntry[],
  pool: readonly LexEntry[],
  seed: string,
): Exercise[] {
  const rng = createRng(seed);
  const first: Exercise[] = [];
  const second: Exercise[] = [];
  const withAz = (list: readonly LexEntry[]) => list.filter((x) => x.a.length > 0);
  withAz(picked).forEach((e, i) => {
    const id = `lab-lex-${seed}-${i}`;
    const explainAz = `${e.l}: ${e.a.join(', ')}`;
    const mine = new Set(e.a.map(foldAz));
    const same = withAz(pool).filter((x) => x.l !== e.l && posGroup(x) === posGroup(e));
    const wrongAz = distractors(same, rng, (x) => x.a.some((a) => mine.has(foldAz(a))))
      .map((x) => x.a[0]!);
    const wrongEn = distractors(same, rng, () => false).map((x) => x.l);
    if (wrongAz.length >= 2) {
      const options = rng.shuffle([e.a[0]!, ...wrongAz]);
      first.push({ ...frame(e.c, `${id}-a`, explainAz), type: 'mcq-meaning', stem: { en: e.l }, options, answer: options.indexOf(e.a[0]!) });
    }
    const forms = [e.l, ...Object.values(e.f ?? {})].map((f) => f.toLowerCase());
    const sentence = e.e && tokens(e.e[0]).find((w) => forms.includes(core(w)));
    const formats: (() => Exercise | null)[] = [
      () => {
        if (wrongEn.length < 2) return null;
        const options = rng.shuffle([e.l, ...wrongEn]);
        return { ...frame(e.c, `${id}-b`, explainAz), type: 'mcq-reverse', stem: { az: e.a[0]! }, options, answer: options.indexOf(e.l) };
      },
      () => {
        if (wrongEn.length < 2) return null;
        const options = rng.shuffle([e.l, ...wrongEn]);
        return { ...frame(e.c, `${id}-c`, explainAz, 'listening'), type: 'listen-pick', audioText: e.l, options, answer: options.indexOf(e.l) };
      },
      () => ({ ...frame(e.c, `${id}-d`, explainAz), type: 'translate-type', az: e.a[0]!, accepted: [e.l] }),
      () => {
        if (!e.e || !sentence) return null;
        const at = e.e[0].indexOf(sentence);
        return {
          ...frame(e.c, `${id}-e`, explainAz),
          type: 'cloze-type',
          before: e.e[0].slice(0, at),
          after: e.e[0].slice(at + sentence.length),
          accepted: [core(sentence)],
          hintAz: e.a[0]!,
          az: e.e[1],
        };
      },
    ];
    const order = rng.shuffle(formats);
    for (const make of order) {
      const x = make();
      if (x) {
        second.push(x);
        break;
      }
    }
  });
  return [...first, ...rng.shuffle(second)];
}

function tileExercise(s: LexSentence, id: string, pool: readonly LexSentence[], rng: Rng): Exercise {
  const words = tokens(s.en);
  const extra = rng
    .sample(pool.filter((p) => p.id !== s.id), 6)
    .flatMap((p) => tokens(p.en).filter((w) => !words.includes(w)))
    .slice(0, 2);
  return {
    ...frame(s.c, id, `${s.en} = ${s.az}`, 'grammar'),
    type: 'build-sentence',
    az: s.az,
    tiles: rng.shuffle([...words]),
    distractors: extra,
    accepted: [words],
  };
}

export function buildSentenceTiles(picked: readonly LexSentence[], pool: readonly LexSentence[], seed: string): Exercise[] {
  const rng = createRng(seed);
  return picked.map((s, i) => tileExercise(s, `game-tiles-${seed}-${i}`, pool, rng));
}

export function buildSentencePractice(picked: readonly LexSentence[], pool: readonly LexSentence[], seed: string): Exercise[] {
  const rng = createRng(seed);
  return picked.map((s, i) => {
    const id = `lab-lexs-${seed}-${i}`;
    if (i % 2 === 1) return { ...frame(s.c, id, `${s.en} = ${s.az}`, 'listening'), type: 'dictation', text: s.en };
    return tileExercise(s, id, pool, rng);
  });
}
