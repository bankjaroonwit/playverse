import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { getOrientation } from '@/core/orientation';
import { colorById } from '@/core/players';
import { tournamentsRepo, type TournamentRecord } from '@/core/storage';
import { fitsPlayerCount } from '@/core/session';
import { DailyCard } from '@/features/daily-challenge/DailyCard';
import { useRecentHistory } from '@/features/history/useHistory';
import { GameCard } from '@/features/library/GameCard';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { pickQuickGame, quickSession } from '@/features/quickplay/quickStart';
import { formatScore } from '@/core/score';
import { useSession } from '@/stores/session';
import { CATEGORIES } from '@/core/game/contract';
import { Avatar, Button, ButtonLink, CATEGORY_STYLE, Card, Icon, StageNotice } from '@/ui';

/** Day number at app load: the featured game rotates daily. */
const TODAY = Math.floor(Date.now() / 86_400_000);

/** Event-time helper (outside the component so render stays pure). */
const randomItem = <T,>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

export default function HomePage() {
  const { t, l } = useI18n();
  const navigate = useNavigate();
  const games = registry.list();
  const realGames = games.filter((g) => !g.dev);
  const featured = realGames.length ? realGames[TODAY % realGames.length] : games[0];
  const partyGames = realGames.filter((g) => g.category === 'party');
  const roster = useRosterPlayers();
  const choices = useSession((s) => s.choices);
  const startSession = useSession((s) => s.start);
  const recent = useRecentHistory(5);
  const [ongoing, setOngoing] = useState<TournamentRecord | null>(null);

  useEffect(() => {
    let alive = true;
    void tournamentsRepo
      .all()
      .then((all) => alive && setOngoing(all.find((x) => x.finishedAt === null) ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  /** Quick Play: random game that fits the current players and orientation, straight into play. */
  const quickPlay = () => {
    if (roster.length === 0) return navigate('/setup?quick=1');
    const pick = pickQuickGame(games, roster.length, getOrientation());
    const session = pick && quickSession(pick, roster, choices[pick.id]);
    if (!pick || !session) return navigate('/library');
    startSession(session);
    navigate(`/play/${pick.id}`);
  };

  /** Random game: one the current players can play together when there is a roster. */
  const randomGame = () => {
    const fitting = roster.length ? realGames.filter((g) => fitsPlayerCount(g, roster.length)) : [];
    const pool = fitting.length ? fitting : realGames.length ? realGames : games;
    const pick = randomItem(pool);
    if (pick) navigate(`/games/${pick.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="pt-2">
        <p className="font-display text-4xl tracking-tight">
          PLAY<span className="text-pop">VERSE</span>
        </p>
        <p className="mt-1 text-ink-soft">{t.common.tagline}</p>
      </section>

      <Card className="relative overflow-hidden bg-pop text-white">
        <span className="pointer-events-none absolute -top-4 -right-2 animate-wiggle text-8xl opacity-90">
          🎲
        </span>
        <h2 className="text-3xl">{t.home.quickPlay}</h2>
        <p className="mt-1 max-w-[16rem] text-white/90">{t.home.quickPlayHint}</p>
        {roster.length > 0 && (
          <Link to="/setup" className="mt-2 flex w-fit -space-x-2" aria-label={t.setup.title}>
            {roster.map((p) => (
              <span key={p.key} className="rounded-full border-2 border-ink bg-surface">
                <Avatar id={p.avatarId} color={p.color.hex} size={30} />
              </span>
            ))}
          </Link>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="sun" size="lg" icon="bolt" onClick={quickPlay} disabled={!games.length}>
            {t.common.play}
          </Button>
          <Button variant="secondary" size="lg" icon="dice" onClick={randomGame} disabled={!games.length}>
            {t.home.randomGame}
          </Button>
        </div>
      </Card>

      {ongoing && (
        <Card className="flex items-center gap-3 bg-surface-2">
          <span className="text-4xl">🏟️</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg">{t.home.tournamentOngoing}</p>
            <p className="text-sm text-ink-soft">
              {t.tournament.summary(ongoing.matches.length, ongoing.players.length)}
            </p>
          </div>
          <ButtonLink to="/tournament" icon="play">
            {t.home.tournamentContinue}
          </ButtonLink>
        </Card>
      )}

      {realGames.length === 0 && (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-soft">{t.home.noGamesYet}</p>
      )}

      <section>
        <h2 className="mb-2 text-xl">{t.home.browse}</h2>
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
          {CATEGORIES.filter((c) => realGames.some((g) => g.category === c)).map((c) => (
            <Link
              key={c}
              to={`/library?cat=${c}`}
              className="flex shrink-0 items-center gap-1.5 rounded-pill border-2 border-ink px-3.5 py-2 text-sm font-medium"
              style={{ backgroundColor: `${CATEGORY_STYLE[c].hex}26` }}
            >
              {CATEGORY_STYLE[c].emoji} {t.category[c]}
            </Link>
          ))}
        </div>
      </section>

      {featured && (
        <section>
          <h2 className="mb-3 text-2xl">{t.home.featured}</h2>
          <GameCard game={featured} size="lg" />
        </section>
      )}

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-2xl">
          <Icon name="trophy" /> {t.home.dailyChallenge}
        </h2>
        <DailyCard />
      </section>

      <section>
        <h2 className="mb-3 text-2xl">{t.home.partyGames}</h2>
        {partyGames.length ? (
          <div className="grid grid-cols-2 gap-3">
            {partyGames.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </div>
        ) : (
          <StageNotice stage={3} />
        )}
      </section>

      <section>
        <h2 className="mb-3 text-2xl">{t.home.recent}</h2>
        {recent && recent.length === 0 && <p className="text-ink-soft">{t.home.noRecent}</p>}
        <ul className="flex flex-col gap-2">
          {recent?.map((h) => {
            const game = registry.get(h.gameId);
            const winnerIds = h.result.rankings.filter((r) => r.placement === 1).map((r) => r.playerId);
            const winners = h.players.filter((p) => winnerIds.includes(p.id));
            const solo = h.players.length === 1 && h.result.rankings[0];
            return (
              <li key={h.id}>
                <Link
                  to={`/games/${h.gameId}`}
                  className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-surface px-3 py-2"
                >
                  <span className="text-3xl">{game?.emoji ?? '🎮'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display">{game ? l(game.name) : h.gameId}</span>
                    <span className="text-sm text-ink-soft">
                      {solo
                        ? t.home.soloScore(h.players[0]!.name, formatScore(solo.rawScore, h.result.scoreUnit))
                        : t.home.wonBy(winners.map((w) => w.name).join(' & '))}
                    </span>
                  </span>
                  <span className="flex -space-x-2">
                    {winners.map((w) => (
                      <Avatar key={w.id} id={w.avatarId} color={colorById(w.colorId).hex} size={30} />
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
