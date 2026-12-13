import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { Check, ChevronRight, ExternalLink, Volume2 } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useAudio } from '@/audio/context';
import { useUiStore } from '@/app/ui-store';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content, type UnitContext } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { Resource } from '@/data/schemas';
import { canSkipTest } from '@/engine/unit-status';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { loadCourse } from './course-data';

const KIND_KEYS: Record<string, DictKey> = {
  hook: 'course.kind.hook',
  words: 'course.kind.words',
  grammar: 'course.kind.grammar',
  listen: 'course.kind.listen',
  read: 'course.kind.read',
  use: 'course.kind.use',
  fluency: 'course.kind.fluency',
  boss: 'course.kind.boss',
};

function SpeakButton({ text }: { text: string }) {
  const t = useT();
  const audio = useAudio();
  const accent = useUiStore((state) => state.accent);
  return (
    <IconButton
      label={`${t('unit.listen')}: ${text}`}
      icon={Volume2}
      size="sm"
      onClick={() => {
        void audio.play({ text, accent, speed: 1 });
      }}
    />
  );
}

function WordList({ ctx }: { ctx: UnitContext }) {
  const t = useT();
  const words = ctx.unit.wordIds.flatMap((id) => {
    const word = ctx.words.get(id);
    return word ? [word] : [];
  });
  const chunks = ctx.unit.chunkIds.flatMap((id) => {
    const chunk = ctx.chunks.get(id);
    return chunk ? [chunk] : [];
  });
  return (
    <div className="flex flex-col gap-3">
      <details className="rounded-m border border-line bg-paper p-4" open>
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-body font-medium text-ink">
          {t('unit.words')}{' '}
          <Badge tone="neutral">{t('unit.wordCount', { count: words.length })}</Badge>
        </summary>
        <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0">
          {words.map((word) => (
            <li key={word.id} className="flex items-center gap-2">
              <span lang="en" className="min-w-0 flex-1 text-body font-medium text-ink">
                {word.lemma}
              </span>
              <span lang="az" className="min-w-0 flex-1 text-small text-ink-2">
                {word.senses[0]?.meaningAz.join(', ')}
              </span>
              <SpeakButton text={word.lemma} />
            </li>
          ))}
        </ul>
      </details>
      <details className="rounded-m border border-line bg-paper p-4">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-body font-medium text-ink">
          {t('unit.chunks')}{' '}
          <Badge tone="neutral">{t('unit.chunkCount', { count: chunks.length })}</Badge>
        </summary>
        <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0">
          {chunks.map((chunk) => (
            <li key={chunk.id} className="flex items-center gap-2">
              <span lang="en" className="min-w-0 flex-1 text-body font-medium text-ink">
                {chunk.text}
              </span>
              <span lang="az" className="min-w-0 flex-1 text-small text-ink-2">
                {chunk.meaningAz}
              </span>
              <SpeakButton text={chunk.text.replace(/\.\.\.|…/g, ' ')} />
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function MediaPicks({ resources }: { resources: readonly Resource[] }) {
  const t = useT();
  if (resources.length === 0) return null;
  return (
    <section aria-labelledby="unit-media" className="flex flex-col gap-3">
      <h2 id="unit-media" className="font-display text-title-s font-semibold text-ink">
        {t('unit.media')}
      </h2>
      <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {resources.map((resource) => {
          const url = resource.url ?? resource.searchUrl;
          return (
            <li key={resource.id}>
              <Panel variant="plain" padding="sm" className="flex items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body font-medium text-ink">{resource.title}</span>
                  <span lang="az" className="text-small text-ink-2">
                    {resource.descriptionAz}
                  </span>
                </span>
                {url ? (
                  <Button asChild variant="secondary" size="sm">
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink size={16} aria-hidden="true" />
                      {t('unit.openResource')}
                    </a>
                  </Button>
                ) : null}
              </Panel>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { unitId = '' } = useParams();
  const data = useAsync(async () => {
    const [ctx, course, started, resources] = await Promise.all([
      content.unitContext(unitId),
      loadCourse(db, content),
      db.lessonState.toArray(),
      content.resources(),
    ]);
    return { ctx, course, started: new Set(started.map((row) => row.lessonId)), resources };
  }, [db, unitId]);

  if (data.status === 'loading') return <Skeleton className="h-64 w-full max-w-3xl" />;
  const ctx = data.status === 'ready' ? data.data.ctx : null;
  if (!ctx) {
    return (
      <EmptyState
        fill
        display
        headingLevel={1}
        title={t('course.unitNotFound')}
        description={t('lesson.notFound.body')}
        action={
          <Button asChild>
            <Link to="/map">{t('lesson.toCourse')}</Link>
          </Button>
        }
      />
    );
  }
  const { unit } = ctx;
  const { course, started, resources } =
    data.status === 'ready'
      ? data.data
      : { course: null, started: new Set<string>(), resources: [] };
  const status = course?.statuses.get(unit.id) ?? 'open';
  const progress = course?.progress.get(unit.id);
  const done = new Set(progress?.lessonsDone ?? []);
  const next = unit.lessons.find((lesson) => !done.has(lesson.id));
  const lead = next ?? unit.lessons[0];
  const boss = unit.lessons.find((lesson) => lesson.kind === 'boss');
  const picks = unit.mediaIds.flatMap((id) => {
    const found = resources.find((resource) => resource.id === id);
    return found ? [found] : [];
  });
  const grammar = unit.grammarIds.flatMap((id) => {
    const point = ctx.grammar.get(id);
    return point ? [point] : [];
  });
  const minutes = unit.lessons.reduce((sum, lesson) => sum + lesson.estimatedMinutes, 0);
  const percent = unit.lessons.length === 0 ? 0 : Math.round((done.size / unit.lessons.length) * 100);
  const finishedAll = next === undefined;

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <section
        aria-labelledby="unit-title"
        className="flex flex-col gap-5 rounded-l bg-indigo p-6 text-on-indigo shadow-[0_6px_0_0_var(--indigo-active)] md:p-8"
      >
        <div className="flex flex-wrap items-center gap-2 text-small font-semibold tracking-wide uppercase opacity-90">
          <span>{t('unit.number', { number: Number(unit.id.slice(-2)) })}</span>
          <span aria-hidden="true">/</span>
          <span>{unit.id.split('-')[1]?.toUpperCase()}</span>
          {progress?.skipped ? <Badge tone="saffron">{t('unit.skipped')}</Badge> : null}
          <span className="tabular ml-auto font-medium normal-case">
            {t('course.minutes', { minutes })}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <h1 id="unit-title" className="font-display text-title-l font-semibold">
            {unit.titleAz}
          </h1>
          <p lang="az" className="max-w-prose text-read opacity-95">
            {unit.canDoAz}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={t('unit.lessons')}
            className="h-2.5 w-full overflow-hidden rounded-full bg-on-indigo/25"
          >
            <div className="h-full rounded-full bg-on-indigo" style={{ width: `${percent}%` }} />
          </div>
          <span className="tabular text-small opacity-90">
            {t('unit.lessonsDone', { done: done.size, total: unit.lessons.length })}
          </span>
        </div>
        {lead ? (
          <div>
            <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto sm:min-w-56">
              <Link to={`/learn/${lead.id}`}>
                {started.has(lead.id)
                  ? t('action.continue')
                  : finishedAll
                    ? t('action.repeat')
                    : t('action.start')}
                <span lang="az" className="sr-only">
                  : {lead.titleAz}
                </span>
              </Link>
            </Button>
          </div>
        ) : null}
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="unit-lessons" className="flex flex-col gap-3">
            <h2 id="unit-lessons" className="font-display text-title-s font-semibold text-ink">
              {t('unit.lessons')}
            </h2>
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {unit.lessons.map((lesson, index) => {
                const finished = done.has(lesson.id);
                const current = next?.id === lesson.id;
                const resumable = started.has(lesson.id);
                return (
                  <li key={lesson.id}>
                    <Link
                      to={`/learn/${lesson.id}`}
                      className={cn(
                        'flex items-center gap-3 rounded-m border p-3 transition-colors fast hover:bg-mist',
                        current ? 'border-indigo bg-indigo-soft' : 'border-line bg-paper',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'tabular grid size-10 shrink-0 place-items-center rounded-full text-small font-semibold',
                          finished
                            ? 'bg-leaf text-on-leaf'
                            : current
                              ? 'bg-indigo text-on-indigo'
                              : 'bg-mist text-ink-2',
                        )}
                      >
                        {finished ? <Check size={18} strokeWidth={2.5} /> : index + 1}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span lang="az" className="text-body font-medium text-ink">
                          {lesson.titleAz}
                        </span>
                        <span className="flex flex-wrap items-center gap-2 text-small text-ink-2">
                          <span>{t(KIND_KEYS[lesson.kind] ?? 'course.kind.words')}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular">
                            {t('course.minutes', { minutes: lesson.estimatedMinutes })}
                          </span>
                          {finished ? <span className="sr-only">{t('course.done')}</span> : null}
                        </span>
                      </span>
                      <span className="shrink-0 text-small font-medium text-indigo">
                        {resumable
                          ? t('action.continue')
                          : finished
                            ? t('action.repeat')
                            : t('action.start')}
                      </span>
                      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>

          {boss && canSkipTest(status) ? (
            <Panel variant="plain" padding="md" className="flex flex-wrap items-center gap-3">
              <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
                <h2 className="text-body font-semibold text-ink">{t('unit.skipTitle')}</h2>
                <p lang="az" className="text-small text-ink-2">
                  {t('unit.skipTestHint')}
                </p>
              </div>
              <Button asChild variant="secondary">
                <Link to={`/learn/${boss.id}?skip=1`}>{t('unit.skipTest')}</Link>
              </Button>
            </Panel>
          ) : null}

          {grammar.length > 0 ? (
            <section aria-labelledby="unit-grammar" className="flex flex-col gap-3">
              <h2 id="unit-grammar" className="font-display text-title-s font-semibold text-ink">
                {t('unit.grammar')}
              </h2>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {grammar.map((point) => (
                  <li key={point.id}>
                    <Link
                      to={`/grammar/${point.id}`}
                      className="flex items-center gap-3 rounded-m border border-line bg-paper p-3 transition-colors fast hover:bg-mist"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span lang="az" className="text-body font-medium text-ink">
                          {point.titleAz}
                        </span>
                        <span lang="az" className="text-small text-ink-2">
                          {point.summaryAz.replace(/\*\*/g, '')}
                        </span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <MediaPicks resources={picks} />
        </div>

        <aside className="flex flex-col gap-6">
          {ctx.story ? (
            <section aria-labelledby="unit-story" className="flex flex-col gap-3">
              <h2 id="unit-story" className="font-display text-title-s font-semibold text-ink">
                {t('unit.story')}
              </h2>
              <Panel variant="plain" padding="sm" className="flex flex-wrap items-center gap-3">
                <span lang="az" className="min-w-0 flex-1 text-body font-medium text-ink">
                  {ctx.story.titleAz}
                </span>
                <Button asChild variant="secondary" size="sm">
                  <Link to={`/lab/read/${ctx.story.id}`}>{t('unit.readStory')}</Link>
                </Button>
              </Panel>
            </section>
          ) : null}
          <WordList ctx={ctx} />
        </aside>
      </div>
    </div>
  );
}
