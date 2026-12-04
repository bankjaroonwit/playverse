import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { colorById, newId } from '@/core/players';
import { createRng, randomSeed } from '@/core/services';
import { tournamentsRepo, type TournamentRecord } from '@/core/storage';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { PageHeader } from '@/pages/PageHeader';
import { useSession } from '@/stores/session';
import { Avatar, Button, ButtonLink, Card, Chip, Icon, cx } from '@/ui';
import { asRoster, matchSession, toTournamentPlayers } from './session';
import {
  MIN_TOURNAMENT_PLAYERS,
  TOURNAMENT_SIZES,
  champions,
  createTournament,
  endTournament,
  nextMatch,
  pickLineup,
  skipMatch,
  tournamentGames,
  tournamentStandings,
} from './tournament';

/**
 * Tournament screen (docs/UX_SPECIFICATION.md §2 #8): create a line-up, play it game by
 * game with a running points table, and look back at finished tournaments.
 */
/** Event-time helpers (kept outside components so render stays pure). */
const now = () => Date.now();
/** Thai dates use the Thai calendar (พ.ศ.), as Thai readers expect. */
const formatDate = (at: number, locale: string) =>
  new Date(at).toLocaleDateString(locale === 'th' ? 'th-TH' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const randomItem = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export default function TournamentPage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const viewId = params.get('id');
  const [all, setAll] = useState<TournamentRecord[] | null>(null);

  const reload = useCallback(() => {
    void tournamentsRepo
      .all()
      .then(setAll)
      .catch(() => setAll([]));
  }, []);
  useEffect(reload, [reload]);

  const save = async (next: TournamentRecord) => {
    await tournamentsRepo.put(next);
    reload();
  };

  if (!all) return <PageHeader title={t.tournament.title} />;
  const active = all.find((x) => x.finishedAt === null);
  const viewing = viewId ? all.find((x) => x.id === viewId) : undefined;
  const shown = viewing ?? active;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t.tournament.title} back={!!viewing && viewing !== active} />
      {shown ? (
        <TournamentView t={shown} onChange={save} onClose={() => setParams({})} />
      ) : (
        <>
          <CreateTournament
            onCreate={async (x) => {
              await save(x);
            }}
          />
          <PastTournaments list={all.filter((x) => x.finishedAt !== null)} />
        </>
      )}
    </div>
  );
}

