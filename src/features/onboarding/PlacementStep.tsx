import '@/i18n/dict/lesson';
import '@/i18n/dict/onboarding';
import { Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FocusLayout } from '@/app/layouts/FocusLayout';
import { useShortcuts, type ShortcutDef } from '@/app/shortcuts';
import { useUiStore } from '@/app/ui-store';
import { useAudio } from '@/audio/context';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/Progress';
import type { PlacementItem } from '@/data/schemas';
import type { Response } from '@/engine/answer-check';
import { PLACEMENT_MAX_ITEMS, type PlacementAnswer } from '@/engine/placement';
import { useT } from '@/i18n/use-t';
import { useLatest } from '@/lib/use-latest';
import { ExerciseView } from '../lesson/exercises/ExerciseView';
import { PlaybackProvider } from '../lesson/playback';
import {
  gradePlacement,
  nextItemOf,
  placementStateOf,
  type PlacementResponse,
  type PlacementSession,
} from './onboarding-data';

interface PlacementStepProps {
  bank: readonly PlacementItem[];
  session: PlacementSession;
  onChange: (session: PlacementSession) => void;
  onDone: () => void;
  onLeave: () => void;
}

function WordCard({ item }: { item: PlacementItem }) {
  const t = useT();
  const audio = useAudio();
  const accent = useUiStore((state) => state.accent);
  const exercise = item.exercise;
  if (exercise.type !== 'true-false') return null;
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-6 text-center">
      <h2 className="text-body font-medium text-ink-2">{exercise.instructionAz}</h2>
      <p
        lang="en"
        className="font-display text-display font-semibold text-ink [overflow-wrap:anywhere]"
      >
        {exercise.statement}
      </p>
      <IconButton
        label={t('audio.playItem', { text: exercise.statement })}
        icon={Volume2}
        variant="secondary"
        onClick={() => {
          void audio.play({ text: exercise.statement, accent, speed: 1 });
        }}
      />
    </Panel>
  );
}

export function PlacementStep({ bank, session, onChange, onDone, onLeave }: PlacementStepProps) {
  const t = useT();
  const [draft, setDraft] = useState<Response | null>(null);
  const [leaving, setLeaving] = useState(false);
  const state = useMemo(() => placementStateOf(session.answers, bank), [session.answers, bank]);
  const item = state && !state.done ? nextItemOf(state, bank, session.seed) : null;
  const finished = state === null || state.done || item === null;

  useEffect(() => {
    if (finished) onDone();
  }, [finished, onDone]);

  const answer = (given: PlacementResponse) => {
    if (!item) return;
    const graded = gradePlacement(item, given);
    const next: PlacementAnswer = {
      itemId: item.id,
      level: item.level,
      section: item.section,
      ...graded,
    };
    setDraft(null);
    onChange({ seed: session.seed, answers: [...session.answers, next] });
  };

  const isWord = item?.section === 'vocab' || item?.section === 'pseudo';
  const canContinue = isWord || draft !== null;
  const primary = () => {
    if (!item) return;
    if (isWord) answer({ kind: 'known' });
    else if (draft) answer({ kind: 'answer', response: draft });
  };
  const dontKnow = () => {
    answer({ kind: 'unknown' });
  };

  const actions = useLatest({ primary, dontKnow });
  const shortcuts = useMemo<ShortcutDef[]>(
    () => [
      {
        id: 'placement.primary',
        combo: 'enter',
        label: 'shortcuts.checkOrContinue',
        group: 'shortcuts.groupLesson',
        enabled: canContinue && item !== null && !leaving,
        run: () => {
          actions.current.primary();
        },
      },
      {
        id: 'placement.dontknow',
        combo: 'b',
        label: 'onb.placement.dontKnow',
        group: 'shortcuts.groupLesson',
        enabled: item !== null && !leaving,
        run: () => {
          actions.current.dontKnow();
        },
      },
    ],
    [actions, canContinue, item, leaving],
  );
  useShortcuts(shortcuts);

  return (
    <>
      <FocusLayout
        onClose={() => {
          if (session.answers.length === 0) onLeave();
          else setLeaving(true);
        }}
        progress={
          <ProgressBar
            value={session.answers.length}
            max={PLACEMENT_MAX_ITEMS}
            label={t('onb.placement.progress')}
          />
        }
        secondary={
          <Button
            variant="secondary"
            className="whitespace-nowrap"
            disabled={item === null || leaving}
            onClick={dontKnow}
          >
            {t('onb.placement.dontKnow')}
          </Button>
        }
        primary={
          <Button
            className="flex-1 whitespace-nowrap md:flex-none"
            disabled={!canContinue || item === null}
            onClick={primary}
          >
            {isWord ? t('onb.placement.know') : t('action.continue')}
          </Button>
        }
      >
        <h1 className="sr-only">{t('onb.placement.title')}</h1>
        <div className="my-auto">
          {item ? (
            <PlaybackProvider itemKey={item.id}>
              {isWord ? (
                <WordCard key={item.id} item={item} />
              ) : (
                <ExerciseView
                  key={item.id}
                  exercise={item.exercise}
                  result={null}
                  hintLevel={0}
                  translation={null}
                  onResponse={setDraft}
                  onSubmit={primary}
                />
              )}
            </PlaybackProvider>
          ) : null}
        </div>
      </FocusLayout>
      <Dialog
        open={leaving}
        onOpenChange={setLeaving}
        title={t('onb.placement.leaveTitle')}
        description={t('onb.placement.leaveBody')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setLeaving(false);
              }}
            >
              {t('onb.placement.stay')}
            </Button>
            <Button onClick={onLeave}>{t('onb.placement.leave')}</Button>
          </>
        }
      />
    </>
  );
}
