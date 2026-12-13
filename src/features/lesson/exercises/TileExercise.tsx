import { Delete } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useShortcuts, type ShortcutDef } from '@/app/shortcuts';
import { IconButton } from '@/components/ui/IconButton';
import type { Exercise } from '@/data/schemas';
import { createRng } from '@/engine/rng';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useLessonEnv } from '../lesson-env';
import { PlayBar } from '../PlayBar';
import type { ViewProps } from './types';

export type TileType = 'build-sentence' | 'reorder' | 'spell-scramble' | 'order-events';
export type TileExerciseData = Extract<Exercise, { type: TileType }>;

interface Tile {
  id: number;
  text: string;
  position: number;
}

interface Model {
  tiles: Tile[];
  correct: number[];
  needAll: boolean;
}

function scrambled(items: Tile[], seed: string, avoid: string): Tile[] {
  const rng = createRng(seed);
  let order = rng.shuffle(items);
  for (
    let attempt = 0;
    attempt < 5 && order.map((tile) => tile.text).join(' ') === avoid;
    attempt += 1
  ) {
    order = rng.shuffle(items);
  }
  return order;
}

function buildModel(exercise: TileExerciseData): Model {
  if (exercise.type === 'build-sentence') {
    const reference = exercise.accepted[0] ?? [];
    const texts = [...exercise.tiles, ...exercise.distractors];
    const items = texts.map((text, id) => ({ id, text, position: id }));
    const pool = [...items];
    const correct = reference.map((word) => {
      const at = pool.findIndex((tile) => tile.text === word);
      const [found] = pool.splice(at, 1);
      return found?.id ?? 0;
    });
    return {
      tiles: scrambled(items, exercise.id, reference.join(' ')),
      correct,
      needAll: false,
    };
  }
  if (exercise.type === 'reorder') {
    const items = exercise.chunks.map((text, id) => ({ id, text, position: id }));
    return {
      tiles: scrambled(items, exercise.id, exercise.chunks.join(' ')),
      correct: exercise.accepted[0] ?? items.map((tile) => tile.id),
      needAll: true,
    };
  }
  if (exercise.type === 'order-events') {
    const items = exercise.events.map((text, id) => ({ id, text, position: id }));
    return {
      tiles: scrambled(items, exercise.id, exercise.events.join(' ')),
      correct: items.map((tile) => tile.id),
      needAll: true,
    };
  }
  const letters = [...exercise.word.toLowerCase()];
  const items = letters.map((text, id) => ({ id, text, position: id }));
  return {
    tiles: scrambled(items, exercise.id, letters.join(' ')),
    correct: items.map((tile) => tile.id),
    needAll: true,
  };
}

function nextCorrect(model: Model, placed: readonly number[]): number | null {
  const byText = new Map(model.tiles.map((tile) => [tile.id, tile.text]));
  for (let index = 0; index < model.correct.length; index += 1) {
    const wanted = model.correct[index];
    if (wanted === undefined) return null;
    if (placed[index] === undefined) return wanted;
    if (byText.get(placed[index] as number) !== byText.get(wanted)) return null;
  }
  return null;
}

function Meaning({ exercise }: { exercise: TileExerciseData }) {
  const { ctx } = useLessonEnv();
  if (exercise.type !== 'spell-scramble') return null;
  const target = exercise.targets.map((id) => ctx.sense(id)).find((hit) => hit !== undefined);
  if (!target) return null;
  return (
    <p lang="az" className="text-read text-ink-2">
      {target.sense.meaningAz[0]}
    </p>
  );
}

