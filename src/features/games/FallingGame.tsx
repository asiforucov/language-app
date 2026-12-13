import '@/i18n/dict/games';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Input } from '@/components/ui/Field';
import { useDatabase } from '@/data/db-context';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { applyAnswer, EMPTY_TALLY, GAME_COPY, type GameId, type GameInfo } from './game-core';
import { finishGame, type GameOutcome } from './game-data';
import type { FallingItem } from './game-items';
import { Rules } from './GameRunner';
import { GameOver, GameShell, PauseNotice } from './GameParts';

export const FALL_MS = 9000;
const TICK_MS = 100;
const LIVES = 3;
const HIT_MS = 350;
const MISS_MS = 1000;
const LANES = [6, 34, 20, 40, 12, 30, 24, 2] as const;
const CARD = '3.5rem';

interface FallingGameProps {
  gameId: GameId;
  info: GameInfo;
  items: readonly FallingItem[];
  onAgain: () => void;
  autoStart?: boolean;
}

export function FallingGame({ gameId, info, items, onAgain, autoStart = false }: FallingGameProps) {
  const t = useT();
  const { db } = useDatabase();
  const navigate = useNavigate();
  const [started, setStarted] = useState(autoStart);
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(info.seconds);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [fallen, setFallen] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [flash, setFlash] = useState<{ kind: 'hit' | 'miss'; word: string } | null>(null);
  const [tally, setTally] = useState(EMPTY_TALLY);
  const [outcome, setOutcome] = useState<GameOutcome | null>(null);
  const elapsed = useRef(0);
  const locked = useRef(false);
  const position = useRef(0);
  const finished = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const item = items[index];
  const over = started && (left <= 0 || lives <= 0 || item === undefined);
  const title = t(GAME_COPY[gameId].title);
  const close = () => {
    void navigate('/games');
  };

  const settle = (kind: 'hit' | 'miss', word: string, ms: number) => {
    locked.current = true;
    setFlash({ kind, word });
    window.setTimeout(() => {
      locked.current = false;
      position.current += 1;
      elapsed.current = 0;
      setFlash(null);
      setTyped('');
      setFallen(0);
      setIndex(position.current);
    }, ms);
  };

  useEffect(() => {
    if (!started || paused || over) return;
    const clock = window.setInterval(() => {
      setLeft((value) => value - 1);
    }, 1000);
    return () => {
      window.clearInterval(clock);
    };
  }, [started, paused, over]);

  useEffect(() => {
    if (!started || paused || over) return;
    const drop = window.setInterval(() => {
      if (locked.current) return;
      elapsed.current += TICK_MS;
      setFallen(elapsed.current);
      const current = items[position.current];
      if (elapsed.current >= FALL_MS && current) {
        setTally((value) =>
          applyAnswer(value, false, {
            id: current.id,
            itemId: current.id,
            prompt: current.cue,
            answer: current.answer,
          }),
        );
        setLives((value) => value - 1);
        settle('miss', current.answer, MISS_MS);
      }
    }, TICK_MS);
    return () => {
      window.clearInterval(drop);
    };
  }, [started, paused, over, items]);

  useEffect(() => {
    if (started && !paused) field.current?.focus();
  }, [started, paused, index]);

  useEffect(() => {
    if (!over || finished.current) return;
    finished.current = true;
    finishGame(db, gameId, tally, info.seconds - Math.max(0, left), new Date()).then(
      setOutcome,
      () => undefined,
    );
  }, [over, db, gameId, tally, info.seconds, left]);

  const change = (value: string) => {
    setTyped(value);
    if (!item || locked.current) return;
    if (value.trim().toLowerCase() === item.answer.toLowerCase()) {
      setTally((current) => applyAnswer(current, true));
      settle('hit', item.answer, HIT_MS);
    }
  };

  if (!started) {
    return (
      <Rules
        info={info}
        title={title}
        onClose={close}
        onStart={() => {
          setStarted(true);
        }}
      />
    );
  }

  if (over) {
    return (
      <GameOver title={title} tally={tally} outcome={outcome} onAgain={onAgain} onClose={close} />
    );
  }

  const progress = Math.min(1, fallen / FALL_MS);
  const lane = LANES[index % LANES.length] ?? 0;
  return (
    <GameShell
      title={title}
      onClose={close}
      seconds={info.seconds}
      left={left}
      tally={tally}
      lives={{ left: lives, total: LIVES }}
      paused={paused}
      onPause={() => {
        setPaused((value) => !value);
      }}
    >
      {paused ? (
        <PauseNotice
          onResume={() => {
            setPaused(false);
          }}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div
            aria-hidden="true"
            className="relative h-[clamp(8rem,calc(100dvh-22rem),16rem)] overflow-hidden rounded-m border border-line bg-indigo-soft"
          >
            <div
              className={cn(
                'absolute grid w-[min(58%,16rem)] place-items-center rounded-m border-2 px-3 text-center shadow-lift transition-[top] duration-100 ease-linear',
                flash?.kind === 'hit'
                  ? 'border-leaf bg-leaf-soft'
                  : flash?.kind === 'miss'
                    ? 'border-brick bg-brick-soft'
                    : 'border-indigo bg-paper',
              )}
              style={{
                left: `${lane}%`,
                height: CARD,
                top: `calc(${progress} * (100% - ${CARD}))`,
              }}
            >
              {flash ? (
                <span lang="en" className="text-title-s font-semibold text-ink">
                  {flash.kind === 'miss'
                    ? t('games.falling.landed', { word: flash.word })
                    : flash.word}
                </span>
              ) : (
                <span lang="az" className="text-title-s font-semibold text-ink">
                  {item?.cue}
                </span>
              )}
            </div>
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-nar/40" />
          </div>
          <p role="status" className="sr-only">
            {item && !flash ? item.cue : ''}
          </p>
          <Input
            ref={field}
            lang="en"
            value={typed}
            aria-label={t('games.falling.label')}
            placeholder={t('games.falling.label')}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={(event) => {
              change(event.target.value);
            }}
            className="text-center text-read"
          />
        </div>
      )}
    </GameShell>
  );
}
