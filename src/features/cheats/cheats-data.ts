import type { ContentLoader } from '@/data/content-loader';
import type { GrammarPoint, Toolkit, ToolkitSection } from '@/data/schemas';
import { CEFR_LEVELS, cefrIndex } from '@/engine/taxonomy';

export const SHEETS = ['grammar', 'verbs', 'phrasal', 'phrases'] as const;
export type SheetId = (typeof SHEETS)[number];

export function parseSheet(value: string | null): SheetId {
  return SHEETS.find((sheet) => sheet === value) ?? 'grammar';
}

export async function loadGrammarSheet(
  loader: Pick<ContentLoader, 'grammar'>,
): Promise<GrammarPoint[]> {
  const lists = await Promise.all(CEFR_LEVELS.map((level) => loader.grammar(level)));
  return lists
    .flat()
    .sort((a, b) => cefrIndex(a.cefr) - cefrIndex(b.cefr) || a.id.localeCompare(b.id));
}

export function pickSection(
  toolkits: readonly Toolkit[],
  toolkitId: string | null,
  sectionId: string | null,
): { toolkit: Toolkit; section: ToolkitSection } | null {
  const toolkit = toolkits.find((entry) => entry.id === toolkitId) ?? toolkits[0];
  if (!toolkit) return null;
  const section = toolkit.sections.find((entry) => entry.id === sectionId) ?? toolkit.sections[0];
  return section ? { toolkit, section } : null;
}
