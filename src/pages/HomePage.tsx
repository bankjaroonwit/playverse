import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { getOrientation } from '@/core/orientation';
import { tournamentsRepo, type TournamentRecord } from '@/core/storage';
import { fitsPlayerCount } from '@/core/session';
import { DailyCard } from '@/features/daily-challenge/DailyCard';
import { useRecentHistory } from '@/features/history/useHistory';
import { GameCard } from '@/features/library/GameCard';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { pickQuickGame, quickSession } from '@/features/quickplay/quickStart';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { CATEGORIES } from '@/core/game/contract';
import { Avatar, Button, ButtonLink, CATEGORY_STYLE, Card, Icon, Logo, StageNotice, cx } from '@/ui';
import type { GameManifest } from '@/core/game/contract';
import { GameArt, hasArt } from '@/features/library/GameArt';
import { coverColor } from '@/features/library/gameColors';

/** Day number at app load: the featured game rotates daily. */
const TODAY = Math.floor(Date.now() / 86_400_000);

/** Event-time helper (outside the component so render stays pure). */
const randomItem = <T,>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

export default function HomePage() {
  const { t, l } = useI18n();
  const navigate = useNavigate();
  const games = registry.list();
  const realGames = games.filter((g) => !g.dev);
  const partyGames = realGames.filter((g) => g.category === 'party');
  const roster = useRosterPlayers();
  const choices = useSession((s) => s.choices);
  const startSession = useSession((s) => s.start);
  const recent = useRecentHistory(12);
  const favorites = useSettings((s) => s.favorites);
  const fitting = roster.length ? realGames.filter((g) => fitsPlayerCount(g, roster.length)) : [];
  const pickFrom = fitting.length ? fitting : realGames;
  const featured = pickFrom.length ? pickFrom[TODAY % pickFrom.length] : games[0];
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

  const favoriteGames = favorites.map((id) => registry.get(id)).filter((g) => !!g);
  const recentGames = [...new Set((recent ?? []).map((h) => h.gameId))]
    .map((id) => registry.get(id))
    .filter((g) => !!g);
  const categories = CATEGORIES.filter((c) => realGames.some((g) => g.category === c));

  return (
    <div className="flex flex-col gap-7">
      <section className="flex items-center justify-between gap-3 pt-2">
        <div className="min-w-0">
          <h1>
            <Logo compact />
          </h1>
          <p className="mt-0.5 truncate text-sm text-ink-soft">{t.common.tagline}</p>
        </div>
        <Link
          to="/setup"
          aria-label={t.setup.title}
          className="flex shrink-0 -space-x-2.5 rounded-pill bg-surface p-1 shadow-pop-sm"
        >
          {roster.length ? (
            roster.slice(0, 4).map((p) => (
              <span key={p.key} className="rounded-full border-2 border-surface">
                <Avatar id={p.avatarId} color={p.color.hex} size={30} />
              </span>
            ))
          ) : (
            <span className="grid size-9 place-items-center text-ink-soft">
              <Icon name="users" size={20} />
            </span>
          )}
        </Link>
      </section>

      {featured && (
        <section
          className="relative overflow-hidden rounded-card shadow-lift"
          style={{ backgroundColor: coverColor(featured) }}
        >
          <Link to={`/games/${featured.id}`} className="block px-5 pt-5" aria-label={l(featured.name)}>
            <span className="inline-flex rounded-pill bg-white/70 px-3 py-1 text-xs font-medium text-ink">
              {roster.length && fitsPlayerCount(featured, roster.length)
                ? t.home.fitsCrew(roster.length)
                : t.home.todaysPick}
            </span>
            <GameArt
              id={featured.id}
              emoji={featured.emoji}
              className={cx('mx-auto block h-36 w-full', !hasArt(featured.id) && 'text-center text-7xl')}
            />
            <h2 className="text-3xl leading-tight">{l(featured.name)}</h2>
            <p className="mt-1 line-clamp-2 text-sm text-ink/75">{l(featured.description)}</p>
          </Link>
          <div className="flex gap-2 px-5 pt-4 pb-5">
            <ButtonLink
              to={roster.length ? `/configure/${featured.id}` : `/setup/${featured.id}`}
              icon="play"
              className="flex-1"
            >
              {t.common.play}
            </ButtonLink>
            <ButtonLink to={`/games/${featured.id}`} variant="secondary" className="border-transparent">
              {t.home.details}
            </ButtonLink>
          </div>
        </section>
      )}

      <section className="-mt-2 grid grid-cols-2 gap-3">
        <Button icon="bolt" onClick={quickPlay} disabled={!games.length} className="h-14 text-lg">
          {t.home.quickPlay}
        </Button>
        <Button
          variant="secondary"
          icon="dice"
          onClick={randomGame}
          disabled={!games.length}
          className="h-14 text-lg"
        >
          {t.home.randomGame}
        </Button>
      </section>

      {ongoing && (
        <Card className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sun/40 text-3xl">🏟️</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-tight">{t.home.tournamentOngoing}</p>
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

      {favoriteGames.length > 0 && (
        <GameRow
          title={`♥ ${t.home.favorites}`}
          games={favoriteGames}
          seeAll={t.home.seeAll}
          to="/library?fav=1"
        />
      )}

      {recentGames.length > 0 && (
        <GameRow title={t.home.playAgain} games={recentGames} seeAll={t.home.seeAll} />
      )}

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-xl">
          <Icon name="trophy" /> {t.home.dailyChallenge}
        </h2>
        <DailyCard />
      </section>

      {partyGames.length ? (
        <GameRow
          title={t.home.partyGames}
          games={partyGames}
          seeAll={t.home.seeAll}
          to="/library?cat=party"
        />
      ) : (
        <StageNotice stage={3} />
      )}

      <section>
        <h2 className="mb-3 text-xl">{t.home.browse}</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {categories.map((c) => (
            <Link
              key={c}
              to={`/library?cat=${c}`}
              className="flex items-center gap-2.5 rounded-2xl bg-surface px-3 py-3 font-medium shadow-pop-sm transition-transform active:scale-[0.97]"
            >
              <span
                className="grid size-9 shrink-0 place-items-center rounded-xl text-lg"
                style={{ backgroundColor: `${CATEGORY_STYLE[c].hex}2e` }}
              >
                {CATEGORY_STYLE[c].emoji}
              </span>
              <span className="min-w-0 truncate text-sm">{t.category[c]}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** A titled, horizontally scrolling row of game cards. */
function GameRow({
  title,
  games,
  seeAll,
  to = '/library',
}: {
  title: string;
  games: readonly GameManifest[];
  seeAll: string;
  to?: string;
}) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        <Link to={to} className="text-sm font-medium text-pop-ink">
          {seeAll}
        </Link>
      </div>
      <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3">
        {games.map((g) => (
          <GameCard key={g.id} game={g} size="row" />
        ))}
      </div>
    </section>
  );
}
