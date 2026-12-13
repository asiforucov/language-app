import { useState } from 'react';
import { AudioButton } from '@/components/AudioControls';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { CHARACTER_NAMES } from '../characters';
import { useLessonEnv } from '../lesson-env';
import { usePlayback, usePrimaryAudio } from '../playback';

export type DialogueMode = 'listen' | 'read' | 'roleplay' | 'shadow';

interface DialogueStepProps {
  dialogueId: string;
  mode: DialogueMode;
  showTranslation: boolean;
}

const MODE_KEYS = {
  listen: ['step.dialogue.listen', 'step.dialogue.listenHint'],
  read: ['step.dialogue.read', 'step.dialogue.readHint'],
  roleplay: ['step.dialogue.roleplay', 'step.dialogue.roleplayHint'],
  shadow: ['step.dialogue.shadow', 'step.dialogue.shadowHint'],
} as const;

export function DialogueStep({ dialogueId, mode, showTranslation }: DialogueStepProps) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const { play, accent, speed } = usePlayback();
  const dialogue = ctx.dialogues.find((candidate) => candidate.id === dialogueId);
  const [playing, setPlaying] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [mine, setMine] = useState<number[]>([]);
  usePrimaryAudio(dialogue?.lines.map((line) => line.en).join(' ') ?? null);
  if (!dialogue) return null;

  const learner = dialogue.roleplay?.learnerSpeaker;
  const hidden = (speaker: string, index: number): boolean => {
    if (mode === 'listen') return !shown;
    if (mode === 'roleplay') return speaker === learner && !mine.includes(index);
    return false;
  };

  const playLine = async (index: number) => {
    const line = dialogue.lines[index];
    if (!line) return;
    setPlaying(index);
    await play(line.en);
    setPlaying(null);
  };

  const playAll = async () => {
    for (let index = 0; index < dialogue.lines.length; index += 1) {
      if (mode === 'roleplay' && dialogue.lines[index]?.speaker === learner) continue;
      await playLine(index);
    }
  };

  const [titleKey, hintKey] = MODE_KEYS[mode];
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col gap-5 text-left">
      <header className="flex flex-col gap-1">
        <h2 className="text-small font-medium text-ink-2">{t(titleKey)}</h2>
        <p lang="az" className="text-read text-ink">
          {dialogue.scenarioAz}
        </p>
        <p className="text-small text-ink-2">
          {t(hintKey, { speaker: learner ? CHARACTER_NAMES[learner] : '' })}
        </p>
      </header>
      <ul className="flex flex-col gap-3">
        {dialogue.lines.map((line, index) => {
          const masked = hidden(line.speaker, index);
          const mineLine = mode === 'roleplay' && line.speaker === learner;
          return (
            <li
              key={line.id}
              className={cn(
                'flex items-start gap-3 rounded-m px-4 py-3',
                mineLine ? 'bg-saffron-soft' : 'bg-mist',
                playing === index && 'shadow-[inset_0_0_0_2px_var(--indigo)]',
              )}
            >
              <div className="min-w-0 flex-1">
                <span className="block text-caption font-medium text-ink-2">
                  {CHARACTER_NAMES[line.speaker]}
                </span>
                {masked ? (
                  <p className="text-read text-ink-3" aria-label={t('step.dialogue.hidden')}>
                    {'••••••••'}
                  </p>
                ) : (
                  <p lang="en" className="text-read text-ink">
                    {line.en}
                  </p>
                )}
                {showTranslation && !masked ? (
                  <p lang="az" className="text-small text-ink-2">
                    {line.az}
                  </p>
                ) : null}
                {mineLine && masked ? (
                  <Button
                    variant="tertiary"
                    size="sm"
                    className="-ml-3"
                    onClick={() => {
                      setMine((current) => [...current, index]);
                    }}
                  >
                    {t('step.dialogue.showMine')}
                  </Button>
                ) : null}
              </div>
              {!masked ? (
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <AudioButton
                    text={line.en}
                    accent="us"
                    speed={speed}
                    emphasised={accent === 'us'}
                  />
                  <AudioButton
                    text={line.en}
                    accent="uk"
                    speed={speed}
                    emphasised={accent === 'uk'}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void playAll();
          }}
        >
          {t('step.dialogue.playAll')}
        </Button>
        {mode === 'listen' && !shown ? (
          <Button
            variant="tertiary"
            size="sm"
            onClick={() => {
              setShown(true);
            }}
          >
            {t('step.dialogue.showText')}
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}
