import { PageHeader } from '@/components/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useAsync } from '@/data/use-async';
import { CEFR_LEVELS } from '@/engine/taxonomy';

async function loadOverview() {
  const [levels, units, words] = await Promise.all([
    content.levels(),
    content.unitSummaries(),
    Promise.all(CEFR_LEVELS.map((level) => content.words(level))),
  ]);
  return { levels, units, words: words.flat() };
}

export function Component() {
  const state = useAsync(loadOverview, []);
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-6 outline-none md:px-8"
    >
      <PageHeader
        title="Content"
        description="Everything the loader reads from the built chunks. Dev only."
      />
      {state.status === 'loading' ? <Skeleton className="h-40 w-full" /> : null}
      {state.status === 'error' ? <p role="alert">{state.error.message}</p> : null}
      {state.status === 'ready' ? (
        <>
          <Panel>
            <h2 className="mb-3 text-title-s font-semibold text-ink">Levels</h2>
            <ul className="flex flex-col gap-1">
              {state.data.levels.map((level) => (
                <li key={level.id} className="text-body text-ink">
                  <span className="font-medium">{level.id}</span> {level.titleAz}:{' '}
                  {level.unitIds.length} units planned
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-3 text-title-s font-semibold text-ink">Units</h2>
            <ul className="flex flex-col gap-2">
              {state.data.units.map((unit) => (
                <li key={unit.id} className="text-body text-ink">
                  <span className="font-medium">{unit.id}</span> {unit.titleEn} ({unit.titleAz}):{' '}
                  {unit.wordCount} words, {unit.chunkCount} chunks, {unit.exerciseCount} exercises
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-3 text-title-s font-semibold text-ink">
              Words ({state.data.words.length})
            </h2>
            <ul className="flex flex-wrap gap-2">
              {state.data.words.map((word) => (
                <li
                  key={word.id}
                  lang="en"
                  className="rounded-xs bg-mist px-2 py-1 text-small text-ink"
                >
                  {word.lemma}
                </li>
              ))}
            </ul>
          </Panel>
        </>
      ) : null}
    </main>
  );
}
