import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { ZoneBox } from '../_shared/ZoneBox';
import {
  finalTarget,
  levelFor,
  limitMs,
  nextCombo,
  planRound,
  points,
  rate,
  secs,
  shown,
  signed,
  standings,
  targetAt,
  type Difficulty,
  type Mods,
  type Rating,
  type RoundPlan,
} from './logic';
import { TEXT } from './text';

const FONT = 'Mitr, Kanit, sans-serif';
const BEAT_MS = 620;
const REVEAL_MS = 2900;
const COUNT_UP_MS = 850;
const SUMMARY_MS = 3400;
const HOP_MS = 650;

type Stage =
  | { kind: 'handoff'; p: number }
  | { kind: 'ready'; p: number; r: number }
  | { kind: 'run'; p: number; r: number }
  | { kind: 'reveal'; p: number; r: number }
  | { kind: 'summary' };

interface Res {
  stop: number | null;
  err: number | null;
  pts: number;
  rating: Rating;
  combo: number;
}

interface Fx {
  id: number;
  pid: string;
  kind: 'ring' | 'confetti' | 'sparks';
  color: string;
}

const RATING_COLOR: Record<Rating, string> = {
  perfect: '#ffd60a',
  great: '#4ade80',
  good: '#38bdf8',
  ok: '#c4b5fd',
  miss: '#f87171',
};

