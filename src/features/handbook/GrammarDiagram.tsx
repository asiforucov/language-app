import {
  ArticleTree,
  InOnAt,
  SplitDiagram,
  SvoRails,
  TenseTimeline,
} from '@/components/art/Diagrams';
import type { GrammarPoint } from '@/data/schemas';
import { useT } from '@/i18n/use-t';

export function GrammarDiagram({ diagram }: { diagram: NonNullable<GrammarPoint['diagram']> }) {
  const t = useT();
  const params = diagram.params;
  switch (diagram.kind) {
    case 'svo-rails':
      return <SvoRails params={params} />;
    case 'tense-timeline':
      return <TenseTimeline params={params} />;
    case 'in-on-at':
      return <InOnAt />;
    case 'article-tree':
      return <ArticleTree params={params} />;
    case 'custom':
      if (params?.['name'] === 'o-splits-into-he-she-it') {
        return <SplitDiagram from="o" parts={['he', 'she', 'it']} label={t('handbook.diagram')} />;
      }
      if (params?.['name'] === 'a-an-by-first-sound') {
        return (
          <SplitDiagram
            from="a / an"
            parts={['a + b, k, m', 'an + a, e, i, o']}
            label={t('handbook.diagram')}
          />
        );
      }
      return null;
    default:
      return null;
  }
}
