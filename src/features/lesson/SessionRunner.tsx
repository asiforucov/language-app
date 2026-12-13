import '@/i18n/dict/lesson';
import { Languages, Lightbulb, Undo2, Volume2 } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router';
import { FocusLayout, type FocusTool } from '@/app/layouts/FocusLayout';
import { useShortcuts, type ShortcutDef } from '@/app/shortcuts';
import { useUiStore } from '@/app/ui-store';
import { useSfxOnMount } from '@/audio/use-sfx';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar, SegmentedProgress } from '@/components/ui/Progress';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import { checkAnswer, type CheckResult, type Response } from '@/engine/answer-check';
import { systemClock } from '@/engine/clock';
import {
  applyEvent,
  currentItem,
  isFinished,
  isFirstAttempt,
  MAX_RETRIES,
  replay,
  segments,
  startSession,
  type Outcome,
  type SessionDeps,
  type SessionEvent,
  type SessionItem,
  type SessionState,
} from '@/engine/lesson-session';
import { useT } from '@/i18n/use-t';
import { useLatest } from '@/lib/use-latest';
import { ExerciseView } from './exercises/ExerciseView';
import {
  correctText,
  describeResponse,
  promptAudio,
  supportsHints,
  translationFor,
} from './exercise-meta';
import { FeedbackSheet } from './FeedbackSheet';
import { LessonEnvContext, type ContentLookup } from './lesson-env';
import {
  saveStored,
  sessionXp,
  type CompletionResult,
  type StoredLesson,
} from './lesson-persistence';
import { PlaybackProvider, usePlayback } from './playback';
import { StepGateContext, type StepGate } from './step-gate';
import { DialogueStep } from './steps/DialogueStep';
import { IntroChunk } from './steps/IntroChunk';
import { IntroGrammar } from './steps/IntroGrammar';
import { IntroWord } from './steps/IntroWord';
import { NoteStep } from './steps/NoteStep';
import { StoryStep } from './steps/StoryStep';

export type Attempt = { outcome: Outcome; result: CheckResult | null; first: boolean };

export interface SummaryParts {
  body: ReactNode;
  primary: ReactNode;
  secondary: ReactNode | null;
}

export interface SessionSource {
  id: string;
  title: string;
  ctx: ContentLookup;
  deps: SessionDeps;
  unitId: string | null;
  exitTo: string;
  persist: boolean;
  meta?: unknown;
  undo?: (event: SessionEvent) => Promise<void>;
  onAttempt: (attempt: Attempt, now: Date) => Promise<void>;
  onFinish: (
    state: SessionState,
    events: readonly SessionEvent[],
    now: Date,
  ) => Promise<CompletionResult>;
  summary: (input: {
    completion: CompletionResult | null;
    saving: boolean;
    state: SessionState;
    navigate: (to: string) => void;
  }) => SummaryParts;
}

const SEGMENT_LIMIT = 16;

interface Run {
  state: SessionState;
  events: SessionEvent[];
}

type Commit = (event: SessionEvent, attempt?: Attempt) => void;

interface SessionRunnerProps {
  source: SessionSource;
  stored: StoredLesson | null;
}

