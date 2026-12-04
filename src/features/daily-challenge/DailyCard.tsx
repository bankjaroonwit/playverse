import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { formatScore } from '@/core/score';
import { dailyRepo, type DailyRecord } from '@/core/storage';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { useSession } from '@/stores/session';
import { Avatar, Badge, Button, Card, cx } from '@/ui';
import { dailyChallenge, dailyStreak, localDateKey } from './daily';
import { dailySession } from './session';

/** Home: today's Daily Challenge — game, twist, today's best, streak, and who plays. */
export function DailyCard() {
  const { t, l } = useI18n();
  const navigate = useNavigate();
  const roster = useRosterPlayers();
  const startSession = useSession((s) => s.start);
  const date = localDateKey();
  const [today, setToday] = useState<DailyRecord | null>(null);
  // Today's game is locked once someone has a score for it (see dailyChallenge).
  const challenge = useMemo(() => dailyChallenge(registry.list(), date, today?.gameId), [date, today]);
  const game = challenge ? registry.get(challenge.gameId) : undefined;
  const [streak, setStreak] = useState(0);
  const [who, setWho] = useState<string | null>(null);
  const player = roster.find((p) => p.key === who) ?? roster[0];

  useEffect(() => {
    let alive = true;
    void Promise.all([dailyRepo.get(date), dailyRepo.all()])
      .then(([rec, all]) => {
        if (!alive) return;
        setToday(rec ?? null);
        setStreak(
          dailyStreak(
            all.map((d) => d.date),
            date,
          ),
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [date]);

  if (!challenge || !game) return null;
  const best = today?.entries[0];
  const twist = challenge.modifiers.map((id) => game.modifiers?.find((m) => m.id === id)).filter((m) => !!m);

  const play = () => {
    if (!player) return navigate('/setup');
    const session = dailySession(challenge, game, player);
    if (!session) return;
    startSession(session);
    navigate(`/play/${game.id}`);
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="text-5xl">{game.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl">{l(game.name)}</p>
          <p className="text-sm text-ink-soft">{t.home.dailyHint}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {twist.map((m) => (
          <Badge key={m.id} className="bg-sun">
            🌀 {t.home.dailyModifier}: {l(m.name)}
          </Badge>
        ))}
        {streak > 0 && <Badge className="bg-surface-2">{t.home.dailyStreak(streak)}</Badge>}
      </div>
      <p className="text-sm">
        {best
          ? t.home.dailyBest(best.name, formatScore(best.score, today?.scoreUnit ?? 'points'))
          : t.home.dailyNoScore}
      </p>
      {roster.length > 1 && (
        <div>
          <p className="mb-1 text-sm text-ink-soft">{t.home.dailyWho}</p>
          <div className="flex flex-wrap gap-2">
            {roster.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={p.key === player?.key}
                onClick={() => setWho(p.key)}
                className={cx(
                  'flex items-center gap-1.5 rounded-pill border-2 py-1 pr-3 pl-1',
                  p.key === player?.key ? 'border-pop bg-pop/10' : 'border-line bg-surface',
                )}
              >
                <Avatar id={p.avatarId} color={p.color.hex} size={28} />
                <span className="text-sm">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <Button size="lg" icon="play" onClick={play}>
        {player ? t.home.dailyPlay : t.home.dailyNeedPlayer}
      </Button>
    </Card>
  );
}
