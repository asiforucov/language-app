import '@/i18n/dict/games';
import { Gamepad2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import type { ReviewData } from '../review/review-data';
import { FallingGame } from './FallingGame';
import { GAME_COPY, gameInfo, type GameId, type GameInfo } from './game-core';
import { loadGameSetup } from './game-data';
import { buildGameItems, isPlayable, type GameItems } from './game-items';
import { GameRunner } from './GameRunner';
import { GameFrame } from './GameParts';

const ITEMS: Record<GameId, number> = {
  speed: 60,
  hunt: 40,
  duel: 40,
  trap: 24,
  article: 30,
  lego: 24,
  train: 12,
  falling: 40,
};

interface Loaded {
  info: GameInfo;
  items: GameItems;
  data: ReviewData;
}

async function load(db: NarDb, info: GameInfo): Promise<Loaded> {
  const setup = await loadGameSetup(db, content);
  const seed = `${info.id}-${Date.now().toString(36)}`;
  return { info, data: setup.data, items: buildGameItems(info, setup.input, ITEMS[info.id], seed) };
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const location = useLocation();
  const navigate = useNavigate();
  const { gameId = '' } = useParams();
  const info = gameInfo(gameId);
  const [round, setRound] = useState(0);
  const roundKey = `${location.key}-${round}`;
  const loaded = useAsync(
    () => (info ? load(db, info) : Promise.resolve(null)),
    [db, info?.id, roundKey],
  );
  const again = () => {
    setRound((value) => value + 1);
  };
  const close = () => {
    void navigate('/games');
  };
  const title = info ? t(GAME_COPY[info.id].title) : t('nav.games');

  if (!info || loaded.status === 'error' || (loaded.status === 'ready' && loaded.data === null)) {
    return (
      <GameFrame title={title} onClose={close}>
        <EmptyState
          fill
          icon={Gamepad2}
          title={t('games.error')}
          action={
            <Button asChild>
              <Link to="/games">{t('games.back')}</Link>
            </Button>
          }
        />
      </GameFrame>
    );
  }
  if (loaded.status === 'loading') {
    return (
      <GameFrame title={title} onClose={close}>
        <Skeleton className="h-64 w-full" />
      </GameFrame>
    );
  }
  const ready = loaded.data;
  if (ready === null) return null;
  if (!isPlayable(ready.info, ready.items)) {
    return (
      <GameFrame title={title} onClose={close}>
        <EmptyState
          fill
          icon={Gamepad2}
          title={t('games.notReady.title')}
          description={t('games.notReady')}
          action={
            <Button asChild>
              <Link to="/today">{t('games.continue')}</Link>
            </Button>
          }
        />
      </GameFrame>
    );
  }
  return ready.info.mode === 'falling' ? (
    <FallingGame
      key={roundKey}
      gameId={ready.info.id}
      info={ready.info}
      items={ready.items.falling}
      onAgain={again}
      autoStart={round > 0}
    />
  ) : (
    <GameRunner
      key={roundKey}
      gameId={ready.info.id}
      info={ready.info}
      titleKey={GAME_COPY[ready.info.id].title}
      exercises={ready.items.exercises}
      data={ready.data}
      onAgain={again}
      autoStart={round > 0}
    />
  );
}