function CreateTournament({ onCreate }: { onCreate: (t: TournamentRecord) => Promise<void> }) {
  const { t, l } = useI18n();
  const roster = useRosterPlayers();
  const [size, setSize] = useState<number>(5);
  const [seed, setSeed] = useState(randomSeed);
  const pool = useMemo(() => tournamentGames(registry.list(), roster.length), [roster.length]);
  const [lineup, setLineup] = useState<string[]>([]);

  // New line-up whenever the group size, number of games or shuffle seed changes.
  useEffect(() => {
    const ids = pickLineup(registry.list(), roster.length, size, createRng(seed));
    queueMicrotask(() => setLineup(ids));
  }, [roster.length, size, seed]);

  const swap = (index: number) => {
    const unused = pool.filter((g) => !lineup.includes(g.id));
    if (!unused.length) return;
    const pick = randomItem(unused);
    setLineup((cur) => cur.map((id, i) => (i === index ? pick.id : id)));
  };

  const enough = roster.length >= MIN_TOURNAMENT_PLAYERS;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-ink-soft">{t.tournament.intro}</p>
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg">{t.tournament.players}</h2>
          <ButtonLink to="/setup" variant="ghost" className="min-h-9 px-2 text-sm">
            {t.tournament.editPlayers}
          </ButtonLink>
        </div>
        <div className="flex flex-wrap gap-2">
          {roster.map((p) => (
            <span
              key={p.key}
              className="flex items-center gap-1.5 rounded-pill bg-surface py-1 pr-3 pl-1 shadow-pop-sm"
            >
              <Avatar id={p.avatarId} color={p.color.hex} size={30} />
              <span className="text-sm">{p.name}</span>
            </span>
          ))}
        </div>
        {!enough && <p className="mt-2 text-sm text-ink-soft">{t.tournament.needPlayers}</p>}
      </section>

      {enough && (
        <>
          <section>
            <h2 className="mb-2 text-lg">{t.tournament.games}</h2>
            <div className="flex gap-2">
              {TOURNAMENT_SIZES.map((n) => (
                <Chip key={n} active={size === n} onClick={() => setSize(n)} disabled={n > pool.length}>
                  {t.tournament.gamesCount(n)}
                </Chip>
              ))}
            </div>
          </section>
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg">{t.tournament.lineup}</h2>
              <Button
                variant="ghost"
                icon="dice"
                className="min-h-9 px-2 text-sm"
                onClick={() => setSeed(randomSeed())}
              >
                {t.tournament.reroll}
              </Button>
            </div>
            {lineup.length === 0 && <p className="text-ink-soft">{t.tournament.noGames}</p>}
            <ol className="flex flex-col gap-2">
              {lineup.map((id, i) => {
                const g = registry.get(id);
                return (
                  <li
                    key={`${i}:${id}`}
                    className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2 shadow-pop-sm"
                  >
                    <span className="w-6 font-display text-ink-soft">{i + 1}</span>
                    <span className="text-3xl">{g?.emoji}</span>
                    <span className="flex-1 truncate font-display">{g ? l(g.name) : id}</span>
                    <button
                      type="button"
                      onClick={() => swap(i)}
                      aria-label={t.tournament.swap}
                      className="grid size-11 place-items-center rounded-full border-2 border-line"
                    >
                      <Icon name="dice" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
          <Button
            size="lg"
            block
            icon="trophy"
            disabled={lineup.length === 0}
            onClick={() =>
              void onCreate(
                createTournament({
                  id: newId(),
                  players: toTournamentPlayers(roster),
                  gameIds: lineup,
                  now: Date.now(),
                }),
              )
            }
          >
            {t.tournament.start}
          </Button>
        </>
      )}
    </div>
  );
}

function TournamentView({
  t: tour,
  onChange,
  onClose,
}: {
  t: TournamentRecord;
  onChange: (t: TournamentRecord) => Promise<void>;
  onClose: () => void;
}) {
  const { t, l, locale } = useI18n();
  const navigate = useNavigate();
  const choices = useSession((s) => s.choices);
  const startSession = useSession((s) => s.start);
  const standings = tournamentStandings(tour);
  const byId = new Map(asRoster(tour.players).map((p) => [p.id, p]));
  const next = nextMatch(tour);
  const nextGame = next >= 0 ? registry.get(tour.matches[next]!.gameId) : undefined;
  const finished = tour.finishedAt !== null;
  const winners = finished ? champions(tour).map((id) => byId.get(id)?.name ?? '?') : [];

  const play = () => {
    if (!nextGame) return;
    const session = matchSession(tour, next, nextGame, choices[nextGame.id]);
    if (!session) return void onChange(skipMatch(tour, next, now()));
    startSession(session);
    // Replace: the results page then replaces the game, so Back never bounces between
    // standings and results after a few games.
    navigate(`/play/${nextGame.id}`, { replace: true });
  };

  return (
    <div className="flex flex-col gap-4">
      {finished && (
        <Card className="animate-pop-in bg-sun text-center">
          <p className="font-display text-2xl">
            {winners.length ? t.tournament.champion(winners.join(' & ')) : t.tournament.noChampion}
          </p>
          <p className="text-sm text-ink-soft">{formatDate(tour.createdAt, locale)}</p>
        </Card>
      )}

      <section>
        <h2 className="mb-2 text-lg">{t.tournament.standings}</h2>
        <ol className="flex flex-col gap-2">
          {standings.map((s) => {
            const p = byId.get(s.playerId);
            return (
              <li
                key={s.playerId}
                className={cx(
                  'flex items-center gap-3 rounded-2xl px-3 py-2 shadow-pop-sm',
                  s.placement === 1 && s.points > 0 ? 'bg-sun' : 'bg-surface',
                )}
              >
                <span className="w-6 text-center font-display text-xl">{s.placement}</span>
                {p && <Avatar id={p.avatarId} color={colorById(p.colorId).hex} size={34} />}
                <span className="flex-1 truncate">{p?.name}</span>
                <span className="text-xs text-ink-soft">{t.tournament.winsShort(s.wins)}</span>
                <span className="w-20 text-right font-display text-lg tabular-nums">
                  {t.tournament.points(s.points)}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <h2 className="mb-2 text-lg">{t.tournament.lineup}</h2>
        <ol className="flex flex-col gap-2">
          {tour.matches.map((m, i) => {
            const g = registry.get(m.gameId);
            const won =
              m.rankings
                ?.filter((r) => r.placement === 1)
                .map((r) => byId.get(r.playerId))
                .filter((p) => !!p) ?? [];
            const status = m.rankings
              ? t.tournament.played
              : m.skipped
                ? t.tournament.skipped
                : i === next
                  ? t.tournament.upNext
                  : '';
            return (
              <li
                key={i}
                className={cx(
                  'flex items-center gap-3 rounded-2xl border-2 px-3 py-2',
                  i === next
                    ? 'border-pop bg-surface shadow-pop-sm'
                    : 'border-transparent bg-surface shadow-pop-sm',
                  m.skipped && 'opacity-50',
                )}
              >
                <span className="w-6 font-display text-ink-soft">{i + 1}</span>
                <span className="text-2xl">{g?.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display">{g ? l(g.name) : m.gameId}</span>
                  <span className="text-xs text-ink-soft">{status}</span>
                </span>
                <span className="flex -space-x-2">
                  {won.map((p) => (
                    <Avatar key={p.id} id={p.avatarId} color={p.color.hex} size={26} />
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {!finished && nextGame && (
        <div className="flex flex-col gap-2">
          <Button size="lg" block icon="play" onClick={play}>
            {t.tournament.next(l(nextGame.name))}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => void onChange(skipMatch(tour, next, Date.now()))}>
              {t.tournament.skip}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (window.confirm(t.tournament.confirmEnd)) void onChange(endTournament(tour, Date.now()));
              }}
            >
              {t.tournament.end}
            </Button>
          </div>
        </div>
      )}
      {finished && (
        <Button size="lg" block icon="trophy" onClick={onClose}>
          {t.tournament.newTournament}
        </Button>
      )}
    </div>
  );
}

function PastTournaments({ list }: { list: TournamentRecord[] }) {
  const { t, locale } = useI18n();
  return (
    <section>
      <h2 className="mb-2 text-lg">{t.tournament.history}</h2>
      {list.length === 0 && <p className="text-ink-soft">{t.tournament.noHistory}</p>}
      <ul className="flex flex-col gap-2">
        {list.map((x) => {
          const roster = new Map(asRoster(x.players).map((p) => [p.id, p]));
          const champs = champions(x)
            .map((id) => roster.get(id))
            .filter((p) => !!p);
          return (
            <li key={x.id}>
              <Link
                to={`/tournament?id=${x.id}`}
                className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2 shadow-pop-sm"
              >
                <span className="text-3xl">🏆</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display">
                    {champs.length ? champs.map((p) => p.name).join(' & ') : '—'}
                  </span>
                  <span className="text-xs text-ink-soft">
                    {formatDate(x.createdAt, locale)} ·{' '}
                    {t.tournament.summary(x.matches.filter((m) => m.rankings).length, x.players.length)}
                  </span>
                </span>
                <span className="flex -space-x-2">
                  {champs.map((p) => (
                    <Avatar key={p.id} id={p.avatarId} color={p.color.hex} size={28} />
                  ))}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
