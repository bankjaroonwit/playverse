import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { useSession } from '@/stores/session';
import { ButtonLink, Card, Shape } from '@/ui';
import { PageHeader } from './PageHeader';

export default function ResultsPage() {
  const { t, l } = useI18n();
  const last = useSession((s) => s.lastResult);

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
  const winners = ranked.filter((r) => r.placement === 1).map((r) => byId.get(r.playerId)?.name ?? '?');

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t.results.title} />
      <Card className="animate-pop-in bg-sun text-center">
        <p className="text-6xl">🏆</p>
        <h2 className="mt-1 text-3xl">{t.results.winner(winners.join(' & '))}</h2>
        {game && <p className="text-ink-soft">{l(game.name)}</p>}
      </Card>
      <ol className="flex flex-col gap-2">
        {ranked.map((r) => {
          const p = byId.get(r.playerId);
          return (
            <li
              key={r.playerId}
              className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-surface px-4 py-3"
            >
              <span className="w-16 font-display text-ink-soft">{t.results.place(r.placement)}</span>
              {p && <Shape shape={p.color.shape} color={p.color.hex} size={20} />}
              <span className="flex-1 truncate">{p?.name}</span>
              <span className="font-display text-2xl tabular-nums">{r.rawScore}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <ButtonLink to={`/play/${last.gameId}`} size="lg" icon="restart">
          {t.results.rematch}
        </ButtonLink>
        <ButtonLink to="/library" size="lg" variant="secondary" icon="grid">
          {t.results.toLibrary}
        </ButtonLink>
      </div>
    </div>
  );
}
