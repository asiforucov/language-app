import { useEffect, useMemo, useState } from 'react';
import { ChoiceList, type Choice } from '@/components/ChoiceList';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Textarea } from '@/components/ui/Field';
import type { Exercise } from '@/data/schemas';
import { checkWriting } from '@/engine/error-patterns';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useLessonEnv } from '../lesson-env';
import { usePlayback } from '../playback';
import { PlayBar } from '../PlayBar';
import type { ViewProps } from './types';
import { WritingChecks } from './WritingChecks';

export type SelfType = 'speak-aloud' | 'timed-talk' | 'free-write' | 'shadow';
export type SelfExerciseData = Extract<Exercise, { type: SelfType }>;

const RATING_KEYS: Record<1 | 2 | 3 | 4, DictKey> = {
  1: 'ex.rate1',
  2: 'ex.rate2',
  3: 'ex.rate3',
  4: 'ex.rate4',
};

export function RatingScale({
  picked,
  locked,
  onPick,
}: {
  picked: string;
  locked: boolean;
  onPick: (rating: 1 | 2 | 3 | 4) => void;
}) {
  const t = useT();
  const choices: Choice[] = ([1, 2, 3, 4] as const).map((rating) => ({
    value: String(rating),
    label: t(RATING_KEYS[rating]),
    lang: 'az',
  }));
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-read text-ink-2">{t('ex.rateYourself')}</p>
      <ChoiceList
        aria-label={t('ex.rateYourself')}
        choices={choices}
        value={picked}
        locked={locked}
        onValueChange={(value) => {
          onPick(Number(value) as 1 | 2 | 3 | 4);
        }}
      />
    </div>
  );
}

function Shadow({
  exercise,
  result,
  onResponse,
}: ViewProps<Extract<SelfExerciseData, { type: 'shadow' }>>) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const [index, setIndex] = useState(0);
  const [rating, setRating] = useState('');
  const lines = useMemo(
    () =>
      exercise.lineIds.flatMap((id) => {
        for (const dialogue of ctx.dialogues) {
          const found = dialogue.lines.find((line) => line.id === id);
          if (found) return [found];
        }
        return [];
      }),
    [ctx.dialogues, exercise.lineIds],
  );
  const line = lines[index];
  const finished = line === undefined || result !== null;
  return (
    <>
      {line && result === null ? (
        <div className="flex flex-col items-center gap-3">
          <p className="tabular text-small text-ink-2">
            {t('ex.shadowStep', { current: index + 1, total: lines.length })}
          </p>
          <p lang="en" className="text-title font-semibold text-ink">
            {line.en}
          </p>
          <p lang="az" className="text-read text-ink-2">
            {line.az}
          </p>
          <PlayBar text={line.en} />
        </div>
      ) : null}
      {line && result === null ? (
        <Button
          variant="secondary"
          onClick={() => {
            setIndex((value) => value + 1);
          }}
        >
          {t('ex.repeatedIt')}
        </Button>
      ) : null}
      {finished ? (
        <RatingScale
          picked={rating}
          locked={result !== null}
          onPick={(value) => {
            setRating(String(value));
            onResponse({ kind: 'self', rating: value });
          }}
        />
      ) : null}
    </>
  );
}

function SpeakAloud({
  exercise,
  result,
  onResponse,
}: ViewProps<Extract<SelfExerciseData, { type: 'speak-aloud' }>>) {
  const t = useT();
  const { play } = usePlayback();
  const [rated, setRated] = useState(false);
  const [rating, setRating] = useState('');
  const showRating = rated || result !== null;
  const hidden = exercise.reveal === true && !showRating;
  return (
    <>
      <div className="flex flex-col items-center gap-3">
        {hidden ? (
          <p lang="az" className="text-title font-semibold text-ink">
            {exercise.az}
          </p>
        ) : (
          <>
            <p lang="en" className="text-title font-semibold text-ink">
              {exercise.en}
            </p>
            <p lang="az" className="text-read text-ink-2">
              {exercise.az}
            </p>
            <PlayBar text={exercise.en} />
          </>
        )}
      </div>
      {showRating ? (
        <RatingScale
          picked={rating}
          locked={result !== null}
          onPick={(value) => {
            setRating(String(value));
            onResponse({ kind: 'self', rating: value });
          }}
        />
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            void play(exercise.en);
            setRated(true);
          }}
        >
          {hidden ? t('ex.saidThenShow') : t('ex.saidIt')}
        </Button>
      )}
    </>
  );
}

