import { useEffect, useState, type CSSProperties } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { useI18n } from '@/core/i18n';
import { createHapticsService, playSound } from '@/core/services';
import type { XpGain } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { Avatar, Card } from '@/ui';
import { LevelBadge } from './LevelBadge';
import { levelFor, rankFor } from './progression';

const haptics = createHapticsService(() => useSettings.getState().haptics);
const SPARKS = Array.from({ length: 12 }, (_, i) => i * 30);
const SPARK_COLORS = ['#ffc93c', '#ff4d8d', '#3d7bff', '#22c58b'];
/** Wait for the results card to pop in before the bars start. */
const START_MS = 700;
const STAGGER_MS = 350;
const FILL_MS = 750;

/** Results page: XP each saved profile earned, bars filling up, and a burst on level-up. */
export function XpGainCard({
  gains,
  players,
}: {
  gains: readonly XpGain[];
  players: readonly SessionPlayer[];
}) {
  const { t } = useI18n();
  if (gains.length === 0) return null;
  return (
    <Card className="animate-pop-in">
      <h2 className="mb-2 text-xl">✨ {t.results.xpTitle}</h2>
      <ul className="flex flex-col gap-3">
        {gains.map((g, i) => (
          <XpRow
            key={g.playerId}
            gain={g}
            player={players.find((p) => p.id === g.playerId)}
            delay={START_MS + i * STAGGER_MS}
          />
        ))}
      </ul>
    </Card>
  );
}

type Phase = 'wait' | 'fill' | 'up';

function XpRow({ gain, player, delay }: { gain: XpGain; player?: SessionPlayer; delay: number }) {
  const { t, l } = useI18n();
  const from = levelFor(gain.before);
  const to = levelFor(gain.after);
  const leveled = to.level > from.level;
  const newRank = rankFor(to.level) !== rankFor(from.level);
  const [phase, setPhase] = useState<Phase>('wait');

  useEffect(() => {
    const sound = (name: 'score' | 'win') => useSettings.getState().sound && playSound(name);
    const timers = [
      window.setTimeout(() => {
        setPhase('fill');
        if (gain.after > gain.before) sound('score');
      }, delay),
    ];
    if (leveled)
      timers.push(
        window.setTimeout(() => {
          setPhase('up');
          sound('win');
          haptics.vibrate('success');
        }, delay + FILL_MS),
      );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [delay, leveled, gain.after, gain.before]);

  const pct = (x: { into: number; need: number }) => `${(x.into / x.need) * 100}%`;
  const shownXp = phase === 'up' || (phase === 'fill' && !leveled) ? gain.after : gain.before;
  const rank = rankFor(phase === 'up' ? to.level : from.level);
  // The bar: start where the profile was, fill to the new spot (or to full, then regrow in the new level).
  const bar: CSSProperties =
    phase === 'wait'
      ? { width: pct(from) }
      : phase === 'fill'
        ? ({
            '--from': pct(from),
            '--w': leveled ? '100%' : pct(to),
            animation: `xp-grow ${FILL_MS}ms cubic-bezier(.3,.7,.3,1) both`,
          } as CSSProperties)
        : ({ '--from': '0%', '--w': pct(to), animation: 'xp-grow 650ms ease-out both' } as CSSProperties);

  return (
    <li
      className="relative rounded-2xl px-1 py-1"
      style={
        phase === 'up'
          ? ({ '--glow': `${rank.hex}88`, animation: 'lvl-glow 900ms ease-out' } as CSSProperties)
          : undefined
      }
    >
      <div className="flex items-center gap-2.5">
        {player && <Avatar id={player.avatarId} color={player.color.hex} size={36} />}
        <span className="min-w-0 flex-1 truncate font-display">{gain.name}</span>
        <span
          key={phase === 'up' ? 'up' : 'lv'}
          style={phase === 'up' ? { animation: 'lvl-slam 520ms both' } : undefined}
        >
          <LevelBadge xp={shownXp} />
        </span>
        <span
          className="w-16 text-right font-display text-mint tabular-nums"
          style={{
            animation: phase !== 'wait' ? 'xp-float 500ms both' : undefined,
            opacity: phase === 'wait' ? 0 : 1,
          }}
        >
          +{gain.after - gain.before} XP
        </span>
      </div>
      <span className="mt-1.5 block h-2.5 overflow-hidden rounded-pill bg-surface-2">
        <span
          key={phase}
          className="block h-full rounded-pill"
          style={{ ...bar, backgroundColor: rankFor(phase === 'up' ? to.level : from.level).hex }}
        />
      </span>
      {phase === 'up' && (
        <>
          <p
            className="mt-1 text-center font-display text-pop"
            style={{ animation: 'lvl-slam 520ms 80ms both' }}
          >
            🎉 {t.results.levelUp} {t.profiles.level(to.level)}
            {newRank && (
              <span className="block text-sm text-ink">
                {t.results.newRank(`${rankFor(to.level).emoji} ${l(rankFor(to.level).name)}`)}
              </span>
            )}
          </p>
          <span className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden="true">
            <span
              className="absolute top-0 left-0 size-16 rounded-full border-4"
              style={{ borderColor: rank.hex, animation: 'lvl-ring 700ms ease-out both' }}
            />
            {SPARKS.map((a, i) => (
              <span
                key={a}
                className="absolute -top-1 -left-1 size-2 rounded-full"
                style={
                  {
                    '--a': `${a}deg`,
                    background: SPARK_COLORS[i % SPARK_COLORS.length],
                    animation: `lvl-spark 800ms ${i * 15}ms cubic-bezier(.2,.7,.3,1) both`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        </>
      )}
    </li>
  );
}
