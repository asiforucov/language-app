import { useMemo, useState } from 'react';
import { SceneArt } from '@/components/art/SceneArt';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { buildLookup } from '@/engine/lookup';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { CHARACTER_NAMES } from '../characters';
import { useLessonEnv } from '../lesson-env';
import { usePlayback, usePrimaryAudio } from '../playback';
import { PlayBar } from '../PlayBar';
import { TappableText } from '../../reader/TappableText';

interface StoryStepProps {
  storyId: string;
  page: number;
  showTranslation: boolean;
}

export function StoryStep({ storyId, page, showTranslation }: StoryStepProps) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const { play } = usePlayback();
  const [reading, setReading] = useState(false);
  const lookup = useMemo(() => buildLookup([...ctx.words.values()]), [ctx.words]);
  const story =
    ctx.stories?.find((candidate) => candidate.id === storyId) ??
    (ctx.story?.id === storyId ? ctx.story : null);
  const current = story?.pages[page];
  const text = current?.paragraphs.map((paragraph) => paragraph.en).join(' ') ?? null;
  usePrimaryAudio(text);
  if (!story || !current) return null;
  const lengths = current.paragraphs.map((paragraph) => paragraph.en.length);
  const short = lengths.reduce((sum, value) => sum + value, 0) / lengths.length <= 48;

  const readAll = async () => {
    setReading(true);
    for (const paragraph of current.paragraphs) {
      await play(paragraph.en);
    }
    setReading(false);
  };

  return (
    <Panel variant="stage" padding="lg" className="flex flex-col gap-5 text-left">
      <header className="flex flex-col gap-1">
        <h2 className="text-small font-medium text-ink-2">
          {t('step.story.title', { title: story.titleAz })}
        </h2>
      </header>
      <SceneArt
        setting={current.scene.setting}
        characters={current.scene.characters}
        names={CHARACTER_NAMES}
        altAz={current.scene.altAz}
      />
      <ul className="flex flex-col gap-3">
        {current.paragraphs.map((paragraph) => (
          <li
            key={paragraph.id}
            className={cn(
              'flex flex-col gap-1 rounded-m px-4 py-3',
              paragraph.speaker && paragraph.speaker !== 'narrator' ? 'bg-indigo-soft' : 'bg-paper',
            )}
          >
            {paragraph.speaker && paragraph.speaker !== 'narrator' ? (
              <span className="text-caption font-medium text-ink-2">
                {CHARACTER_NAMES[paragraph.speaker]}
              </span>
            ) : null}
            <p className={cn('text-ink', short ? 'text-title' : 'text-read')}>
              <TappableText text={paragraph.en} lookup={lookup} />
            </p>
            {showTranslation ? (
              <p lang="az" className="text-small text-ink-2">
                {paragraph.az}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PlayBar text={text ?? ''} primary={false} className="justify-start" />
        <Button
          variant="secondary"
          disabled={reading}
          onClick={() => {
            void readAll();
          }}
        >
          {t('step.story.readAll')}
        </Button>
      </div>
    </Panel>
  );
}
