import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { registry } from '@/app/registry';
import { MODES } from '@/core/game/contract';
import { useI18n } from '@/core/i18n';
import { formatScore } from '@/core/score';
import { highScoresRepo, type HighScoreTable } from '@/core/storage';
import { GameArt } from '@/features/library/GameArt';
import { usePlayers } from '@/stores/players';
import { Badge, ButtonLink, CATEGORY_STYLE, Card, Icon } from '@/ui';
import { PageHeader } from './PageHeader';
import { markReturnPoint } from './returnPoint';

export default function GameDetailsPage() {
  const { id = '' } = useParams();
  const { t, l } = useI18n();
  const game = registry.get(id);
  const hasRoster = usePlayers((s) => s.roster.length > 0);
  const [scores, setScores] = useState<HighScoreTable | null>(null);

  useEffect(() => markReturnPoint(id), [id]);

  useEffect(() => {
    let alive = true;
    void highScoresRepo
      .get(id)
      .then((t) => alive && setScores(t ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [id]);

  if (!game) {
    return (
      <div>
        <PageHeader title={t.details.notFound} back />
        <ButtonLink to="/library" variant="secondary">
          {t.results.toLibrary}
        </ButtonLink>
      </div>
    );
  }

  const cat = CATEGORY_STYLE[game.category];
  const [minS, maxS] = game.sessionLengthSec;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={l(game.name)} back />
      <Card
        className="flex h-48 items-center justify-center text-8xl"
        style={{ backgroundColor: `${cat.hex}26` }}
      >
        <GameArt id={game.id} emoji={game.emoji} className="h-full w-full max-w-sm" />
      </Card>
      <div className="flex flex-wrap gap-2">
        <Badge color={cat.hex}>
          {cat.emoji} {t.category[game.category]}
        </Badge>
        {game.dev && <Badge className="bg-ink text-white">{t.common.devOnly}</Badge>}
      </div>
      <p className="text-lg">{l(game.description)}</p>

      <Card className="grid gap-3 shadow-none">
        <div>
          <h2 className="text-sm text-ink-soft">{t.details.modes}</h2>
          <ul className="mt-1 flex flex-wrap gap-2">
            {MODES.filter((m) => game.modes[m]).map((m) => {
              const s = game.modes[m]!;
              return (
                <li key={m} className="rounded-pill bg-surface-2 px-3 py-1 text-sm">
                  {t.mode[m]} · {t.common.players(s.minPlayers, s.maxPlayers)}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex gap-8">
          <div>
            <h2 className="text-sm text-ink-soft">{t.details.orientations}</h2>
            <p>{game.orientations.map((o) => t.orientation[o]).join(' / ')}</p>
          </div>
          <div>
            <h2 className="text-sm text-ink-soft">{t.details.length}</h2>
            <p className="inline-flex items-center gap-1">
              <Icon name="clock" size={18} />
              {t.common.minutes(Math.max(1, Math.round(minS / 60)), Math.max(1, Math.round(maxS / 60)))}
            </p>
          </div>
        </div>
      </Card>

      <Card className="shadow-none">
        <h2 className="mb-2 text-lg">{t.details.highScores}</h2>
        {!scores?.entries.length ? (
          <p className="text-sm text-ink-soft">{t.details.noScores}</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {scores.entries.slice(0, 5).map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex items-center gap-3">
                <span className="w-6 font-display text-ink-soft">{i + 1}</span>
                <span className="flex-1 truncate">{e.name}</span>
                <span className="font-display tabular-nums">
                  {scores.scoreUnit ? formatScore(e.score, scores.scoreUnit) : e.score}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <ButtonLink to={hasRoster ? `/configure/${game.id}` : `/setup/${game.id}`} size="lg" icon="play" block>
        {t.common.play}
      </ButtonLink>
    </div>
  );
}
