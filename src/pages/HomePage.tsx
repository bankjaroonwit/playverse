import { useNavigate } from 'react-router';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { getOrientation } from '@/core/orientation';
import { GameCard } from '@/features/library/GameCard';
import { Button, Card, Icon, StageNotice } from '@/ui';

export default function HomePage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const games = registry.list();
  const realGames = games.filter((g) => !g.dev);
  const featured = realGames[0] ?? games[0];

  /** Random game that fits the current orientation. Player-count matching arrives with Player Setup (Stage 2). */
  const playRandom = (direct: boolean) => {
    const pool = games.filter((g) => g.orientations.includes(getOrientation()));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) navigate(direct ? `/play/${pick.id}` : `/games/${pick.id}`);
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
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="sun"
            size="lg"
            icon="bolt"
            onClick={() => playRandom(true)}
            disabled={!games.length}
          >
            {t.common.play}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            icon="dice"
            onClick={() => playRandom(false)}
            disabled={!games.length}
          >
            {t.home.randomGame}
          </Button>
        </div>
      </Card>

      {realGames.length === 0 && (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-soft">{t.home.noGamesYet}</p>
      )}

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
        <StageNotice stage={5} />
      </section>

      <section>
        <h2 className="mb-3 text-2xl">{t.home.partyGames}</h2>
        <StageNotice stage={3} />
      </section>

      <section>
        <h2 className="mb-3 text-2xl">{t.home.recent}</h2>
        <StageNotice stage={2} />
      </section>
    </div>
  );
}