export function TileExercise({
  exercise,
  result,
  hintLevel,
  onResponse,
}: ViewProps<TileExerciseData>) {
  const t = useT();
  const model = useMemo(() => buildModel(exercise), [exercise]);
  const [chosen, setChosen] = useState<number[]>([]);

  const locked = useMemo(() => {
    const first = model.correct[0];
    return hintLevel >= 2 && first !== undefined ? [first] : [];
  }, [hintLevel, model.correct]);

  const placed = useMemo(
    () => [...locked, ...chosen.filter((id) => !locked.includes(id))],
    [locked, chosen],
  );
  const checked = result !== null;
  const pool = model.tiles.filter((tile) => !placed.includes(tile.id));
  const hinted = hintLevel >= 1 && !checked ? nextCorrect(model, placed) : null;

  const publish = useCallback(
    (next: readonly number[]) => {
      const byId = new Map(model.tiles.map((tile) => [tile.id, tile]));
      const tiles = next
        .map((id) => byId.get(id))
        .filter((tile): tile is Tile => tile !== undefined);
      const complete = !model.needAll || tiles.length === model.tiles.length;
      if (tiles.length === 0 || !complete) {
        onResponse(null);
        return;
      }
      if (exercise.type === 'build-sentence') {
        onResponse({ kind: 'tiles', tiles: tiles.map((tile) => tile.text) });
      } else if (exercise.type === 'reorder' || exercise.type === 'order-events') {
        onResponse({ kind: 'order', order: tiles.map((tile) => tile.position) });
      } else {
        onResponse({ kind: 'text', text: tiles.map((tile) => tile.text).join('') });
      }
    },
    [exercise.type, model, onResponse],
  );

  const add = (id: number) => {
    if (checked) return;
    const next = [...chosen, id];
    setChosen(next);
    publish([...locked, ...next.filter((value) => !locked.includes(value))]);
  };

  const remove = useCallback(
    (id: number) => {
      if (checked || locked.includes(id)) return;
      const next = chosen.filter((value) => value !== id);
      setChosen(next);
      publish([...locked, ...next.filter((value) => !locked.includes(value))]);
    },
    [checked, chosen, locked, publish],
  );

  const removeLast = useCallback(() => {
    const last = chosen.at(-1);
    if (last !== undefined) remove(last);
  }, [chosen, remove]);

  const defs = useMemo<ShortcutDef[]>(
    () => [
      {
        id: 'lesson.tiles.removeLast',
        combo: 'backspace',
        label: 'shortcuts.removeLastTile',
        group: 'shortcuts.groupLesson',
        enabled: !checked && chosen.length > 0,
        run: removeLast,
      },
    ],
    [checked, chosen.length, removeLast],
  );
  useShortcuts(defs);

  const byId = new Map(model.tiles.map((tile) => [tile.id, tile]));
  const tone = !checked
    ? 'border-line-strong bg-paper'
    : result.status === 'wrong'
      ? 'border-brick bg-brick-soft'
      : 'border-leaf bg-leaf-soft';
  const letters = exercise.type === 'spell-scramble';

  return (
    <>
      {exercise.type === 'build-sentence' && exercise.az ? (
        <p lang="az" className="text-title font-semibold text-ink">
          {exercise.az}
        </p>
      ) : null}
      {letters ? (
        <div className="flex flex-col items-center gap-2">
          <Meaning exercise={exercise} />
          <PlayBar text={exercise.word} hideText />
        </div>
      ) : null}
      <div
        role="group"
        aria-label={t('ex.yourSentence')}
        className={cn(
          'flex min-h-16 w-full flex-wrap items-center justify-center gap-2 rounded-m border-2 border-dashed p-3',
          tone,
        )}
      >
        {placed.length === 0 ? (
          <span className="text-read text-ink-3">{t('ex.yourSentence')}</span>
        ) : (
          placed.map((id) => {
            const tile = byId.get(id);
            if (!tile) return null;
            const fixed = locked.includes(id);
            return (
              <button
                key={id}
                type="button"
                disabled={checked || fixed}
                onClick={() => {
                  remove(id);
                }}
                lang="en"
                className={cn(
                  'min-h-11 min-w-11 rounded-xs border border-indigo bg-indigo-soft px-3 text-read font-medium text-ink transition-colors fast hover:bg-mist disabled:cursor-default',
                  letters && 'min-w-11 px-2 text-title-s',
                  fixed && 'border-saffron bg-saffron-soft',
                )}
              >
                {tile.text}
              </button>
            );
          })
        )}
        {!checked && chosen.length > 0 ? (
          <IconButton
            label={t('ex.removeLast')}
            icon={Delete}
            tooltip={false}
            onClick={removeLast}
            className="ml-auto"
          />
        ) : null}
      </div>
      <div
        role="group"
        aria-label={t('ex.tiles')}
        className="flex w-full flex-wrap justify-center gap-2"
      >
        {pool.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={checked}
            onClick={() => {
              add(tile.id);
            }}
            lang="en"
            data-hint={hinted === tile.id ? 'next' : undefined}
            className={cn(
              'min-h-11 min-w-11 rounded-xs border border-line-strong bg-paper px-3 text-read text-ink shadow-[0_2px_0_var(--line-strong)] transition-colors fast hover:bg-mist disabled:opacity-50',
              letters && 'min-w-11 px-2 text-title-s',
              hinted === tile.id &&
                'border-saffron bg-saffron-soft shadow-[0_0_0_2px_var(--saffron)]',
            )}
          >
            {tile.text}
          </button>
        ))}
      </div>
    </>
  );
}
