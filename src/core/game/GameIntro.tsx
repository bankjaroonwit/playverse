import type { CSSProperties, ReactNode } from 'react';
import { useI18n } from '@/core/i18n';
import { Avatar, CATEGORY_STYLE, cx } from '@/ui';
import type { GameManifest, Mode, SessionPlayer } from './contract';

/**
 * The title card shown over the play area while a game loads and counts down:
 * cover art, name, how to play, who is playing and which twists are on, then a big
 * 3-2-1 in a draining ring. It fades away on "Go!" so the game appears underneath.
 */
export function GameIntro({
  manifest,
  players,
  mode,
  modifiers,
  loading,
  countdown,
  art,
  accent,
  stepMs,
  fadeDelayMs = 0,
  onStart,
}: {
  manifest: GameManifest;
  players: readonly SessionPlayer[];
  mode: Mode;
  modifiers: readonly string[];
  loading: boolean;
  /** 3, 2, 1, 0 (= go) while counting; null before the count starts. */
  countdown: number | null;
  art?: ReactNode;
  accent?: string;
  stepMs: number;
  /** On "Go!": wait this long, then fade the card away. */
  fadeDelayMs?: number;
  /** Set while waiting for the players to tap start; the whole card is a start button. */
  onStart?: () => void;
}) {
  const { t, l } = useI18n();
  const cat = CATEGORY_STYLE[manifest.category];
  const tint = accent ?? `${cat.hex}55`;
  const twists = (manifest.modifiers ?? []).filter((m) => modifiers.includes(m.id));
  const going = countdown === 0;
  const first = mode === 'passAndPlay' && players.length > 1 ? players[0] : undefined;

  return (
    // Gentle motion only (float, drift, ring), so it keeps moving under reduced motion too.
    <div
      data-full-motion
      className={cx(
        'absolute inset-0 overflow-hidden rounded-card border-2 border-ink bg-canvas',
        going && 'pointer-events-none animate-intro-out',
      )}
      style={{ animationDelay: going ? `${fadeDelayMs}ms` : undefined }}
      onClick={onStart}
    >
      {/* Backdrop: the game's colour, soft light and drifting confetti shapes */}
      <div className="absolute inset-0" style={{ backgroundColor: tint }} />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 28%, rgb(255 255 255 / 0.75), transparent 60%), radial-gradient(circle at 50% 120%, rgb(35 25 66 / 0.12), transparent 55%)',
        }}
      />
      {CONFETTI.map((c, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute animate-intro-drift"
          style={
            {
              left: c.x,
              top: c.y,
              width: c.s,
              height: c.s,
              backgroundColor: c.color,
              borderRadius: c.round ? '999px' : '4px',
              border: '2px solid #231942',
              animationDelay: `${-i * 0.9}s`,
              animationDuration: `${5 + (i % 4)}s`,
              '--spin': `${i % 2 ? -1 : 1}`,
            } as CSSProperties
          }
        />
      ))}

      <div className="relative flex h-full flex-col items-center justify-center gap-3 p-5 text-center landscape:flex-row landscape:gap-6 landscape:text-left">
        {/* Cover */}
        <div className="w-[min(78%,20rem)] shrink-0 landscape:w-[min(40%,18rem)]">
          <div
            className="animate-intro-float aspect-[160/96] overflow-hidden rounded-3xl border-2 border-ink shadow-lift"
            style={{ backgroundColor: accent ?? '#fff' }}
          >
            {art ?? <div className="flex h-full items-center justify-center text-7xl">{manifest.emoji}</div>}
          </div>
        </div>

        <div className="flex min-w-0 flex-col items-center gap-2 landscape:items-start">
          <span className="animate-pop-in rounded-pill border-2 border-ink bg-surface px-3 py-0.5 text-xs shadow-pop-sm">
            {cat.emoji} {t.category[manifest.category]}
          </span>
          <h2 className="animate-pop-in text-3xl leading-tight [animation-delay:60ms]">{l(manifest.name)}</h2>
          <p className="line-clamp-3 max-w-sm text-sm leading-relaxed text-ink-soft">
            {l(manifest.description)}
          </p>

          {/* Who is playing, and the twists that are on */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2 landscape:justify-start">
            <span className="inline-flex items-center gap-2 rounded-pill bg-surface/90 py-1 pr-3 pl-1 text-xs shadow-pop-sm">
              <span className="flex -space-x-2">
                {players.slice(0, 6).map((p) => (
                  <span key={p.id} className="rounded-full border-2 border-white">
                    <Avatar id={p.avatarId} color={p.color.hex} size={24} />
                  </span>
                ))}
              </span>
              {t.mode[mode]}
              {players.length > 1 && ` · ${players.length}`}
            </span>
            {twists.map((m) => (
              <span
                key={m.id}
                className="rounded-pill border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-medium"
              >
                ⚡ {l(m.name)}
              </span>
            ))}
          </div>

          {/* Status: loading bar, "get ready", then the count */}
          <div className="mt-2 flex h-28 items-center justify-center landscape:h-24">
            {loading ? (
              <div className="flex w-48 flex-col items-center gap-2">
                <div className="h-3 w-full overflow-hidden rounded-pill border-2 border-ink bg-surface">
                  <div className="animate-intro-load h-full w-1/2 rounded-pill bg-pop" />
                </div>
                <span className="text-sm text-ink-soft">{t.common.loading}</span>
              </div>
            ) : onStart ? (
              <div className="flex flex-col items-center gap-2 landscape:items-start">
                {first && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
                    <Avatar id={first.avatarId} color={first.color.hex} size={20} />
                    {t.play.firstUp(first.name)}
                  </span>
                )}
                <button
                  type="button"
                  autoFocus
                  onClick={(e) => {
                    e.stopPropagation();
                    onStart();
                  }}
                  className="animate-intro-nudge inline-flex items-center gap-2 rounded-pill border-2 border-ink bg-pop px-7 py-3 font-display text-xl text-white shadow-[0_4px_0_#231942] active:translate-y-1 active:shadow-none"
                >
                  <span aria-hidden>▶</span>
                  {t.play.startNow}
                </button>
              </div>
            ) : countdown === null ? (
              <span className="animate-pulse font-display text-2xl text-ink">{t.play.getReady}</span>
            ) : (
              <Count n={countdown} stepMs={stepMs} go={t.play.go} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Count({ n, stepMs, go }: { n: number; stepMs: number; go: string }) {
  const r = 40;
  const len = 2 * Math.PI * r;
  if (n === 0) {
    return (
      <span key="go" className="relative flex items-center justify-center">
        <span aria-hidden className="animate-intro-rays absolute size-32 rounded-full" />
        <span className="animate-pop-in relative font-display text-6xl text-pop drop-shadow-[0_3px_0_#231942]">
          {go}
        </span>
      </span>
    );
  }
  return (
    <span key={n} className="animate-pop-in relative flex size-24 items-center justify-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="#fff" stroke="#231942" strokeWidth="5" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--color-pop)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={len}
          className="animate-intro-ring"
          style={{ animationDuration: `${stepMs}ms`, '--ring': `${len}` } as CSSProperties}
        />
      </svg>
      <span className="relative font-display text-5xl text-ink">{n}</span>
    </span>
  );
}

const CONFETTI = [
  { x: '8%', y: '12%', s: 14, color: '#ffc93c', round: true },
  { x: '84%', y: '9%', s: 12, color: '#ff4d8d', round: false },
  { x: '90%', y: '46%', s: 16, color: '#3a86ff', round: true },
  { x: '6%', y: '58%', s: 12, color: '#2ec27e', round: false },
  { x: '78%', y: '80%', s: 14, color: '#8b5cf6', round: false },
  { x: '16%', y: '86%', s: 10, color: '#ff6b3d', round: true },
  { x: '50%', y: '4%', s: 9, color: '#fff', round: true },
];