export function SessionRunner({ source, stored }: SessionRunnerProps) {
  const { db } = useDatabase();
  const t = useT();
  const { deps } = source;
  const [run, setRun] = useState<Run>(() => {
    const restored = stored && stored.events.length > 0 ? replay(deps, stored.events) : null;
    return restored && stored
      ? { state: restored, events: stored.events }
      : { state: startSession(deps), events: [] };
  });
  const [completion, setCompletion] = useState<CompletionResult | null>(null);
  const startedAt = useRef(stored?.startedAt ?? new Date().toISOString());
  const announced = useRef(false);

  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (run.events.length > 0) showToast({ message: t('lesson.resumed'), duration: 2500 });
  }, [run.events.length, t]);

  const commit = useCallback<Commit>(
    (event, attempt) => {
      const next = applyEvent(run.state, event, deps);
      if (next === run.state) return;
      const events = [...run.events, event];
      setRun({ state: next, events });
      const now = new Date();
      const work = async () => {
        if (attempt) await source.onAttempt(attempt, now);
        if (isFinished(next)) {
          setCompletion(await source.onFinish(next, events, now));
        } else if (source.persist) {
          await saveStored(
            db,
            source.id,
            source.unitId,
            events,
            startedAt.current,
            next.index,
            now,
            source.meta,
          );
        }
      };
      work().catch(() => {
        showToast({ message: t('lesson.saveFailed'), tone: 'warning' });
      });
    },
    [db, deps, run, source, t],
  );

  const undo = useCallback(() => {
    const last = run.events.at(-1);
    if (!last || last.kind === 'teach' || !source.undo || isFinished(run.state)) return;
    const events = run.events.slice(0, -1);
    const state = replay(deps, events) ?? startSession(deps);
    setRun({ state, events });
    const now = new Date();
    source
      .undo(last)
      .then(() =>
        source.persist
          ? saveStored(
              db,
              source.id,
              source.unitId,
              events,
              startedAt.current,
              state.index,
              now,
              source.meta,
            )
          : undefined,
      )
      .catch(() => {
        showToast({ message: t('lesson.saveFailed'), tone: 'warning' });
      });
  }, [db, deps, run, source, t]);

  const item = currentItem(run.state);
  const env = useMemo(
    () => ({ ctx: source.ctx, lesson: { id: source.id, titleAz: source.title } }),
    [source],
  );
  return (
    <LessonEnvContext.Provider value={env}>
      <PlaybackProvider itemKey={item?.key ?? 'end'}>
        <SessionView
          run={run}
          commit={commit}
          completion={completion}
          source={source}
          undo={source.undo ? undo : null}
        />
      </PlaybackProvider>
    </LessonEnvContext.Provider>
  );
}

interface ViewProps {
  run: Run;
  commit: Commit;
  completion: CompletionResult | null;
  source: SessionSource;
  undo: (() => void) | null;
}

function Stage({
  item,
  draftSetter,
  result,
  hintLevel,
  translation,
  onSubmit,
}: {
  item: SessionItem;
  draftSetter: (response: Response | null) => void;
  result: CheckResult | null;
  hintLevel: number;
  translation: boolean;
  onSubmit: () => void;
}) {
  const { exercise, step } = item;
  if (exercise) {
    return (
      <ExerciseView
        key={item.key}
        exercise={exercise}
        result={result}
        hintLevel={hintLevel}
        translation={translation ? translationFor(exercise) : null}
        onResponse={draftSetter}
        onSubmit={onSubmit}
      />
    );
  }
  switch (step.type) {
    case 'intro-word':
      return <IntroWord key={item.key} itemId={step.itemId} />;
    case 'intro-chunk':
      return <IntroChunk key={item.key} itemId={step.itemId} />;
    case 'intro-grammar':
      return <IntroGrammar key={item.key} grammarId={step.grammarId} part={step.part} />;
    case 'story-page':
      return (
        <StoryStep
          key={item.key}
          storyId={step.storyId}
          page={step.page}
          showTranslation={translation}
        />
      );
    case 'dialogue':
      return (
        <DialogueStep
          key={item.key}
          dialogueId={step.dialogueId}
          mode={step.mode}
          showTranslation={translation}
        />
      );
    case 'note':
      return <NoteStep key={item.key} noteId={step.noteId} />;
    case 'exercise':
      return null;
  }
}

