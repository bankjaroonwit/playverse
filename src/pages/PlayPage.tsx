import { useCallback, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { registry } from '@/app/registry';
import type { GameManifest, GameResult, Mode } from '@/core/game/contract';
import type { SessionConfig } from '@/core/game/controller';
import { GameHost } from '@/core/game/GameHost';
import { useI18n } from '@/core/i18n';
import type { Dictionary } from '@/core/i18n/types';
import { randomSeed } from '@/core/services';
import { guestPlayers, useSession } from '@/stores/session';

/**
 * Stage 1: default configuration (first supported mode, minimum players, default settings).
 * Player Setup and Game Configuration replace this in Stage 2.
 */
function defaultSession(game: GameManifest, t: Dictionary): SessionConfig {
  const mode = (Object.keys(game.modes) as Mode[])[0]!;
  const players = guestPlayers(game.modes[mode]!.minPlayers, t);
  const settings = Object.fromEntries((game.settings ?? []).map((s) => [s.id, s.default]));
  return { mode, players, settings, modifiers: [], seed: randomSeed() };
}

export default function PlayPage() {
  const { id = '' } = useParams();
  const game = registry.get(id);
  if (!game) return <Navigate to="/library" replace />;
  return <PlaySession key={id} game={game} />;
}

function PlaySession({ game }: { game: GameManifest }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const setLastResult = useSession((s) => s.setLastResult);
  const [session] = useState(() => defaultSession(game, t));

  const onExit = useCallback(() => navigate(`/games/${game.id}`, { replace: true }), [navigate, game.id]);
  const onFinish = useCallback(
    (result: GameResult) => {
      setLastResult({ gameId: game.id, mode: session.mode, players: session.players, result });
      navigate('/results', { replace: true });
    },
    [game.id, navigate, session, setLastResult],
  );

  return <GameHost manifest={game} session={session} onExit={onExit} onFinish={onFinish} />;
}