function TimedTalk({
  exercise,
  result,
  onResponse,
}: ViewProps<Extract<SelfExerciseData, { type: 'timed-talk' }>>) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const rounds = exercise.seconds.length > 0 ? exercise.seconds : [30];
  const [round, setRound] = useState(0);
  const total = rounds[round] ?? 30;
  const [status, setStatus] = useState<'idle' | 'running' | 'done'>('idle');
  const [left, setLeft] = useState(total);
  const [rating, setRating] = useState('');
  const [ticked, setTicked] = useState<boolean[]>(() => exercise.checklistAz.map(() => false));
  const chunks = exercise.chunkIds
    .map((id) => ctx.chunks.get(id)?.text)
    .filter((text): text is string => text !== undefined);

  useEffect(() => {
    if (status !== 'running') return;
    const timer = window.setInterval(() => {
      setLeft((value) => value - 1);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [status]);

  const roundDone = status === 'done' || (status === 'running' && left <= 0);
  const lastRound = round >= rounds.length - 1;
  const finished = roundDone && lastRound;
  const showRating = finished || result !== null;

  return (
    <>
      <div className="flex flex-col items-center gap-2">
        <p lang="en" className="text-title font-semibold text-ink">
          {exercise.topicEn}
        </p>
        <p lang="az" className="text-read text-ink-2">
          {exercise.topicAz}
        </p>
        {chunks.length > 0 ? (
          <ul className="flex flex-wrap justify-center gap-2" aria-label={t('ex.usefulChunks')}>
            {chunks.map((chunk) => (
              <li
                key={chunk}
                lang="en"
                className="rounded-full bg-saffron-soft px-3 py-1 text-small text-ink"
              >
                {chunk}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {!showRating ? (
        <div className="flex flex-col items-center gap-3">
          {rounds.length > 1 ? (
            <p className="tabular text-small text-ink-2">
              {t('ex.roundOf', { current: round + 1, total: rounds.length })}
            </p>
          ) : null}
          {status === 'running' && !roundDone ? (
            <p role="timer" aria-live="off" className="tabular font-display text-title text-ink">
              {t('ex.timeLeft', { seconds: Math.max(0, left) })}
            </p>
          ) : null}
          {roundDone ? (
            <Button
              onClick={() => {
                const next = round + 1;
                setRound(next);
                setStatus('idle');
                setLeft(rounds[next] ?? total);
              }}
            >
              {t('ex.nextRound', { seconds: rounds[round + 1] ?? total })}
            </Button>
          ) : status === 'idle' ? (
            <Button
              onClick={() => {
                setStatus('running');
              }}
            >
              {t('ex.startTimer', { seconds: total })}
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                setStatus('done');
              }}
            >
              {t('ex.finishedTalking')}
            </Button>
          )}
        </div>
      ) : (
        <div className="flex w-full flex-col gap-4 text-left">
          <ul className="flex flex-col gap-2">
            {exercise.checklistAz.map((item, index) => (
              <li key={item}>
                <label className="flex items-start gap-3 text-read text-ink">
                  <Checkbox
                    checked={ticked[index] ?? false}
                    disabled={result !== null}
                    onCheckedChange={(value) => {
                      setTicked((current) =>
                        current.map((on, at) => (at === index ? value === true : on)),
                      );
                    }}
                  />
                  <span lang="az">{item}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="rounded-m bg-mist p-3">
            <p className="text-small font-medium text-ink-2">{t('ex.model')}</p>
            <p lang="en" className="text-read text-ink">
              {exercise.model}
            </p>
            <PlayBar text={exercise.model} primary={false} className="mt-2 justify-start" />
          </div>
          <RatingScale
            picked={rating}
            locked={result !== null}
            onPick={(value) => {
              setRating(String(value));
              onResponse({ kind: 'self', rating: value });
            }}
          />
        </div>
      )}
    </>
  );
}

function FreeWrite({
  exercise,
  result,
  onResponse,
}: ViewProps<Extract<SelfExerciseData, { type: 'free-write' }>>) {
  const t = useT();
  const [text, setText] = useState('');
  const [rating, setRating] = useState('');
  const [ticked, setTicked] = useState<boolean[]>(() => exercise.checklistAz.map(() => false));
  const report = useMemo(
    () =>
      checkWriting(text, {
        minWords: exercise.minWords,
        maxWords: exercise.maxWords,
        requiredChunks: exercise.requiredChunks,
        level: exercise.cefr,
      }),
    [text, exercise],
  );
  const written = text.trim() !== '';

  return (
    <>
      <div className="flex flex-col items-center gap-2">
        <p lang="az" className="text-title font-semibold text-ink">
          {exercise.promptAz}
        </p>
        <p lang="en" className="text-read text-ink-2">
          {exercise.promptEn}
        </p>
      </div>
      <div className="flex w-full flex-col gap-2 text-left">
        <Textarea
          lang="en"
          value={text}
          readOnly={result !== null}
          rows={5}
          aria-label={t('ex.writeHere')}
          placeholder={t('ex.writeHere')}
          autoCapitalize="sentences"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => {
            setText(event.target.value);
            setRating('');
            onResponse(null);
          }}
        />
        <WritingChecks
          report={report}
          minWords={exercise.minWords}
          maxWords={exercise.maxWords}
          written={written}
        />
      </div>
      {written ? (
        <div className="flex w-full flex-col gap-4 text-left">
          <ul className="flex flex-col gap-2">
            {exercise.checklistAz.map((item, index) => (
              <li key={item}>
                <label className="flex items-start gap-3 text-read text-ink">
                  <Checkbox
                    checked={ticked[index] ?? false}
                    disabled={result !== null}
                    onCheckedChange={(value) => {
                      setTicked((current) =>
                        current.map((on, at) => (at === index ? value === true : on)),
                      );
                    }}
                  />
                  <span lang="az">{item}</span>
                </label>
              </li>
            ))}
          </ul>
          {result !== null ? (
            <div className={cn('flex flex-col gap-3 rounded-m bg-mist p-3')}>
              <p className="text-small font-medium text-ink-2">{t('ex.model')}</p>
              {exercise.models.map((model) => (
                <p key={model} lang="en" className="text-read text-ink">
                  {model}
                </p>
              ))}
              <ul className="flex flex-col gap-1 text-small text-ink-2">
                {exercise.rubric.map((row) => (
                  <li key={row.criterionAz}>
                    <span className="font-medium text-ink">{row.criterionAz}</span>
                    {`: ${row.levelsAz.join(' / ')}`}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <RatingScale
            picked={rating}
            locked={result !== null}
            onPick={(value) => {
              setRating(String(value));
              onResponse({ kind: 'self', rating: value });
            }}
          />
        </div>
      ) : null}
    </>
  );
}

export function SelfRatedExercise(props: ViewProps<SelfExerciseData>) {
  const { exercise } = props;
  if (exercise.type === 'speak-aloud') return <SpeakAloud {...props} exercise={exercise} />;
  if (exercise.type === 'timed-talk') return <TimedTalk {...props} exercise={exercise} />;
  if (exercise.type === 'shadow') return <Shadow {...props} exercise={exercise} />;
  return <FreeWrite {...props} exercise={exercise} />;
}