function SessionView({ run, commit, completion, source, undo }: ViewProps) {
  const { exitTo } = source;
  const t = useT();
  const navigate = useNavigate();
  const playback = usePlayback();
  const sound = useUiStore((state) => state.sound);
  const { state } = run;
  const item = currentItem(state);
  const finished = isFinished(state);
  useSfxOnMount(finished && completion !== null && source.deps.exam !== true ? 'complete' : null);
  const exercise = item?.exercise;

  const [draft, setDraft] = useState<Response | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [peeks, setPeeks] = useState(0);
  const [translation, setTranslation] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [gate, setGate] = useState<StepGate | null>(null);
  const gateApi = useMemo(() => ({ setGate }), []);
  const clock = useRef(0);

  useEffect(() => {
    clock.current = systemClock.now();
  }, [item?.key]);

  const answered = result !== null;
  useEffect(() => {
    if (!answered) return;
    document
      .querySelector('main [data-state="checked"], main [aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [answered]);

  const stepKey = item?.key ?? 'end';
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [stepKey]);

  const reset = () => {
    setDraft(null);
    setResult(null);
    setHintLevel(0);
    setPeeks(0);
    setTranslation(false);
    window.scrollTo({ top: 0 });
  };

  const check = () => {
    if (!exercise || !draft || result) return;
    const checked = checkAnswer(exercise, draft);
    setResult(checked);
    const spoken = correctText(exercise);
    if (sound && spoken && spoken !== promptAudio(exercise)) void playback.play(spoken);
  };

  const outcomeFrom = (checked: CheckResult | null, skipped: boolean): Outcome | null => {
    if (!exercise) return null;
    return {
      exerciseId: exercise.id,
      type: exercise.type,
      correct: checked?.correct ?? false,
      almost: checked?.status === 'almost',
      skipped,
      score: checked?.score ?? 0,
      selfRated: checked?.selfRated === true,
      hints: hintLevel,
      peeks,
      ms: systemClock.now() - clock.current,
      tags: checked?.errorTags ?? [],
      given: draft ? describeResponse(exercise, draft) : '',
    };
  };

  const next = () => {
    if (!item || !result) return;
    const outcome = outcomeFrom(result, false);
    if (!outcome) return;
    commit(
      { kind: 'answer', key: item.key, outcome },
      { outcome, result, first: isFirstAttempt(item) },
    );
    reset();
  };

  const skip = () => {
    if (!item || result) return;
    const outcome = outcomeFrom(null, true);
    if (!outcome) return;
    commit(
      { kind: 'skip', key: item.key, outcome },
      { outcome, result: null, first: isFirstAttempt(item) },
    );
    reset();
  };

  const proceed = (known = false) => {
    if (!item || exercise) return;
    commit({ kind: 'teach', key: item.key, ...(known ? { known: true } : {}) });
    reset();
  };

  const primary = () => {
    if (finished || !item) return;
    if (exercise) {
      if (result) next();
      else if (draft) check();
    } else if (gate) {
      gate.run();
    } else {
      proceed();
    }
  };

  const toggleTranslation = () => {
    const open = !translation;
    setTranslation(open);
    if (open) setPeeks((count) => count + 1);
  };

  const canUndo =
    undo !== null && !finished && run.events.length > 0 && run.events.at(-1)?.kind !== 'teach';

  const doUndo = () => {
    if (!canUndo) return;
    undo();
    reset();
  };

  const requestExit = () => {
    if (finished || run.events.length === 0) void navigate(exitTo);
    else setExitOpen(true);
  };

  const actions = useLatest({
    primary,
    hint: () => {
      setHintLevel((level) => level + 1);
    },
    translate: toggleTranslation,
    listen: () => {
      playback.playPrimary();
    },
    slow: () => {
      playback.playPrimary(true);
    },
    accent: playback.toggleAccent,
    exit: requestExit,
    undo: doUndo,
  });

  const hasTranslation = exercise
    ? translationFor(exercise) !== null
    : item?.step.type === 'story-page' || item?.step.type === 'dialogue';
  const canHint =
    exercise !== undefined && supportsHints(exercise) && result === null && hintLevel < 2;

  const tools = useMemo<FocusTool[]>(
    () => [
      {
        id: 'hint',
        label: 'action.hint',
        icon: Lightbulb,
        combo: 'h',
        onTrigger: () => {
          actions.current.hint();
        },
        disabled: !canHint,
      },
      {
        id: 'translate',
        label: 'action.translate',
        icon: Languages,
        combo: 't',
        onTrigger: () => {
          actions.current.translate();
        },
        disabled: !hasTranslation || finished,
      },
      {
        id: 'listen',
        label: 'action.listen',
        icon: Volume2,
        combo: 'space',
        onTrigger: () => {
          actions.current.listen();
        },
        disabled: finished,
      },
    ],
    [actions, canHint, hasTranslation, finished],
  );

  const extra = useMemo<ShortcutDef[]>(
    () => [
      {
        id: 'lesson.primary',
        combo: 'enter',
        label: 'shortcuts.checkOrContinue',
        group: 'shortcuts.groupLesson',
        enabled: !finished,
        run: () => {
          actions.current.primary();
        },
      },
      {
        id: 'lesson.slow',
        combo: 'shift+space',
        label: 'shortcuts.listenSlow',
        group: 'shortcuts.groupLesson',
        enabled: !finished,
        run: () => {
          actions.current.slow();
        },
      },
      {
        id: 'lesson.accent',
        combo: 'a',
        label: 'shortcuts.switchAccent',
        group: 'shortcuts.groupLesson',
        enabled: !finished,
        run: () => {
          actions.current.accent();
        },
      },
      {
        id: 'lesson.undo',
        combo: 'mod+z',
        label: 'shortcuts.undoAnswer',
        group: 'shortcuts.groupLesson',
        enabled: canUndo,
        run: () => {
          actions.current.undo();
        },
      },
      {
        id: 'lesson.exit',
        combo: 'esc',
        label: 'shortcuts.exitLesson',
        group: 'shortcuts.groupLesson',
        run: () => {
          actions.current.exit();
        },
      },
    ],
    [actions, finished, canUndo],
  );
  useShortcuts(extra);

  const onStageKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    if (event.target instanceof HTMLElement && event.target.getAttribute('role') === 'radio') {
      event.preventDefault();
      primary();
    }
  };

  const progress =
    state.items.length > SEGMENT_LIMIT ? (
      <ProgressBar
        value={Math.min(state.index + 0.5, state.items.length)}
        max={state.items.length}
        label={t('lesson.progress')}
      />
    ) : (
      <SegmentedProgress segments={segments(state)} label={t('lesson.progress')} />
    );

  const exitDialog = (
    <Dialog
      open={exitOpen}
      onOpenChange={setExitOpen}
      title={t('lesson.exit.title')}
      description={t('lesson.exit.body')}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setExitOpen(false);
            }}
          >
            {t('lesson.exit.stay')}
          </Button>
          <Button
            onClick={() => {
              void navigate(exitTo);
            }}
          >
            {t('lesson.exit.confirm')}
          </Button>
        </>
      }
    />
  );

  if (finished) {
    const parts = source.summary({
      completion,
      saving: completion === null,
      state,
      navigate: (to) => {
        void navigate(to);
      },
    });
    return (
      <FocusLayout
        onClose={() => {
          void navigate(exitTo);
        }}
        progress={progress}
        reward={
          <Badge tone="saffron" numeric>
            {t('lesson.xp', { xp: completion?.xp ?? sessionXp(state) })}
          </Badge>
        }
        secondary={parts.secondary}
        primary={parts.primary}
      >
        <h1 className="sr-only">{source.title}</h1>
        {parts.body}
      </FocusLayout>
    );
  }

  if (!item) return null;
  const retries = state.retries[item.retryOf ?? item.key] ?? 0;
  const againLater =
    result !== null &&
    !result.correct &&
    result.selfRated !== true &&
    source.deps.exam !== true &&
    retries < MAX_RETRIES;
  const lastItem = state.index === state.items.length - 1 && !againLater;

  const secondary = exercise ? (
    result === null ? (
      <Button variant="tertiary" className="whitespace-nowrap" onClick={skip}>
        {t('action.skip')}
      </Button>
    ) : null
  ) : item.step.type === 'intro-word' || item.step.type === 'intro-chunk' ? (
    <Button
      variant="tertiary"
      onClick={() => {
        proceed(true);
      }}
    >
      {t('step.known')}
    </Button>
  ) : null;

  return (
    <FocusLayout
      onClose={requestExit}
      progress={progress}
      counter={`${Math.min(state.index + 1, state.items.length)}/${state.items.length}`}
      reward={
        <>
          {canUndo ? (
            <IconButton label={t('action.undo')} icon={Undo2} size="sm" onClick={doUndo} />
          ) : null}
          {sessionXp(state) > 0 ? (
            <Badge tone="saffron" numeric>
              {t('lesson.xp', { xp: sessionXp(state) })}
            </Badge>
          ) : null}
        </>
      }
      tools={tools}
      secondary={secondary}
      primary={
        exercise ? (
          <Button
            className="flex-1 whitespace-nowrap md:flex-none"
            disabled={draft === null}
            onClick={check}
          >
            {t('action.check')}
          </Button>
        ) : (
          <Button
            className="flex-1 whitespace-nowrap md:flex-none"
            onClick={() => {
              if (gate) gate.run();
              else proceed();
            }}
          >
            {gate ? t(gate.label) : t('action.continue')}
          </Button>
        )
      }
      feedback={
        exercise && result ? (
          <FeedbackSheet
            exercise={exercise}
            result={result}
            again={againLater}
            last={lastItem}
            onNext={next}
          />
        ) : null
      }
    >
      <h1 className="sr-only">{source.title}</h1>
      <div
        role="presentation"
        onKeyDown={onStageKey}
        className="mt-[clamp(0rem,6vh,3rem)] flex flex-col gap-4"
      >
        <StepGateContext.Provider value={gateApi}>
          <Stage
            item={item}
            draftSetter={setDraft}
            result={result}
            hintLevel={hintLevel}
            translation={translation}
            onSubmit={check}
          />
        </StepGateContext.Provider>
      </div>
      {exitDialog}
    </FocusLayout>
  );
}
