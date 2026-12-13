import '@/i18n/dict/games';
import '@/i18n/dict/lesson';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { useDatabase } from '@/data/db-context';
import type { Exercise } from '@/data/schemas';
import { checkAnswer, type CheckResult, type Response } from '@/engine/answer-check';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { promptAudio } from '../lesson/exercise-meta';
import { ExerciseView } from '../lesson/exercises/ExerciseView';
import { LessonEnvContext } from '../lesson/lesson-env';
import { logAttempt } from '../lesson/lesson-persistence';
import { outcomeOf } from '../lesson/outcome';
import { PlaybackProvider, useAutoplay } from '../lesson/playback';
import type { ReviewData } from '../review/review-data';
import {
  applyAnswer,
  EMPTY_TALLY,
  GAME_COPY,
  missedFromExercise,
  promptOf,
  type GameId,
  type GameInfo,
} from './game-core';
import { finishGame, type GameOutcome } from './game-data';
import { GameFrame, GameOver, GameShell, PauseNotice } from './GameParts';

function Autoplay({ text }: { text: string | null }) {
  useAutoplay(text);
  return null;
}

interface GameRunnerProps {
  gameId: GameId;
  info: GameInfo;
  titleKey: DictKey;
  exercises: readonly Exercise[];
  data: ReviewData;
  onAgain: () => void;
  autoStart?: boolean;
  delay?: number;
}

export function Rules({
  info,
  onStart,
  onClose,
  title,
}: {
  info: GameInfo;
  onStart: () => void;
  onClose: () => void;
  title: string;
}) {
  const t = useT();
  const copy = GAME_COPY[info.id];
  return (
    <GameFrame
      title={title}
      onClose={onClose}
      primary={
        <Button size="lg" className="flex-1 md:flex-none" onClick={onStart}>
          {t('games.start')}
        </Button>
      }
    >
      <div className="flex flex-col gap-5 pb-4">
        <h2 className="font-display text-title font-semibold text-ink">{title}</h2>
        <p className="measure text-read text-ink">{t(copy.body)}</p>
        <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-read text-ink-2">
          <li>{t('games.rules.time', { seconds: info.seconds })}</li>
          <li>{t('games.rules.streak')}</li>
          {info.mode === 'choice' ? (
            <li className="hidden pointer-fine:list-item">{t('games.rules.keys')}</li>
          ) : null}
          {info.id === 'hunt' || info.id === 'duel' ? <li>{t('games.rules.sound')}</li> : null}
        </ul>
      </div>
    </GameFrame>
  );
}

export function GameRunner({
  gameId,
  info,
  titleKey,
  exercises,
  data,
  onAgain,
  autoStart = false,
  delay = 700,
}: GameRunnerProps) {
  const t = useT();
  const { db } = useDatabase();
  const navigate = useNavigate();
  const [started, setStarted] = useState(autoStart);
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(info.seconds);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Response | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [tally, setTally] = useState(EMPTY_TALLY);
  const [outcome, setOutcome] = useState<GameOutcome | null>(null);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const timer = useRef<number | null>(null);
  const finished = useRef(false);
  const exercise = exercises[index];
  const over = started && (left <= 0 || exercise === undefined);
  const title = t(titleKey);
  const close = () => {
    void navigate('/games');
  };

  useEffect(() => {
    if (!started || paused || over) return;
    const tick = window.setInterval(() => {
      setLeft((value) => value - 1);
    }, 1000);
    return () => {
      window.clearInterval(tick);
    };
  }, [started, paused, over]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (!over || finished.current) return;
    finished.current = true;
    finishGame(db, gameId, tally, info.seconds - Math.max(0, left), new Date()).then(
      setOutcome,
      () => undefined,
    );
  }, [over, db, gameId, tally, info.seconds, left]);

  const check = (response: Response) => {
    if (!exercise || result) return;
    const checked = checkAnswer(exercise, response);
    setResult(checked);
    setTally((current) =>
      applyAnswer(
        current,
        checked.correct,
        checked.correct
          ? undefined
          : missedFromExercise(exercise, promptOf(exercise), checked.expected),
      ),
    );
    logAttempt(db, {
      outcome: outcomeOf(exercise, response, checked, Date.now() - shownAt),
      result: checked,
      now: new Date(),
    }).catch(() => undefined);
    timer.current = window.setTimeout(() => {
      setIndex((value) => value + 1);
      setDraft(null);
      setResult(null);
      setShownAt(Date.now());
    }, delay);
  };

  if (!started) {
    return (
      <Rules
        info={info}
        title={title}
        onClose={close}
        onStart={() => {
          setStarted(true);
          setShownAt(Date.now());
        }}
      />
    );
  }

  if (over) {
    return (
      <GameOver title={title} tally={tally} outcome={outcome} onAgain={onAgain} onClose={close} />
    );
  }

  const checkButton =
    info.mode === 'tiles' && !result ? (
      <Button
        className="flex-1 md:flex-none"
        disabled={!draft}
        onClick={() => {
          if (draft) check(draft);
        }}
      >
        {t('action.check')}
      </Button>
    ) : undefined;

  return (
    <GameShell
      title={title}
      onClose={close}
      seconds={info.seconds}
      left={left}
      tally={tally}
      paused={paused}
      onPause={() => {
        setPaused((value) => !value);
      }}
      primary={checkButton}
    >
      {paused || !exercise ? (
        <PauseNotice
          onResume={() => {
            setPaused(false);
          }}
        />
      ) : (
        <LessonEnvContext.Provider
          value={{ ctx: data.lookup, lesson: { id: gameId, titleAz: title } }}
        >
          <PlaybackProvider itemKey={exercise.id}>
            {gameId === 'hunt' ? <Autoplay text={promptAudio(exercise)} /> : null}
            <ExerciseView
              key={exercise.id}
              exercise={exercise}
              result={result}
              hintLevel={0}
              translation={null}
              onResponse={(response) => {
                setDraft(response);
                if (response && info.mode === 'choice') check(response);
              }}
              onSubmit={() => {
                if (draft) check(draft);
              }}
            />
            {info.mode === 'tiles' && result && !result.correct ? (
              <div className="mt-4 flex flex-col items-center gap-1 text-center">
                <p className="text-small text-ink-2">{t('games.train.right')}</p>
                <p lang="en" className="text-read font-semibold text-leaf">
                  {result.expected}
                </p>
              </div>
            ) : null}
            <p role="status" className="sr-only">
              {result
                ? result.correct
                  ? t('games.live.right')
                  : t('games.live.wrong', { answer: result.expected })
                : ''}
            </p>
          </PlaybackProvider>
        </LessonEnvContext.Provider>
      )}
    </GameShell>
  );
}
