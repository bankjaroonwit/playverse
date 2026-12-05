import { useCallback, useMemo } from 'react';
import { Navigate, useParams } from 'react-router';
import { registry } from '@/app/registry';
import type { GameManifest, GameResult } from '@/core/game/contract';
import type { PlatformOptions } from '@/core/game/controller';
import { GameHost } from '@/core/game/GameHost';
import { reportedTouchPoints } from '@/core/input';
import { GameArt, hasArt } from '@/features/library/GameArt';
import { coverColor } from '@/features/library/gameColors';
import { useSession, type ActiveSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { useLeaveGame } from './returnPoint';

/** Game Screen. Requires a session prepared by Game Configuration, Quick Play or Rematch. */
export default function PlayPage() {
  const { id = '' } = useParams();
  const game = registry.get(id);
  const active = useSession((s) => s.active);
  if (!game) return <Navigate to="/library" replace />;
  if (!active || active.gameId !== game.id) return <Navigate to={`/configure/${game.id}`} replace />;
  // A new seed (rematch) remounts the game.
  return <PlaySession key={`${active.config.seed}:${active.retry ?? 0}`} game={game} session={active} />;
}

function PlaySession({ game, session }: { game: GameManifest; session: ActiveSession }) {
  const leave = useLeaveGame(game.id);
  const recordResult = useSession((s) => s.recordResult);
  const measured = useSettings((s) => s.measuredTouchPoints);

  const platform = useMemo<PlatformOptions>(
    () => ({
      maxTouchPoints: measured ?? reportedTouchPoints(),
      soundEnabled: () => useSettings.getState().sound,
      hapticsEnabled: () => useSettings.getState().haptics,
    }),
    [measured],
  );

  // Leaving drops Player Setup / Game Configuration from history, so Back afterwards
  // goes to the library or home rather than to the configuration page.
  const onExit = useCallback(() => leave(), [leave]);
  const onFinish = useCallback(
    (result: GameResult) => {
      void recordResult(session, result).then(() => leave('/results'));
    },
    [leave, recordResult, session],
  );

  return (
    <GameHost
      manifest={game}
      session={session.config}
      platform={platform}
      onExit={onExit}
      onFinish={onFinish}
      art={
        hasArt(game.id) ? <GameArt id={game.id} emoji={game.emoji} className="h-full w-full" /> : undefined
      }
      accent={coverColor(game)}
    />
  );
}
