import { useEffect, useRef, useState } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { ZoneBox } from '../_shared/ZoneBox';
import { TEXT } from './text';
import {
  FALSE_START_MS,
  MISS_MS,
  buildResult,
  classifyTap,
  planRound,
  roundWinners,
  summarize,
  type Outcome,
  type RoundPlan,
} from './logic';

type Stage =
  | { kind: 'handoff'; p: number }
  | { kind: 'round'; p: number; r: number }
  | { kind: 'show'; p: number; r: number };

type View = 'wait' | 'decoy' | 'go';

const SHOW_MS = 1600;
const COLORS = { wait: '#231942', decoy: '#ff7a00', go: '#2ec27e', out: '#4a3d6b' };

export function ReactionRush({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rounds = Number(ctx.settings.rounds ?? '5');
  const passAndPlay = ctx.mode === 'passAndPlay';
  const opts = { decoy: ctx.modifiers.includes('decoy'), flash: ctx.modifiers.includes('flash') };
  const orientation = useGameOrientation(ctx);
  const started = life.phase !== 'ready';

  const [stage, setStage] = useState<Stage>(
    passAndPlay ? { kind: 'handoff', p: 0 } : { kind: 'round', p: 0, r: 0 },
  );
  const [view, setView] = useState<View>('wait');
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [averages, setAverages] = useState<Record<string, number>>({});
  const history = useRef<Record<string, Outcome[]>>(Object.fromEntries(ctx.players.map((p) => [p.id, []])));
  const runtime = useRef<{
    plan: RoundPlan | null;
    signalAt: number | null;
    active: boolean;
    outcomes: Record<string, Outcome>;
    end: () => void;
  }>({
    plan: null,
    signalAt: null,
    active: false,
    outcomes: {},
    end: () => {},
  });

  const active: SessionPlayer[] = passAndPlay ? [ctx.players[stage.p]!] : [...ctx.players];
  const zones = ctx.input.layoutZones(active.length);
  void orientation; // re-render on rotation so zones follow the device

  // One round: wait (with optional decoys) → GO → tap window. A pause aborts the round
  // and it restarts on resume, because a pause would distort the measured time.
  useEffect(() => {
    if (stage.kind !== 'round' || life.phase !== 'running') return;
    const rt = runtime.current;
    const plan = planRound(ctx.rng, opts);
    const ids = active.map((p) => p.id);
    let alive = true;
    const cancels: (() => void)[] = [];
    Object.assign(rt, { plan, signalAt: null, active: true, outcomes: {} });
    queueMicrotask(() => {
      if (!alive) return;
      setView('wait');
      setOutcomes({});
    });

    const end = () => {
      if (!alive || !rt.active) return;
      rt.active = false;
      for (const id of ids) {
        const o = rt.outcomes[id] ?? { kind: 'miss' };
        rt.outcomes[id] = o;
        history.current[id]!.push(o);
      }
      setOutcomes({ ...rt.outcomes });
      setAverages((prev) => ({
        ...prev,
        ...Object.fromEntries(ids.map((id) => [id, summarize(history.current[id]!).averageMs])),
      }));
      ctx.audio.play('score');
      setStage({ kind: 'show', p: stage.p, r: stage.r });
    };
    rt.end = end;

    for (const d of plan.decoys) {
      cancels.push(ctx.timer.after(d.atMs, () => setView('decoy')));
      cancels.push(ctx.timer.after(d.atMs + d.durationMs, () => setView('wait')));
    }
    cancels.push(
      ctx.timer.after(plan.waitMs, () => {
        rt.signalAt = performance.now();
        setView('go');
        ctx.audio.play('go');
        cancels.push(ctx.timer.after(plan.windowMs, end));
      }),
    );
    return () => {
      alive = false;
      rt.active = false;
      cancels.forEach((c) => c());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only on stage/phase changes
  }, [stage, life.phase]);

  // Results of a round, then the next round, the next player or the end.
  useEffect(() => {
    if (stage.kind !== 'show' || life.phase !== 'running') return;
    return ctx.timer.after(SHOW_MS, () => {
      if (stage.r + 1 < rounds) return setStage({ kind: 'round', p: stage.p, r: stage.r + 1 });
      if (passAndPlay && stage.p + 1 < ctx.players.length) {
        ctx.turns.next();
        return setStage({ kind: 'handoff', p: stage.p + 1 });
      }
      ctx.finish(buildResult(history.current));
    });
  }, [stage, life.phase, ctx, rounds, passAndPlay]);

  // Pass & play: hand the phone over before each player's set of rounds.
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[stage.p]!.id).then(() => {
      if (alive) setStage({ kind: 'round', p: stage.p, r: 0 });
    });
    return () => {
      alive = false;
    };
  }, [stage, started, ctx]);

  const tap = (player: SessionPlayer, e: React.PointerEvent) => {
    e.preventDefault();
    const rt = runtime.current;
    if (stage.kind !== 'round' || !rt.active || !rt.plan || rt.outcomes[player.id]) return;
    const o = classifyTap(e.timeStamp, rt.signalAt, rt.plan.windowMs);
    rt.outcomes[player.id] = o;
    setOutcomes({ ...rt.outcomes });
    if (o.kind === 'hit') {
      ctx.audio.play('tap');
      ctx.haptics.vibrate('light');
    } else {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('error');
    }
    if (active.every((p) => rt.outcomes[p.id])) rt.end();
  };

  const winners = stage.kind === 'show' && active.length > 1 ? roundWinners(outcomes) : [];
  const roundLabel = stage.kind === 'handoff' ? '' : t.round(stage.r + 1, rounds);

  return (
    <div
      style={{ position: 'absolute', inset: 0, fontFamily: 'Mitr, Kanit, sans-serif', userSelect: 'none' }}
    >
      {zones.map((zone) => {
        const p = active[zone.index]!;
        const o = outcomes[p.id];
        const decided = !!o && stage.kind !== 'handoff';
        const bg = !started
          ? COLORS.wait
          : decided
            ? o.kind === 'hit'
              ? p.color.hex
              : COLORS.out
            : stage.kind === 'round'
              ? COLORS[view]
              : COLORS.wait;
        const fg = decided && o.kind === 'hit' ? p.color.onHex : '#fff';
        const avg = averages[p.id];
        return (
          <ZoneBox
            key={p.id}
            zone={zone}
            onPointerDown={(e) => tap(p, e)}
            style={{
              background: bg,
              borderRadius: 22,
              border: `4px solid ${p.color.hex}`,
              boxSizing: 'border-box',
              transition: 'background-color 40ms',
            }}
          >
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: fg,
                textAlign: 'center',
                padding: 12,
                pointerEvents: 'none',
              }}
            >
              <div style={{ fontSize: 18, opacity: 0.85 }}>
                {p.name} {roundLabel && `· ${roundLabel}`}
              </div>
              {!started ? (
                <>
                  <div style={{ fontSize: 'clamp(22px, 9cqmin, 40px)' }}>{t.howTo}</div>
                  {opts.decoy && <div style={{ fontSize: 16, color: COLORS.decoy }}>{t.decoyHint}</div>}
                </>
              ) : decided ? (
                <>
                  <div style={{ fontSize: 'clamp(30px, 16cqmin, 72px)', lineHeight: 1 }}>
                    {o.kind === 'hit' ? `${o.ms} ms` : o.kind === 'false' ? t.falseStart : t.miss}
                  </div>
                  {o.kind !== 'hit' && (
                    <div style={{ fontSize: 16 }}>
                      {t.penalty(o.kind === 'false' ? FALSE_START_MS : MISS_MS)}
                    </div>
                  )}
                  {winners.includes(p.id) && <div style={{ fontSize: 22 }}>👑 {t.fastest}</div>}
                </>
              ) : (
                <div style={{ fontSize: 'clamp(40px, 22cqmin, 110px)', lineHeight: 1 }}>
                  {stage.kind === 'round'
                    ? view === 'go'
                      ? t.go
                      : view === 'decoy'
                        ? t.decoy
                        : t.wait
                    : t.wait}
                </div>
              )}
              {started && avg !== undefined && (
                <div style={{ fontSize: 14, opacity: 0.75 }}>
                  {t.average} {avg} ms
                </div>
              )}
            </div>
          </ZoneBox>
        );
      })}
    </div>
  );
}
