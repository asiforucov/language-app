import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { ChevronLeft, ChevronRight, Languages, Play, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAudio } from '@/audio/context';
import { useUiStore } from '@/app/ui-store';
import { PageHeader } from '@/components/PageHeader';
import { SceneArt } from '@/components/art/SceneArt';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { syncProgress } from '@/app/shell-sync';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { Exercise, Story, Word } from '@/data/schemas';
import { buildLookup, clean } from '@/engine/lookup';
import { CEFR_LEVELS, cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { CHARACTER_NAMES } from '../lesson/characters';
import { PlaybackProvider } from '../lesson/playback';
import { MineSentence } from './MineSentence';
import { Quiz } from '../handbook/Quiz';
import { recordXp } from '../gamification/xp-service';
import { LineNote } from './LineNote';
import { TappableText } from './TappableText';

interface Loaded {
  story: Story;
  words: Word[];
  questions: Exercise[];
}

function levelOf(storyId: string): CefrLevel | null {
  const found = /^st-(a0|a1|a2|b1|b2|c1)-\d{2}$/.exec(storyId)?.[1]?.toUpperCase();
  return CEFR_LEVELS.find((level) => level === found) ?? null;
}

async function load(storyId: string): Promise<Loaded | null> {
  const level = levelOf(storyId);
  if (!level) return null;
  const stories = await content.stories(level);
  const story = stories.find((candidate) => candidate.id === storyId);
  if (!story) return null;
  const upTo = CEFR_LEVELS.filter((candidate) => cefrIndex(candidate) <= cefrIndex(level));
  const [words, unit] = await Promise.all([
    Promise.all(upTo.map((candidate) => content.words(candidate))),
    content.unit(story.unitId),
  ]);
  const bank = new Map(unit?.exercises.map((exercise) => [exercise.id, exercise]));
  return {
    story,
    words: words.flat(),
    questions: story.questionIds.flatMap((id) => {
      const found = bank.get(id);
      return found ? [found] : [];
    }),
  };
}

function Reader({ data }: { data: Loaded }) {
  const t = useT();
  const audio = useAudio();
  const { db } = useDatabase();
  const accent = useUiStore((state) => state.accent);
  const { story } = data;
  const [pageIndex, setPageIndex] = useState(0);
  const [translation, setTranslation] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (playing === null) return;
    const line = listRef.current?.querySelector('[aria-current="true"]');
    if (!line) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    line.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }, [playing]);
  const run = useRef(0);
  const lookup = useMemo(() => buildLookup(data.words), [data.words]);
  const marks = useMemo(
    () => new Set((story.targetForms ?? []).flatMap((form) => form.split(/\s+/).map(clean))),
    [story.targetForms],
  );
  const page = story.pages[pageIndex];
  if (!page) return null;
  const last = pageIndex === story.pages.length - 1;

  const stop = () => {
    run.current += 1;
    audio.stop();
    setPlaying(null);
  };
  const readAlong = async () => {
    run.current += 1;
    const mine = run.current;
    for (const paragraph of page.paragraphs) {
      if (mine !== run.current) return;
      setPlaying(paragraph.id);
      await audio.play({ text: paragraph.en, accent, speed: 1 });
    }
    if (mine === run.current) setPlaying(null);
  };
  const go = (next: number) => {
    stop();
    setPageIndex(next);
  };

  return (
    <PlaybackProvider itemKey={`${story.id}-${pageIndex}`}>
      <PageHeader
        title={story.titleAz}
        className="max-w-3xl"
        description={t('story.page', { page: pageIndex + 1, total: story.pages.length })}
        actions={
          <Button asChild variant="tertiary" size="sm">
            <Link to={`/unit/${story.unitId}`}>{t('story.toUnit')}</Link>
          </Button>
        }
      />
      <div className="flex max-w-3xl flex-col gap-6">
        <Panel variant="stage" padding="lg" className="flex flex-col gap-5 text-left">
          <SceneArt
            setting={page.scene.setting}
            characters={page.scene.characters}
            names={CHARACTER_NAMES}
            altAz={page.scene.altAz}
          />
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={t('nav.read')}
          >
            <Chip
              selected={translation}
              onClick={() => {
                setTranslation((value) => !value);
              }}
              className="min-h-11"
            >
              <Languages size={16} aria-hidden="true" />
              {translation ? t('story.hideTranslation') : t('story.showTranslation')}
            </Chip>
            <Chip
              selected={highlight}
              onClick={() => {
                setHighlight((value) => !value);
              }}
              className="min-h-11"
            >
              {t('story.highlight')}
            </Chip>
            {playing === null ? (
              <Button
                variant="secondary"
                className="rounded-full"
                icon={<Play size={16} aria-hidden="true" />}
                onClick={() => {
                  void readAlong();
                }}
              >
                {t('story.readAlong')}
              </Button>
            ) : (
              <Button
                variant="secondary"
                className="rounded-full"
                icon={<Square size={16} aria-hidden="true" />}
                onClick={stop}
              >
                {t('story.stop')}
              </Button>
            )}
          </div>
          <p className="text-small text-ink-2">{t('story.tapHint')}</p>
          <ul ref={listRef} className="m-0 flex list-none flex-col gap-3 p-0">
            {page.paragraphs.map((paragraph) => {
              const speaker =
                paragraph.speaker && paragraph.speaker !== 'narrator'
                  ? CHARACTER_NAMES[paragraph.speaker]
                  : null;
              return (
                <li
                  key={paragraph.id}
                  aria-current={playing === paragraph.id ? 'true' : undefined}
                  className={cn(
                    'flex flex-col gap-1 rounded-m px-4 py-3 transition-colors fast',
                    playing === paragraph.id
                      ? 'bg-saffron-soft'
                      : speaker
                        ? 'bg-indigo-soft'
                        : 'bg-paper',
                  )}
                >
                  {speaker ? (
                    <span className="text-caption font-medium text-ink-2">{speaker}</span>
                  ) : null}
                  <p className="text-title text-ink">
                    <TappableText
                      text={paragraph.en}
                      lookup={lookup}
                      {...(highlight ? { marks } : {})}
                    />
                  </p>
                  {translation ? (
                    <p lang="az" className="text-small text-ink-2">
                      {paragraph.az}
                    </p>
                  ) : null}
                  <LineNote targetId={`${story.id}:${paragraph.id}`}>
                    <MineSentence en={paragraph.en} az={paragraph.az} level={story.level} />
                  </LineNote>
                </li>
              );
            })}
          </ul>
          <nav
            aria-label={t('story.page', { page: pageIndex + 1, total: story.pages.length })}
            className="flex items-center justify-between gap-3"
          >
            <Button
              variant="secondary"
              disabled={pageIndex === 0}
              icon={<ChevronLeft size={18} aria-hidden="true" />}
              onClick={() => {
                go(pageIndex - 1);
              }}
            >
              {t('story.previous')}
            </Button>
            {last ? (
              data.questions.length > 0 ? (
                <Button asChild>
                  <a href="#story-questions">{t('story.toQuestions')}</a>
                </Button>
              ) : (
                <Button asChild>
                  <Link to={`/unit/${story.unitId}`}>{t('story.toUnit')}</Link>
                </Button>
              )
            ) : (
              <Button
                onClick={() => {
                  go(pageIndex + 1);
                }}
              >
                {t('story.next')}
                <ChevronRight size={18} aria-hidden="true" />
              </Button>
            )}
          </nav>
        </Panel>

        {last && data.questions.length > 0 ? (
          <section aria-labelledby="story-questions" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="story-questions" className="font-display text-title-s font-semibold text-ink">
                {t('story.questions')}
              </h2>
              <p className="text-read text-ink-2">{t('story.questionsHint')}</p>
            </div>
            <Quiz
              exercises={data.questions}
              onDone={() => {
                const now = new Date();
                recordXp(db, { kind: 'story' }, `story:${story.id}`, now, 'ever')
                  .then(() => syncProgress(db, now))
                  .catch(() => undefined);
              }}
            />
            <Button asChild variant="secondary" className="self-start">
              <Link to={`/unit/${story.unitId}`}>{t('story.toUnit')}</Link>
            </Button>
          </section>
        ) : null}
      </div>
    </PlaybackProvider>
  );
}

export function Component() {
  const t = useT();
  const { storyId = '' } = useParams();
  const loaded = useAsync(() => load(storyId), [storyId]);
  if (loaded.status === 'loading') return <Skeleton className="h-96 w-full max-w-3xl" />;
  if (loaded.status === 'error' || loaded.data === null) {
    return (
      <EmptyState
        fill
        display
        headingLevel={1}
        title={t('story.notFound')}
        action={
          <Button asChild>
            <Link to="/map">{t('nav.map')}</Link>
          </Button>
        }
      />
    );
  }
  return <Reader key={storyId} data={loaded.data} />;
}