export function OnTheDot({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rounds = Number(ctx.settings.rounds ?? '10');
  const difficulty = (ctx.settings.difficulty ?? 'ramp') as Difficulty;
  const mods: Mods = {
    stretch: ctx.modifiers.includes('stretch'),
    ghost: ctx.modifiers.includes('ghost'),
    shift: ctx.modifiers.includes('shift'),
    runaway: ctx.modifiers.includes('runaway'),
  };
  const passAndPlay = ctx.mode === 'passAndPlay';
  const sameScreen = ctx.mode === 'sameScreen';
  const orientation = useGameOrientation(ctx);
  void orientation; // re-render on rotation so zones follow the device
  const started = life.phase !== 'ready';

  // Every player faces the same rounds, so pass & play is fair.
  const [plans] = useState<RoundPlan[]>(() =>
    Array.from({ length: rounds }, (_, i) => planRound(ctx.rng, levelFor(difficulty, i, rounds), mods)),
  );

  const [stage, setStage] = useState<Stage>(
    passAndPlay ? { kind: 'handoff', p: 0 } : { kind: 'ready', p: 0, r: 0 },
  );
  const [count, setCount] = useState(3);
  const [clock, setClock] = useState(0);
  const [stops, setStops] = useState<Record<string, number>>({});
  const [last, setLast] = useState<Record<string, Res>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [combos, setCombos] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [reveal, setReveal] = useState(0);
  const [shiftN, setShiftN] = useState(0);
  const [hop, setHop] = useState({ x: 0, y: 0, n: 0 });
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState<Record<string, number>>({});
  const fxSeq = useRef(0);

  const rt = useRef({
    startAt: 0,
    active: false,
    stops: {} as Record<string, number>,
    shifted: false,
    lastTick: 0,
    revealAt: 0,
    end: () => {},
  });
  const hist = useRef<Record<string, Res[]>>(Object.fromEntries(ctx.players.map((p) => [p.id, []])));
  const totalsRef = useRef(totals);
  const combosRef = useRef(combos);

  const active: SessionPlayer[] =
    stage.kind === 'summary' || sameScreen
      ? [...ctx.players]
      : [ctx.players[stage.kind === 'handoff' ? stage.p : stage.p]!];
  const zones = ctx.input.layoutZones(sameScreen ? ctx.players.length : 1);
  const r = stage.kind === 'summary' || stage.kind === 'handoff' ? -1 : stage.r;
  const plan = r >= 0 ? plans[r]! : null;

  const burst = (pid: string, kind: Fx['kind'], color: string, ms = 1400) => {
    const id = ++fxSeq.current;
    setFx((f) => [...f, { id, pid, kind, color }]);
    ctx.timer.after(ms, () => setFx((f) => f.filter((x) => x.id !== id)));
  };

  // Countdown 3 · 2 · 1, then the clock starts.
  useEffect(() => {
    if (stage.kind !== 'ready' || life.phase !== 'running') return;
    const cancels: (() => void)[] = [];
    queueMicrotask(() => {
      setCount(3);
      setStops({});
      setClock(0);
      setReveal(0);
    });
    ctx.audio.play('countdown');
    for (const k of [1, 2]) {
      cancels.push(
        ctx.timer.after(k * BEAT_MS, () => {
          setCount(3 - k);
          ctx.audio.play('tick');
        }),
      );
    }
    cancels.push(ctx.timer.after(3 * BEAT_MS, () => setStage({ kind: 'run', p: stage.p, r: stage.r })));
    return () => cancels.forEach((c) => c());
  }, [stage, life.phase, ctx]);

  // A pause would distort the time: the round starts again after the break.
  useEffect(() => {
    if (life.phase === 'paused' && stage.kind === 'run')
      queueMicrotask(() => setStage({ kind: 'ready', p: stage.p, r: stage.r }));
  }, [life.phase, stage]);

  // The run: the clock goes from 0; each player stops theirs; past the limit it stops itself.
  useEffect(() => {
    if (stage.kind !== 'run' || life.phase !== 'running') return;
    const p = plans[stage.r]!;
    const ids = active.map((x) => x.id);
    const R = rt.current;
    let alive = true;
    Object.assign(R, { startAt: performance.now(), active: true, stops: {}, shifted: false, lastTick: 0 });
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');

    const end = () => {
      if (!alive || !R.active) return;
      R.active = false;
      const out: Record<string, Res> = {};
      const nt = { ...totalsRef.current };
      const nc = { ...combosRef.current };
      for (const id of ids) {
        const stop = R.stops[id] ?? null;
        const err = stop === null ? null : stop - finalTarget(p);
        const combo = nextCombo(nc[id] ?? 0, err);
        const res: Res = { stop, err, pts: points(err, combo), rating: rate(err), combo };
        out[id] = res;
        nt[id] = (nt[id] ?? 0) + res.pts;
        nc[id] = combo;
        hist.current[id]!.push(res);
      }
      totalsRef.current = nt;
      combosRef.current = nc;
      R.revealAt = performance.now();
      setLast(out);
      setStage({ kind: 'reveal', p: stage.p, r: stage.r });
      // The verdicts land once the reading has counted up.
      ctx.timer.after(COUNT_UP_MS + 150, () => {
        setTotals(nt);
        setCombos(nc);
        const best = Math.min(...ids.map((id) => Math.abs(out[id]!.err ?? 1e9)));
        let loud: Rating = 'miss';
        for (const id of ids) {
          const res = out[id]!;
          const color = RATING_COLOR[res.rating];
          if (res.rating === 'perfect') {
            burst(id, 'confetti', color, 2200);
            burst(id, 'ring', color);
          } else if (res.rating === 'great' || res.rating === 'good') burst(id, 'sparks', color);
          else if (res.rating === 'miss') setShake((s) => ({ ...s, [id]: (s[id] ?? 0) + 1 }));
          if (ids.length > 1 && Math.abs(res.err ?? 1e9) === best && res.err !== null)
            burst(id, 'ring', '#fff');
          const order: Rating[] = ['miss', 'ok', 'good', 'great', 'perfect'];
          if (order.indexOf(res.rating) > order.indexOf(loud)) loud = res.rating;
        }
        if (loud === 'perfect') {
          ctx.audio.play('win');
          ctx.haptics.vibrate('success');
        } else if (loud === 'great' || loud === 'good') {
          ctx.audio.play('score');
          ctx.haptics.vibrate('medium');
        } else if (loud === 'ok') ctx.audio.play('click');
        else {
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
        }
      });
    };
    R.end = end;

    // Everything in the run follows the real clock (checked each frame), since game-time
    // timers lag behind on a slow device. The game-time limit is only a backstop.
    const cancels: (() => void)[] = [ctx.timer.after(limitMs(p) + 1000, end)];
    let ghostsSeen = 0;
    if (mods.runaway) {
      const move = () => {
        setHop((h) => ({ x: ctx.rng.int(-34, 34), y: ctx.rng.int(-14, 10), n: h.n + 1 }));
        cancels.push(ctx.timer.after(HOP_MS, move));
      };
      move();
    }
    const offFrame = ctx.onFrame(() => {
      if (!R.active) return;
      const now = performance.now() - R.startAt;
      if (now >= limitMs(p)) return end();
      setClock(now);
      if (p.shift && !R.shifted && now >= p.shift.at) {
        R.shifted = true;
        setShiftN((n) => n + 1);
        ctx.audio.play('bang');
        ctx.haptics.vibrate('heavy');
      }
      while (ghostsSeen < p.ghosts.length && now >= p.ghosts[ghostsSeen]!.at) {
        ghostsSeen++;
        ctx.audio.play('dryfire');
      }
      const s = shown(p, now);
      if (s && !s.ghost) {
        const sec = Math.floor(s.value / 1000);
        if (sec > R.lastTick) {
          R.lastTick = sec;
          ctx.audio.play('tick');
        }
      }
    });
    return () => {
      alive = false;
      R.active = false;
      offFrame();
      cancels.forEach((c) => c());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per stage
  }, [stage, life.phase]);

  // The reveal: the reading counts up, verdicts land, then the next round / player / end.
  useEffect(() => {
    if (stage.kind !== 'reveal' || life.phase !== 'running') return;
    const R = rt.current;
    const off = ctx.onFrame(() => {
      const k = Math.min(1, (performance.now() - R.revealAt) / COUNT_UP_MS);
      setReveal(k);
    });
    const done = ctx.timer.after(REVEAL_MS, () => {
      if (stage.r + 1 < rounds) return setStage({ kind: 'ready', p: stage.p, r: stage.r + 1 });
      if (passAndPlay && stage.p + 1 < ctx.players.length) {
        ctx.turns.next();
        return setStage({ kind: 'handoff', p: stage.p + 1 });
      }
      setStage({ kind: 'summary' });
    });
    return () => {
      off();
      done();
    };
  }, [stage, life.phase, ctx, rounds, passAndPlay]);

  // The final board, then the results.
  useEffect(() => {
    if (stage.kind !== 'summary' || life.phase !== 'running') return;
    ctx.audio.play('win');
    for (const p of ctx.players) burst(p.id, 'confetti', p.color.hex, 3000);
    return ctx.timer.after(SUMMARY_MS, () => {
      const all = Object.values(hist.current).flat();
      const errs = all.filter((x) => x.err !== null).map((x) => Math.abs(x.err!));
      ctx.finish(
        resultFromScores(totalsRef.current, {
          scoreUnit: 'points',
          stats: {
            perfects: all.filter((x) => x.rating === 'perfect').length,
            bestMs: errs.length ? Math.min(...errs) : 0,
          },
        }),
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once at the end
  }, [stage, life.phase]);

  // Pass & play: hand the phone over before each player's rounds.
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[stage.p]!.id).then(() => {
      if (alive) setStage({ kind: 'ready', p: stage.p, r: 0 });
    });
    return () => {
      alive = false;
    };
  }, [stage, started, ctx]);

  const press = (pid: string, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const R = rt.current;
    if (stage.kind !== 'run' || !R.active || R.stops[pid] !== undefined) return;
    const at = Math.max(0, e.timeStamp - R.startAt);
    R.stops[pid] = at;
    setStops({ ...R.stops });
    burst(pid, 'ring', '#fff', 700);
    ctx.audio.play('click');
    ctx.haptics.vibrate('medium');
    if (active.every((x) => R.stops[x.id] !== undefined)) R.end();
  };

  const summary = stage.kind === 'summary' ? standings(totals) : [];

  return (
    <div
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        fontFamily: FONT,
        color: '#fff',
        userSelect: 'none',
        background: 'radial-gradient(ellipse at 50% 40%, #1d2a6b 0%, #0b1026 60%, #05060f 100%)',
      }}
    >
      <style>{CSS}</style>
      <div className="od-grid" />
      {zones.map((zone) => {
        const p = active[zone.index] ?? ctx.players[zone.index]!;
        const res = stage.kind === 'reveal' ? last[p.id] : undefined;
        const stopAt = stops[p.id];
        const my = fx.filter((f) => f.pid === p.id);
        const sh = shake[p.id] ?? 0;
        const combo = combos[p.id] ?? 0;
        // The target as announced so far: the start one until a shift, the final one at the reveal.
        const shifted = !!plan?.shift && stage.kind === 'run' && clock >= plan.shift.at;
        const goal = !plan
          ? 0
          : stage.kind === 'run'
            ? targetAt(plan, clock)
            : stage.kind === 'reveal'
              ? finalTarget(plan)
              : plan.target;
        const view = plan && stage.kind === 'run' && stopAt === undefined ? shown(plan, clock) : null;
        const hidden = stage.kind === 'run' && stopAt === undefined && !view;
        const best =
          sameScreen && stage.kind === 'reveal' && reveal >= 1
            ? Math.min(...ctx.players.map((x) => Math.abs(last[x.id]?.err ?? 1e9)))
            : -1;
        return (
          <ZoneBox
            key={p.id}
            zone={zone}
            onPointerDown={!mods.runaway ? (e) => press(p.id, e) : undefined}
            style={{
              borderRadius: sameScreen ? 18 : 0,
              border: sameScreen ? `3px solid ${p.color.hex}` : undefined,
              boxSizing: 'border-box',
            }}
          >
            <div
              className={sh ? (sh % 2 ? 'od-shake' : 'od-shake2') : undefined}
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '2.4cqmin',
                padding: '3cqmin',
                boxSizing: 'border-box',
                textAlign: 'center',
              }}
            >
              {/* Header: who, which round, points, streak */}
              <div className="od-head" style={{ fontSize: 'clamp(12px, 4.2cqmin, 20px)' }}>
                <span style={{ color: p.color.hex, fontWeight: 700 }}>● {p.name}</span>
                {r >= 0 && (
                  <span className="od-chip">
                    {t.round(r + 1, rounds)} · {t.levels[plan!.level]}
                  </span>
                )}
                <span className="od-chip" style={{ color: '#fde047' }}>
                  {(totals[p.id] ?? 0).toLocaleString()} {t.pts}
                </span>
                {combo > 1 && (
                  <span key={`c${combo}`} className="od-combo">
                    🔥 {t.combo(combo)}
                  </span>
                )}
              </div>

              {!started ? (
                <div style={{ fontSize: 'clamp(16px, 6cqmin, 28px)', maxWidth: '90%', lineHeight: 1.4 }}>
                  <div style={{ fontSize: 'clamp(40px, 20cqmin, 90px)' }}>⏱️</div>
                  {t.howTo}
                </div>
              ) : stage.kind === 'summary' ? (
                <div className="od-final">
                  <div style={{ fontSize: 'clamp(20px, 8cqmin, 36px)', color: '#fde047' }}>🏆 {t.final}</div>
                  {summary.map((row, k) => {
                    const pl = ctx.players.find((x) => x.id === row.id)!;
                    return (
                      <div
                        key={row.id}
                        className="od-row"
                        style={{ animationDelay: `${k * 120}ms`, borderColor: pl.color.hex }}
                      >
                        <span>
                          {['🥇', '🥈', '🥉'][row.place - 1] ?? `${row.place}.`} {pl.name}
                        </span>
                        <b style={{ color: '#fde047' }}>{row.total.toLocaleString()}</b>
                      </div>
                    );
                  })}
                </div>
              ) : stage.kind === 'handoff' || !plan ? null : (
                <>
                  {/* Target */}
                  <div className="od-target">
                    {shifted ? (
                      <span key={`sf${shiftN}`} className="od-shift">
                        ⚠️ {t.newTarget}
                      </span>
                    ) : (
                      <span style={{ opacity: 0.75, fontSize: 'clamp(12px, 4cqmin, 18px)' }}>{t.target}</span>
                    )}
                    <b
                      key={`tg${shifted ? shiftN : 0}`}
                      className={shifted ? 'od-flip' : undefined}
                      style={{ fontSize: 'clamp(26px, 12cqmin, 60px)' }}
                    >
                      {secs(goal)}
                    </b>
                  </div>

                  {/* The clock */}
                  <div className={`od-dial${stage.kind === 'run' && view ? ' on' : ''}`}>
                    {stage.kind === 'run' && view && !view.ghost && (
                      <div
                        className="od-sweep"
                        style={{ '--a': `${((view.value % 1000) / 1000) * 360}deg` } as CSSProperties}
                      />
                    )}
                    <div
                      className={`od-digits${hidden ? ' hide' : ''}${view?.ghost ? ' ghost' : ''}`}
                      style={{ fontSize: 'clamp(46px, 24cqmin, 140px)' }}
                    >
                      {stage.kind === 'ready' ? (
                        <span key={`n${count}`} className="od-count">
                          {count}
                        </span>
                      ) : stage.kind === 'reveal' && res ? (
                        res.stop === null ? (
                          <span style={{ color: RATING_COLOR.miss }}>--.--</span>
                        ) : (
                          secs(res.stop * easeOut(reveal))
                        )
                      ) : stopAt !== undefined ? (
                        <span style={{ opacity: 0.6 }}>{t.stopped}</span>
                      ) : view ? (
                        secs(view.value)
                      ) : (
                        <span className="od-q">??.??</span>
                      )}
                    </div>
                    {hidden && <div className="od-hint">{t.hidden}</div>}
                  </div>

                  {/* Verdict or the stop button */}
                  {stage.kind === 'reveal' && res ? (
                    <div className="od-verdict" style={{ visibility: reveal >= 1 ? 'visible' : 'hidden' }}>
                      <Ruler err={res.err} color={RATING_COLOR[res.rating]} show={reveal >= 1} />
                      {reveal >= 1 && (
                        <>
                          <b
                            className="od-rate"
                            style={{
                              color: RATING_COLOR[res.rating],
                              fontSize: 'clamp(26px, 12cqmin, 64px)',
                            }}
                          >
                            {res.stop === null ? t.late : t.ratings[res.rating]}
                          </b>
                          <span style={{ fontSize: 'clamp(13px, 4.4cqmin, 20px)' }}>
                            {res.err !== null && `${t.off} ${signed(res.err)} s · `}
                            <b style={{ color: '#fde047' }}>
                              +{res.pts} {t.pts}
                            </b>
                            {Math.abs(res.err ?? 1e9) === best && ` · 👑 ${t.closest}`}
                          </span>
                          <span className="od-plus" style={{ color: p.color.hex }}>
                            +{res.pts}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`od-stop${stage.kind === 'run' && stopAt === undefined ? ' live' : ''}`}
                      disabled={stage.kind !== 'run' || stopAt !== undefined}
                      onPointerDown={(e) => press(p.id, e)}
                      style={
                        {
                          '--c': p.color.hex,
                          width: mods.runaway ? 'clamp(70px, 26cqmin, 130px)' : 'clamp(90px, 36cqmin, 180px)',
                          height: mods.runaway
                            ? 'clamp(70px, 26cqmin, 130px)'
                            : 'clamp(90px, 36cqmin, 180px)',
                          fontSize: 'clamp(18px, 8cqmin, 38px)',
                          transform:
                            mods.runaway && stage.kind === 'run'
                              ? `translate(${hop.x}cqmin, ${hop.y}cqmin)`
                              : undefined,
                        } as CSSProperties
                      }
                    >
                      {stage.kind === 'run' ? (stopAt === undefined ? t.stop : '✓') : t.ready}
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Bursts */}
            {my.map((f) =>
              f.kind === 'ring' ? (
                <div key={f.id} className="od-ring" style={{ borderColor: f.color }} />
              ) : (
                <div key={f.id} className="od-burst">
                  {Array.from({ length: f.kind === 'confetti' ? 40 : 16 }, (_, i) => {
                    const a = (i / (f.kind === 'confetti' ? 40 : 16)) * Math.PI * 2;
                    const d = f.kind === 'confetti' ? 40 + (i % 5) * 9 : 26 + (i % 3) * 8;
                    return (
                      <i
                        key={i}
                        style={
                          {
                            '--dx': `${Math.cos(a) * d}cqmin`,
                            '--dy': `${Math.sin(a) * d}cqmin`,
                            background:
                              f.kind === 'confetti'
                                ? ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'][i % 5]
                                : f.color,
                            borderRadius: f.kind === 'confetti' && i % 2 ? 1 : '50%',
                            animationDelay: `${(i % 4) * 30}ms`,
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                </div>
              ),
            )}
            {my.some((f) => f.kind === 'confetti') && stage.kind === 'reveal' && <div className="od-shine" />}
          </ZoneBox>
        );
      })}
      {plan?.shift && stage.kind === 'run' && clock >= plan.shift.at && (
        <div key={`fl${shiftN}`} className="od-flash" />
      )}
    </div>
  );
}

const easeOut = (k: number) => 1 - (1 - k) ** 3;

/** Where the stop landed: the target in the middle, ±1.5 s at the ends. */
function Ruler({ err, color, show }: { err: number | null; color: string; show: boolean }) {
  const x = err === null ? 100 : 50 + Math.max(-1, Math.min(1, err / 1500)) * 50;
  return (
    <div className="od-ruler">
      {[-1, -0.5, 0, 0.5, 1].map((m) => (
        <i key={m} style={{ left: `${50 + m * 50}%`, height: m === 0 ? '100%' : '45%' }} />
      ))}
      <div className="od-zone" />
      {show && (
        <b
          className="od-mark"
          style={{ '--x': `${x}%`, background: color, boxShadow: `0 0 12px ${color}` } as CSSProperties}
        />
      )}
    </div>
  );
}

const CSS = `
.od-grid { position: absolute; inset: -50%; pointer-events: none; opacity: .18;
  background: repeating-radial-gradient(circle at 50% 50%, transparent 0 38px, rgba(120,160,255,.5) 39px 40px);
  animation: od-spin 60s linear infinite; }
.od-head { display: flex; gap: 6px; align-items: center; justify-content: center; flex-wrap: wrap; }
.od-chip { padding: 1px 8px; border-radius: 10px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); white-space: nowrap; }
.od-combo { padding: 1px 8px; border-radius: 10px; background: linear-gradient(#ff8a00,#e52e2e); font-weight: 700; animation: od-pop .4s cubic-bezier(.3,1.8,.5,1) both, od-flame 0.6s ease-in-out .4s infinite alternate; }
.od-target { display: flex; flex-direction: column; align-items: center; line-height: 1.05; position: relative; }
.od-target b { color: #fde047; text-shadow: 0 0 14px rgba(253,224,71,.6); font-variant-numeric: tabular-nums; }
.od-flip { animation: od-flip .5s ease-out both; }
.od-shift { white-space: nowrap; font-size: clamp(12px, 4cqmin, 18px); color: #fff; background: #e5383b; padding: 1px 8px; border-radius: 8px; animation: od-pop .35s cubic-bezier(.3,1.8,.5,1) both, od-blink .5s step-end .35s 4; }
.od-dial { position: relative; display: grid; place-items: center; padding: 1.5cqmin 5cqmin; border-radius: 24px; background: rgba(0,0,0,.35); border: 2px solid rgba(120,160,255,.35); box-shadow: inset 0 0 24px rgba(0,0,0,.6); min-width: 60%; overflow: hidden; }
.od-dial.on { border-color: #38bdf8; box-shadow: inset 0 0 24px rgba(0,0,0,.6), 0 0 22px rgba(56,189,248,.45); }
.od-sweep { position: absolute; inset: -40%; background: conic-gradient(from 0deg, rgba(56,189,248,.0) 0deg, rgba(56,189,248,.28) var(--a), transparent var(--a)); pointer-events: none; }
.od-digits { position: relative; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .02em; line-height: 1.05; color: #e0f2fe; text-shadow: 0 0 10px #38bdf8, 0 0 28px rgba(56,189,248,.6); }
.od-digits.hide { animation: od-glitch .5s steps(2) both; }
.od-digits.ghost { color: #fca5a5; text-shadow: 2px 0 #ff006e, -2px 0 #00f5d4, 0 0 20px #ff006e; animation: od-jitter .08s steps(2) infinite; }
.od-q { color: rgba(224,242,254,.35); text-shadow: 3px 0 rgba(255,0,110,.5), -3px 0 rgba(0,245,212,.5); }
.od-hint { position: relative; font-size: clamp(12px, 4cqmin, 18px); color: #a5b4fc; animation: od-blink 1s ease-in-out infinite; }
.od-count { display: inline-block; color: #fde047; animation: od-countin ${BEAT_MS}ms ease-out both; }
.od-stop { position: relative; border-radius: 50%; border: 4px solid #fff; font-family: ${FONT}; font-weight: 800; color: #fff; cursor: pointer; touch-action: none;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--c) 40%, #fff), var(--c) 55%, color-mix(in srgb, var(--c) 55%, #000));
  box-shadow: 0 6px 0 rgba(0,0,0,.45), 0 0 0 6px rgba(255,255,255,.08); transition: transform 220ms cubic-bezier(.3,1.6,.5,1), opacity 200ms; text-shadow: 0 2px 0 rgba(0,0,0,.4); }
.od-stop:disabled { opacity: .45; cursor: default; }
.od-stop.live { animation: od-pulse .9s ease-in-out infinite; }
.od-stop.live::after { content: ''; position: absolute; inset: -10px; border-radius: 50%; border: 3px solid var(--c); animation: od-halo 1.2s ease-out infinite; }
.od-verdict { display: flex; flex-direction: column; align-items: center; gap: 4px; position: relative; width: 82%; }
.od-rate { font-weight: 800; line-height: 1; text-shadow: 0 0 18px currentColor, 0 4px 0 rgba(0,0,0,.5); animation: od-slam .45s cubic-bezier(.2,1.8,.4,1) both; }
.od-plus { position: absolute; right: 0; top: 30%; font-weight: 800; font-size: clamp(16px, 6cqmin, 30px); text-shadow: 0 2px 0 #000; animation: od-rise 1.4s ease-out both; }
.od-ruler { position: relative; width: 100%; height: 18px; border-radius: 9px; background: linear-gradient(90deg, #7f1d1d, #a16207 25%, #166534 45%, #166534 55%, #a16207 75%, #7f1d1d); border: 2px solid rgba(255,255,255,.35); }
.od-ruler i { position: absolute; bottom: 0; width: 2px; margin-left: -1px; background: rgba(255,255,255,.7); }
.od-zone { position: absolute; left: 48.5%; width: 3%; top: -4px; bottom: -4px; background: rgba(253,224,71,.5); border-radius: 3px; }
.od-mark { position: absolute; top: -7px; width: 8px; height: 28px; margin-left: -4px; border-radius: 4px; border: 2px solid #fff; left: var(--x); animation: od-slide .55s cubic-bezier(.3,1.5,.5,1) both; }
.od-final { display: flex; flex-direction: column; gap: 6px; min-width: 60%; }
.od-row { display: flex; justify-content: space-between; gap: 16px; padding: 4px 12px; border-radius: 12px; border: 2px solid; background: rgba(0,0,0,.35); font-size: clamp(14px, 5cqmin, 22px); animation: od-pop .4s cubic-bezier(.3,1.8,.5,1) both; }
.od-ring { position: absolute; left: 50%; top: 55%; width: 40cqmin; height: 40cqmin; margin: -20cqmin; border-radius: 50%; border: 5px solid; pointer-events: none; animation: od-ring .7s ease-out both; }
.od-burst { position: absolute; left: 50%; top: 50%; pointer-events: none; }
.od-burst i { position: absolute; width: 9px; height: 9px; margin: -4.5px; animation: od-fly 1.2s cubic-bezier(.2,.8,.3,1) both; }
.od-shine { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.35) 50%, transparent 65%); animation: od-shine 1s ease-out both; }
.od-flash { position: absolute; inset: 0; pointer-events: none; background: rgba(229,56,59,.35); animation: od-fade .5s ease-out both; }
.od-shake { animation: od-shake .45s linear; }
.od-shake2 { animation: od-shake2 .45s linear; }
@keyframes od-spin { to { transform: rotate(360deg) } }
@keyframes od-pop { 0% { transform: scale(0); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
@keyframes od-flame { 0% { filter: brightness(1) } 100% { filter: brightness(1.35) drop-shadow(0 0 6px #ff8a00) } }
@keyframes od-flip { 0% { transform: rotateX(90deg); color: #f87171 } 60% { transform: rotateX(-20deg) } 100% { transform: none } }
@keyframes od-blink { 50% { opacity: .35 } }
@keyframes od-glitch { 0% { transform: skewX(-20deg) translateX(-6px); filter: hue-rotate(90deg) } 50% { transform: skewX(15deg) translateX(5px); opacity: .5 } 100% { transform: none } }
@keyframes od-jitter { 0% { transform: translate(-2px, 1px) } 100% { transform: translate(2px, -1px) } }
@keyframes od-countin { 0% { transform: scale(2.2); opacity: 0 } 30% { transform: scale(1); opacity: 1 } 100% { transform: scale(.85); opacity: .6 } }
@keyframes od-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.05) } }
@keyframes od-halo { 0% { transform: scale(.9); opacity: .9 } 100% { transform: scale(1.35); opacity: 0 } }
@keyframes od-slam { 0% { transform: scale(3) rotate(-8deg); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes od-rise { 0% { transform: translateY(10px); opacity: 0 } 20% { opacity: 1 } 100% { transform: translateY(-40px); opacity: 0 } }
@keyframes od-slide { 0% { left: 50%; opacity: 0 } 100% { left: var(--x); opacity: 1 } }
@keyframes od-ring { 0% { transform: scale(.2); opacity: 1 } 100% { transform: scale(1.8); opacity: 0 } }
@keyframes od-fly { 0% { transform: translate(0,0) scale(1); opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) scale(.4) rotate(360deg); opacity: 0 } }
@keyframes od-shine { 0% { transform: translateX(-100%) } 100% { transform: translateX(100%) } }
@keyframes od-fade { 0% { opacity: 1 } 100% { opacity: 0 } }
@keyframes od-shake { 0%,100% { transform: none } 20% { transform: translateX(-8px) } 40% { transform: translateX(7px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(3px) } }
@keyframes od-shake2 { 0%,100% { transform: none } 20% { transform: translateX(-8px) } 40% { transform: translateX(7px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(3px) } }
`;
