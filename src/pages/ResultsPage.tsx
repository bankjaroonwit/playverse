import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { formatScore } from '@/core/score';
import { playSound } from '@/core/services';
import { tournamentsRepo, type TournamentRecord } from '@/core/storage';
import { achievementById } from '@/features/achievements/achievements';
import { XpGainCard } from '@/features/achievements/XpGainCard';
import { ShareResult } from '@/features/share/ShareResult';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { Avatar, Badge, Button, ButtonLink, Card, Shape } from '@/ui';
import { PageHeader } from './PageHeader';

export default function ResultsPage() {
  const { t, l } = useI18n();
  const navigate = useNavigate();
  const last = useSession((s) => s.lastResult);
  const active = useSession((s) => s.active);
  const rematch = useSession((s) => s.rematch);

  const [tour, setTour] = useState<TournamentRecord | null>(null);
  const tournamentId = last?.context?.kind === 'tournament' ? last.context.tournamentId : null;

  useEffect(() => {
    if (last && useSettings.getState().sound) playSound('win');
  }, [last]);

  useEffect(() => {
    if (!tournamentId) return;
    let alive = true;
    void tournamentsRepo
      .get(tournamentId)
      .then((x) => alive && setTour(x ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [tournamentId]);

  if (!last) {
    return (
      <div>
        <PageHeader title={t.results.title} />
        <p className="text-ink-soft">{t.results.none}</p>
      </div>
    );
  }

  const game = registry.get(last.gameId);
  const ranked = [...last.result.rankings].sort((a, b) => a.placement - b.placement);
  const byId = new Map(last.players.map((p) => [p.id, p]));
  const winners = ranked
    .filter((r) => r.placement === 1)
    .map((r) => byId.get(r.playerId))
    .filter((p) => !!p);
  const canRematch = active?.gameId === last.gameId;
  const ctx = last.context;
  const usedModifiers = last.modifiers
    .map((id) => game?.modifiers?.find((m) => m.id === id))
    .filter((m) => !!m);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t.results.title} />
      {ctx?.kind === 'daily' && (
        <p className="-mt-2 font-display text-lg">
          {t.results.dailyTitle}
          {last.dailyImproved && <span className="ml-2 text-pop">· {t.results.dailyImproved}</span>}
        </p>
      )}
      {ctx?.kind === 'tournament' && (
        <p className="-mt-2 font-display text-lg">
          {t.results.tournamentMatch(ctx.match + 1, tour?.matches.length ?? ctx.match + 1)}
        </p>
      )}
      <Card className="animate-pop-in bg-sun text-center">
        <div className="flex justify-center -space-x-3">
          {winners.map((p) => (
            <span key={p.id} className="rounded-full border-2 border-surface bg-surface p-1">
              <Avatar id={p.avatarId} color={p.color.hex} size={64} />
            </span>
          ))}
        </div>
        <h2 className="mt-2 text-3xl">
          {ranked.length === 1 && winners[0]
            ? t.results.soloScore(winners[0].name, formatScore(ranked[0]!.rawScore, last.result.scoreUnit))
            : t.results.winner(winners.map((p) => p.name).join(' & '))}
        </h2>
        {game && <p className="text-ink-soft">{l(game.name)}</p>}
        {last.highScoreRank === 0 && (
          <p className="mt-2 inline-block rounded-pill bg-pop px-3 py-1 font-display text-white">
            🏅 {t.results.newRecord}
          </p>
        )}
        {last.highScoreRank > 0 && <p className="mt-2 text-sm">{t.results.topTen(last.highScoreRank + 1)}</p>}
      </Card>
      <ol className="flex flex-col gap-2">
        {ranked.map((r) => {
          const p = byId.get(r.playerId);
          return (
            <li
              key={r.playerId}
              className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2 shadow-pop-sm"
            >
              <span className="w-14 font-display text-ink-soft">{t.results.place(r.placement)}</span>
              {p && <Avatar id={p.avatarId} color={p.color.hex} size={36} />}
              {p && <Shape shape={p.color.shape} color={p.color.hex} size={14} />}
              <span className="flex-1 truncate">{p?.name}</span>
              <span className="font-display text-2xl tabular-nums">
                {formatScore(r.rawScore, last.result.scoreUnit)}
              </span>
            </li>
          );
        })}
      </ol>
      {last.xp && last.xp.length > 0 && <XpGainCard gains={last.xp} players={last.players} />}
      {last.xp && last.xp.length === 0 && (
        <p className="text-center text-sm text-ink-soft">✨ {t.results.xpGuestHint}</p>
      )}
      {usedModifiers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-soft">{t.results.modifiers}:</span>
          {usedModifiers.map((m) => (
            <Badge key={m.id} className="bg-surface-2">
              🌀 {l(m.name)}
            </Badge>
          ))}
        </div>
      )}
      {last.unlocked.length > 0 && (
        <Card className="animate-pop-in">
          <h2 className="mb-2 text-xl">🎖️ {t.results.unlocked}</h2>
          <ul className="flex flex-col gap-2">
            {last.unlocked.flatMap((u) =>
              u.achievementIds.map((id) => {
                const a = achievementById(id);
                return (
                  a && (
                    <li key={`${u.profileId}:${id}`} className="flex items-center gap-3">
                      <span className="text-3xl">{a.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display">
                          {u.name} · {l(a.name)}
                        </span>
                        <span className="text-sm text-ink-soft">{l(a.description)}</span>
                      </span>
                    </li>
                  )
                );
              }),
            )}
          </ul>
        </Card>
      )}
      <ShareResult last={last} />
      {ctx?.kind === 'tournament' ? (
        <ButtonLink
          to={`/tournament?id=${ctx.tournamentId}`}
          replace
          size="lg"
          icon="trophy"
          className="mt-2"
        >
          {t.results.toTable}
        </ButtonLink>
      ) : (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {canRematch ? (
            <Button
              size="lg"
              icon="restart"
              onClick={() => {
                if (rematch()) navigate(`/play/${last.gameId}`, { replace: true });
              }}
            >
              {ctx?.kind === 'daily' ? t.results.dailyRetry : t.results.rematch}
            </Button>
          ) : (
            <ButtonLink to={`/configure/${last.gameId}`} replace size="lg" icon="restart">
              {t.results.rematch}
            </ButtonLink>
          )}
          <ButtonLink to="/library" size="lg" variant="secondary" icon="grid">
            {t.results.toLibrary}
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
