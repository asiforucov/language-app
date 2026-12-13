import type { ContentLoader } from '@/data/content-loader';
import type { UnitSummary } from '@/data/content-types';
import type { Level } from '@/data/schemas';
import { goldenContext } from './golden';

export function stubContent(): ContentLoader {
  const ctx = goldenContext();
  const unit = ctx.unit;
  const level: Level = {
    id: 'A1',
    titleAz: 'Birinci addımlar',
    titleEn: 'First steps',
    stamp: { cityAz: 'London', cityEn: 'London', svg: 'london' },
    hoursCumulative: 90,
    canDoAz: ['Özüm haqqında danışa bilirəm.'],
    canDoEn: ['I can talk about myself.'],
    unitIds: [unit.id, 'u-a1-02', 'u-a1-03'],
  };
  const summary: UnitSummary = {
    id: unit.id,
    level: unit.level,
    order: unit.order,
    titleAz: unit.titleAz,
    titleEn: unit.titleEn,
    canDoAz: unit.canDoAz,
    canDoEn: unit.canDoEn,
    themes: unit.themes,
    estimatedMinutes: unit.estimatedMinutes,
    wordCount: unit.wordIds.length,
    chunkCount: unit.chunkIds.length,
    exerciseCount: unit.exercises.length,
    hasStory: true,
  };
  const forLevel = <T>(items: readonly T[], wanted: string) =>
    Promise.resolve(wanted === 'A1' ? [...items] : []);
  return {
    manifest: () => Promise.resolve({ version: 'test', chunks: {} }),
    levels: () => Promise.resolve([level]),
    unitSummaries: () => Promise.resolve([summary]),
    unit: (id) => Promise.resolve(id === unit.id ? unit : null),
    words: (wanted) => forLevel([...ctx.words.values()], wanted),
    chunks: (wanted) => forLevel([...ctx.chunks.values()], wanted),
    grammar: (wanted) => forLevel([...ctx.grammar.values()], wanted),
    stories: (wanted) => forLevel(ctx.story ? [ctx.story] : [], wanted),
    dialogues: (wanted) => forLevel(ctx.dialogues, wanted),
    readings: () => Promise.resolve([]),
    minimalPairs: () => Promise.resolve([]),
    placement: () => Promise.resolve([]),
    resources: () => Promise.resolve([]),
    achievements: () => Promise.resolve([]),
    quests: () => Promise.resolve([]),
    toolkits: () => Promise.resolve([]),
    irregularVerbs: () => Promise.resolve([]),
    phrasalVerbs: () => Promise.resolve([]),
    facts: () => Promise.resolve([]),
    credits: () => Promise.resolve({ sources: [], assets: [], libraries: [] }),
    checkpoint: () => Promise.resolve(null),
    unitContext: (id) => Promise.resolve(id === unit.id ? ctx : null),
  };
}
