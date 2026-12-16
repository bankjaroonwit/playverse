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
import { FavoriteButton } from '@/features/library/FavoriteButton';
import { BackButton, PageHeader } from './PageHeader';
import { coverColor } from '@/features/library/gameColors';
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

  const modes = MODES.filter((m) => game.modes[m]);

  return (
    <div className="flex flex-col gap-5">
      <div
        className="relative -mx-4 -mt-3 flex h-64 items-end justify-center overflow-hidden rounded-b-[2.25rem] px-4 pt-14 pb-4 text-8xl"
        style={{ backgroundColor: coverColor(game) }}
      >
        <BackButton className="absolute top-3 left-4 bg-white/85" />
        <FavoriteButton gameId={game.id} className="absolute top-3 right-4 size-11" />
        <GameArt id={game.id} emoji={game.emoji} className="h-full w-full max-w-sm" />
      </div>

      <div>
        <h1 className="text-3xl leading-tight">{l(game.name)}</h1>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          <span className="rounded-pill bg-surface px-3 py-1 shadow-pop-sm">
            {cat.emoji} {t.category[game.category]}
          </span>
          <span className="inline-flex items-center gap-1 rounded-pill bg-surface px-3 py-1 shadow-pop-sm">
            <Icon name="clock" size={16} />
            {t.common.minutes(Math.max(1, Math.round(minS / 60)), Math.max(1, Math.round(maxS / 60)))}
          </span>
          <span className="rounded-pill bg-surface px-3 py-1 shadow-pop-sm">
            {game.orientations.map((o) => t.orientation[o]).join(' / ')}
          </span>
          {game.dev && <Badge className="bg-ink text-white">{t.common.devOnly}</Badge>}
        </div>
      </div>

      <p className="text-lg leading-relaxed">{l(game.description)}</p>

      <Card>
        <h2 className="text-sm text-ink-soft">{t.details.modes}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {modes.map((m) => {
            const s = game.modes[m]!;
            return (
              <li key={m} className="flex items-center justify-between gap-3">
                <span className="font-medium">{t.mode[m]}</span>
                <span className="inline-flex items-center gap-1 text-sm text-ink-soft">
                  <Icon name="users" size={16} /> {t.common.players(s.minPlayers, s.maxPlayers)}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-2 text-lg">{t.details.highScores}</h2>
        {!scores?.entries.length ? (
          <p className="text-sm text-ink-soft">{t.details.noScores}</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {scores.entries.slice(0, 5).map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex items-center gap-3">
                <span
                  className={
                    'grid size-7 place-items-center rounded-full font-display text-sm ' +
                    (i === 0 ? 'bg-sun' : 'bg-surface-2 text-ink-soft')
                  }
                >
                  {i + 1}
                </span>
                <span className="flex-1 truncate">{e.name}</span>
                <span className="font-display tabular-nums">
                  {scores.scoreUnit ? formatScore(e.score, scores.scoreUnit) : e.score}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="bottom-above-nav sticky z-20 mt-2">
        <ButtonLink
          to={hasRoster ? `/configure/${game.id}` : `/setup/${game.id}`}
          size="lg"
          icon="play"
          block
          className="shadow-lift"
        >
          {t.common.play}
        </ButtonLink>
      </div>
    </div>
  );
}
