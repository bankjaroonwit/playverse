import { useEffect, useRef, useState, type ComponentType } from 'react';
import type { GameContext, GameResult, SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import { attemptOrder, bestResult, improveBest } from './attempts';
import type { GameAppProps } from './react';
import { DISPLAY, GREEN, PINK, ScoreStrip, SOFT, Title, btn, center } from './ui';

/**
 * Shell for skill games where everyone takes solo runs in turn (Stage 4 reflex batch):
 * handoff → run → score card → next player … → result from each player's best run.
 * The game only supplies the run itself as a `Play` component.
 */
export interface PlayProps {
  ctx: GameContext;
  player: SessionPlayer;
  /** False while paused: ignore input (frame callbacks and timers already stop). */
  running: boolean;
  /** Live score shown in the HUD-less corner; call as it changes. */
  onScore(score: number): void;
  /** End of the run. Call exactly once. */
  onEnd(score: number, stats?: Record<string, number>): void;
}

export interface AttemptsConfig {
  icon: string;
  howTo: { th: string; en: string };
  unit: GameResult['scoreUnit'];
  /** How a score reads, e.g. "123 m". */
  format?: (score: number) => string;
  Play: ComponentType<PlayProps>;
}

const T = {
  th: {
    attempt: (i: number, n: number) => `ครั้งที่ ${i}/${n}`,
    yourScore: 'คะแนน',
    best: 'ดีที่สุด',
    record: '🏅 ดีที่สุดของคุณ!',
    next: (name: string) => `ต่อไป: ${name}`,
    again: 'เล่นครั้งต่อไป',
    results: 'ดูผล',
    ready: 'แตะเพื่อเริ่ม',
  },
  en: {
    attempt: (i: number, n: number) => `Run ${i}/${n}`,
    yourScore: 'Score',
    best: 'Best',
    record: '🏅 Personal best!',
    next: (name: string) => `Next: ${name}`,
    again: 'Next run',
    results: 'See results',
    ready: 'Tap to start',
  },
} as const;

type Stage =
  | { kind: 'handoff'; i: number }
  | { kind: 'play'; i: number }
  | { kind: 'score'; i: number; score: number; record: boolean };

export function makeAttemptsApp(config: AttemptsConfig) {
  const { Play } = config;
  return function AttemptsApp({ ctx, life }: GameAppProps) {
    const t = T[ctx.locale];
    const solo = ctx.mode === 'solo';
    const attempts = Number(ctx.settings.attempts ?? '1');
    const [order] = useState(() => attemptOrder(ctx.players.length, attempts));
    const [stage, setStage] = useState<Stage>({ kind: 'handoff', i: 0 });
    const [best, setBest] = useState<Record<string, number>>(() =>
      Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
    );
    const [live, setLive] = useState(0);
    const bestRef = useRef(best);
    const stats = useRef<Record<string, number>>({});
    const ended = useRef(-1);
    const started = life.phase !== 'ready';
    const running = life.phase === 'running';
    const fmt = config.format ?? ((n: number) => String(n));

    const slot = order[stage.i]!;
    const player = ctx.players[slot.player]!;

    // Hand the phone over (solo players get a plain "tap to start" instead).
    useEffect(() => {
      if (stage.kind !== 'handoff' || !started) return;
      let alive = true;
      const go = () => {
        if (!alive) return;
        setLive(0);
        setStage({ kind: 'play', i: stage.i });
      };
      if (solo && stage.i === 0) queueMicrotask(go);
      else if (solo) void ctx.turns.handoff(player.id, { message: t.ready }).then(go);
      else void ctx.turns.handoff(player.id).then(go);
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
    }, [stage, started]);

    const onEnd = (i: number) => (score: number, s?: Record<string, number>) => {
      if (ended.current >= i) return;
      ended.current = i;
      const r = improveBest(bestRef.current, player.id, Math.max(0, Math.round(score)));
      bestRef.current = r.best;
      setBest(r.best);
      if (r.delta) ctx.reportScore(player.id, r.delta);
      for (const [k, v] of Object.entries(s ?? {})) stats.current[k] = Math.max(stats.current[k] ?? 0, v);
      ctx.audio.play(r.record ? 'win' : 'miss');
      ctx.haptics.vibrate(r.record ? 'success' : 'heavy');
      setStage({ kind: 'score', i, score: Math.round(score), record: r.record });
    };

    const next = () => {
      if (stage.kind !== 'score') return;
      if (stage.i + 1 >= order.length) {
        ctx.finish(bestResult(bestRef.current, config.unit, stats.current));
        return;
      }
      ctx.turns.next();
      setStage({ kind: 'handoff', i: stage.i + 1 });
    };

    if (!started) {
      return (
        <div style={center}>
          <div style={{ fontSize: 72 }}>{config.icon}</div>
          <Title size={22}>{config.howTo[ctx.locale]}</Title>
        </div>
      );
    }
    if (stage.kind === 'handoff') return <div style={center} />;

    if (stage.kind === 'play') {
      return (
        <div style={{ position: 'absolute', inset: 0 }}>
          <Play
            key={stage.i}
            ctx={ctx}
            player={player}
            running={running}
            onScore={setLive}
            onEnd={onEnd(stage.i)}
          />
          <div
            style={{
              position: 'absolute',
              top: 8,
              left: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              pointerEvents: 'none',
              fontFamily: DISPLAY,
              fontSize: 22,
              color: '#231942',
              textShadow: '0 1px 0 #fff, 0 0 6px #fff',
            }}
          >
            {!solo && <Avatar id={player.avatarId} color={player.color.hex} size={28} />}
            {fmt(live)}
          </div>
        </div>
      );
    }

    const nextSlot = order[stage.i + 1];
    return (
      <div style={center}>
        {attempts > 1 && (
          <div style={{ color: SOFT, fontSize: 14 }}>{t.attempt(slot.attempt + 1, attempts)}</div>
        )}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Avatar id={player.avatarId} color={player.color.hex} size={48} />
          <Title size={24}>{player.name}</Title>
        </span>
        <div style={{ color: SOFT }}>{t.yourScore}</div>
        <div className="animate-pop-in" style={{ fontFamily: DISPLAY, fontSize: 56, lineHeight: 1 }}>
          {fmt(stage.score)}
        </div>
        {stage.record && attempts > 1 && <div style={{ color: GREEN, fontFamily: DISPLAY }}>{t.record}</div>}
        {!solo && <ScoreStrip players={ctx.players} totals={best} highlight={player.id} />}
        {solo && attempts > 1 && (
          <div style={{ color: SOFT }}>
            {t.best} {fmt(best[player.id] ?? 0)}
          </div>
        )}
        <button type="button" onClick={next} style={btn(PINK, '#fff')}>
          {!nextSlot ? t.results : solo ? t.again : t.next(ctx.players[nextSlot.player]!.name)}
        </button>
      </div>
    );
  };
}

/** Shared attempts setting for manifests. */
export const ATTEMPTS_SETTING = {
  id: 'attempts',
  label: { th: 'เล่นคนละกี่ครั้ง (นับครั้งที่ดีที่สุด)', en: 'Runs each (best counts)' },
  options: ['1', '2', '3'].map((v) => ({ value: v, label: { th: `${v} ครั้ง`, en: v } })),
  default: '1',
};
