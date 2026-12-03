import { useCallback, useMemo } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { registry } from '@/app/registry';
import type { GameManifest, GameResult } from '@/core/game/contract';
import type { PlatformOptions } from '@/core/game/controller';
import { GameHost } from '@/core/game/GameHost';
import { reportedTouchPoints } from '@/core/input';
import { useSession, type ActiveSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';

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
  const navigate = useNavigate();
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

  const onExit = useCallback(() => navigate(`/games/${game.id}`, { replace: true }), [navigate, game.id]);
  const onFinish = useCallback(
    (result: GameResult) => {
      void recordResult(session, result).then(() => navigate('/results', { replace: true }));
    },
    [navigate, recordResult, session],
  );

  return (
    <GameHost
      manifest={game}
      session={session.config}
      platform={platform}
      onExit={onExit}
      onFinish={onFinish}
    />
  );
}
