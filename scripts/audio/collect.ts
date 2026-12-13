import { normalizeSpoken } from '@/audio/clip-key';
import { placementClipSpecs, unitClipSpecs, type ClipSpec } from '@/audio/clip-texts';
import type { UnitBundle } from '@/data/schemas';
import { cefrIndex } from '@/engine/taxonomy';
import { speakable } from '@/features/verbs/verb-forms';
import { loadContent } from '../content/lib/load';
import { planPacks, type PackPlan } from './plan';

export const PLACEMENT_UNIT = 'placement';

export interface Collected {
  units: UnitBundle[];
  toolkits: string[];
  lexicon: string[];
  plans: PackPlan[];
}

export const LEXICON_VERBS = 'lx-verbs';
export const LEXICON_PHRASAL = 'lx-phrasal';
export const LEXICON_FACTS = 'lx-facts';

function plainClips(texts: Iterable<string>): ClipSpec[] {
  const seen = new Set<string>();
  const clips: ClipSpec[] = [];
  for (const raw of texts) {
    const text = normalizeSpoken(raw);
    if (text === '' || seen.has(text)) continue;
    seen.add(text);
    clips.push({ text, speaker: 'narrator' });
  }
  return clips;
}

export function collectPlans(contentRoot: string): Collected {
  const loaded = loadContent(contentRoot);
  const errors = loaded.issues.filter((issue) => issue.severity === 'error');
  if (errors.length > 0) {
    throw new Error(
      `Content has errors; run npm run validate:content. First: ${errors[0]?.message}`,
    );
  }
  const words = new Map(loaded.words.map((entry) => [entry.item.id, entry.item]));
  const chunks = new Map(loaded.chunks.map((entry) => [entry.item.id, entry.item]));
  const stories = new Map(loaded.stories.map((entry) => [entry.item.id, entry.item]));
  const dialogues = new Map(loaded.dialogues.map((entry) => [entry.item.id, entry.item]));
  const units = loaded.units
    .map((entry) => entry.item)
    .sort((a, b) => cefrIndex(a.level) - cefrIndex(b.level) || a.order - b.order);

  const groups: { unit: string; clips: ClipSpec[] }[] = units.map((unit) => ({
    unit: unit.id,
    clips: unitClipSpecs({ unit, words, chunks, stories, dialogues }),
  }));
  groups.push({
    unit: PLACEMENT_UNIT,
    clips: placementClipSpecs(loaded.placement.map((entry) => entry.item)),
  });
  const toolkits = loaded.toolkits
    .map((entry) => entry.item)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const toolkit of toolkits) {
    groups.push({
      unit: toolkit.id,
      clips: plainClips(
        toolkit.sections.flatMap((section) => section.phrases.map((phrase) => phrase.en)),
      ),
    });
  }
  const verbs = loaded.irregularVerbs.map((entry) => entry.item);
  const phrasal = loaded.phrasalVerbs.map((entry) => entry.item);
  const facts = loaded.facts.map((entry) => entry.item);
  const lexicon = [
    { unit: LEXICON_VERBS, texts: verbs.flatMap((verb) => [speakable(verb), verb.example.en]) },
    { unit: LEXICON_PHRASAL, texts: phrasal.flatMap((verb) => [verb.text, verb.example.en]) },
    {
      unit: LEXICON_FACTS,
      texts: facts.flatMap((fact) => (fact.en === undefined ? [] : [fact.en])),
    },
  ];
  for (const group of lexicon) groups.push({ unit: group.unit, clips: plainClips(group.texts) });
  return {
    units,
    toolkits: toolkits.map((toolkit) => toolkit.id),
    lexicon: lexicon.map((group) => group.unit),
    plans: planPacks(groups),
  };
}
