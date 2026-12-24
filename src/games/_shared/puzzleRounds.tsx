/* eslint-disable react-refresh/only-export-components -- the round clock and scoring live beside the shell that uses them */
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import type { GameContext, SessionPlayer, ZoneRect } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { useGameOrientation, useLatest } from './hooks';
import type { GameLife } from './react';
import { ZoneBox } from './ZoneBox';

/**
 * Shell for puzzle games played in rounds: solo, pass & play (each player does the whole
 * set, then hands the phone on) and same-screen races (everybody solves the same puzzle at
 * once). The game supplies the puzzles and draws one player's board; this keeps the score.
 */
export const FIRST_PTS = 100;
/** In a race, how long the others get once somebody has solved the puzzle. */
export const HURRY_MS = 30_000;
const SHOW_MS = 3000;

export interface RoundEnd {
  solved: boolean;
  pts: number;
  /** Game time spent on the puzzle. */
  ms: number;
}

export interface BoardProps {
  ctx: GameContext;
  player: SessionPlayer;
  /** Index of the puzzle. */
  n: number;
  of: number;
  /** Points from earlier puzzles. */
  base: number;
  /** Two boards share the screen. */
  compact: boolean;
  rotate: ZoneRect['rotate'];
  /** Someone else has solved it: HURRY_MS left at most. */
  hurry: boolean;
  /** Won the first-to-solve bonus (known once everyone is done). */
  first: boolean;
  /** Others are still playing this puzzle. */
  waiting: boolean;
  onEnd(end: RoundEnd): void;
}

/** Whoever solved it in the least time; everybody on an exact tie; nobody if nobody did. */
export function firstToSolve(ends: Readonly<Record<string, RoundEnd>>): string[] {
  const done = Object.entries(ends).filter(([, e]) => e.solved);
  const best = Math.min(...done.map(([, e]) => e.ms));
  return done.filter(([, e]) => e.ms === best).map(([id]) => id);
}

/** Up to 100 points for the share of the time that is left. */
export const timeBonus = (ms: number, limitMs: number) =>
  Math.round(100 * Math.min(1, Math.max(0, 1 - ms / limitMs)));

type Step = { kind: 'handoff' | 'play'; p: number; n: number };

export function PuzzleRounds<S>({
  ctx,
  life,
  count,
  intro,
  css,
  Board,
  shared,
}: {
  ctx: GameContext;
  life: GameLife;
  count: number;
  intro: ReactNode;
  css: string;
  Board: ComponentType<BoardProps & { shared: S }>;
  /** What every board needs besides the round itself: puzzles, texts, settings. */
  shared: S;
}) {
  const passAndPlay = ctx.mode === 'passAndPlay';
  const sameScreen = ctx.mode === 'sameScreen';
  useGameOrientation(ctx); // re-render on rotation so the zones follow
  const started = life.phase !== 'ready';

  const [step, setStep] = useState<Step>({ kind: passAndPlay ? 'handoff' : 'play', p: 0, n: 0 });
  const [scores, setScores] = useState<Record<string, number>>({});
  const [ends, setEnds] = useState<Record<string, RoundEnd>>({});
  const [first, setFirst] = useState<string[]>([]);
  const endsRef = useRef<Record<string, RoundEnd>>({});
  const total = useRef<Record<string, number>>({});
  const solved = useRef(0);

  const active: readonly SessionPlayer[] = sameScreen ? ctx.players : [ctx.players[step.p]!];
  const zones = ctx.input.layoutZones(active.length);

  useEffect(() => {
    if (step.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[step.p]!.id).then(() => {
      if (alive) setStep({ ...step, kind: 'play' });
    });
    return () => {
      alive = false;
    };
  }, [step, started, ctx]);

  const next = () => {
    endsRef.current = {};
    setEnds({});
    setFirst([]);
    setScores({ ...total.current });
    if (step.n + 1 < count) setStep({ ...step, n: step.n + 1 });
    else if (passAndPlay && step.p + 1 < ctx.players.length) {
      ctx.turns.next();
      setStep({ kind: 'handoff', p: step.p + 1, n: 0 });
    } else
      ctx.finish(
        resultFromScores(Object.fromEntries(ctx.players.map((p) => [p.id, total.current[p.id] ?? 0])), {
          scoreUnit: 'points',
          stats: { solved: solved.current },
        }),
      );
  };

  const onEnd = (id: string, end: RoundEnd) => {
    if (endsRef.current[id]) return;
    const all = { ...endsRef.current, [id]: end };
    endsRef.current = all;
    setEnds(all);
    const give = (pid: string, n: number) => {
      total.current[pid] = (total.current[pid] ?? 0) + n;
    };
    give(id, end.pts);
    if (end.solved) solved.current++;
    if (!active.every((p) => all[p.id])) return;
    if (sameScreen) {
      const won = firstToSolve(all);
      won.forEach((pid) => give(pid, FIRST_PTS));
      setFirst(won);
    }
    ctx.timer.after(SHOW_MS, next);
  };

  return (
    <div data-full-motion className="pz-app">
      <style>{PUZZLE_CSS + css}</style>
      {!started ? (
        <div className="pz-intro">{intro}</div>
      ) : step.kind === 'handoff' ? null : (
        zones.map((zone) => {
          const p = active[zone.index]!;
          return (
            <ZoneBox
              key={p.id}
              zone={zone}
              style={{ boxSizing: 'border-box', border: sameScreen ? `3px solid ${p.color.hex}` : undefined }}
            >
              {/* Keyed by puzzle, so every board starts from fresh state */}
              <div key={`${step.p}-${step.n}`} className="pz-zone">
                <Board
                  ctx={ctx}
                  shared={shared}
                  player={p}
                  n={step.n}
                  of={count}
                  base={scores[p.id] ?? 0}
                  compact={sameScreen}
                  rotate={zone.rotate}
                  hurry={active.some((x) => x.id !== p.id && ends[x.id]?.solved)}
                  first={first.includes(p.id)}
                  waiting={active.some((x) => !ends[x.id])}
                  onEnd={(e) => onEnd(p.id, e)}
                />
              </div>
            </ZoneBox>
          );
        })
      )}
    </div>
  );
}

/** Counts a puzzle down on game time, so a pause freezes it. */
export function useRoundClock(
  ctx: GameContext,
  limitMs: number,
  opts: { stopped: boolean; hurry: boolean; onTimeout(): void; onTick?(spentMs: number, dt: number): void },
) {
  const spent = useRef(0);
  const taken = useRef(0);
  const [secs, setSecs] = useState(Math.ceil(limitMs / 1000));
  const live = useLatest(opts);
  useEffect(() => {
    let left = limitMs;
    let shown = Math.ceil(limitMs / 1000);
    let over = false;
    return ctx.onFrame((dt) => {
      const o = live.current;
      if (o.stopped || over) return;
      const step = dt + taken.current;
      taken.current = 0;
      spent.current += step;
      left -= step;
      if (o.hurry) left = Math.min(left, HURRY_MS);
      const s = Math.max(0, Math.ceil(left / 1000));
      if (s !== shown) {
        shown = s;
        setSecs(s);
        if (s > 0 && s <= 10) ctx.audio.play('tick');
      }
      if (left <= 0) {
        over = true;
        o.onTimeout();
      } else o.onTick?.(spent.current, dt);
    });
  }, [ctx, limitMs, live]);
  /** Take time off the clock as a penalty (from the next frame). */
  const take = (ms: number) => {
    taken.current += ms;
  };
  return { secs, spent, take };
}

/** A finger's movement on screen, as seen by a player whose zone is turned. */
export function localDelta(rotate: ZoneRect['rotate'], dx: number, dy: number): [number, number] {
  if (rotate === 180) return [-dx, -dy];
  if (rotate === 90) return [dy, -dx];
  if (rotate === 270) return [-dy, dx];
  return [dx, dy];
}

export function PuzzleHead({
  board,
  stage,
  secs,
  pts,
  children,
}: {
  board: Pick<BoardProps, 'player' | 'base' | 'first' | 'compact' | 'hurry'>;
  stage: string;
  secs: number;
  pts: number;
  children?: ReactNode;
}) {
  const score = board.base + pts + (board.first ? FIRST_PTS : 0);
  return (
    <div
      className={`pz-head${board.compact ? ' compact' : ''}`}
      style={{ '--c': board.player.color.hex } as CSSProperties}
    >
      <span className="pz-name">
        ● <span>{board.player.name}</span>
      </span>
      <span className="pz-chip">{stage}</span>
      <span className={`pz-chip${secs <= 10 || board.hurry ? ' hurry' : ''}`}>⏱ {secs}</span>
      <span key={score} className="pz-chip pts">
        {score.toLocaleString()}
      </span>
      {children}
    </div>
  );
}

export function PuzzleEnd({
  good,
  title,
  pts,
  stars,
  lines,
  first,
  waiting,
}: {
  good: boolean;
  title: string;
  pts: number;
  stars?: number;
  lines: readonly string[];
  /** Text of the first-to-solve badge, if this player won it. */
  first?: string | false;
  waiting?: string | false;
}) {
  return (
    <div className={`pz-end ${good ? 'good' : 'bad'}`}>
      <div className="pz-end-title">{title}</div>
      {stars !== undefined && (
        <div className="pz-stars">
          {[1, 2, 3].map((k) => (
            <span key={k} className={k <= stars ? 'on' : ''} style={{ animationDelay: `${400 + k * 180}ms` }}>
              ⭐
            </span>
          ))}
        </div>
      )}
      <div className="pz-end-pts">+{pts}</div>
      {lines.map((l) => (
        <div key={l} className="pz-end-sub">
          {l}
        </div>
      ))}
      {first && <div className="pz-first">🏁 {first}</div>}
      {waiting && <div className="pz-end-sub">{waiting}</div>}
    </div>
  );
}

export const PUZZLE_CSS = `
.pz-app { position: absolute; inset: 0; overflow: hidden; font-family: Mitr, Kanit, sans-serif; color: #fff; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; background: var(--pz-bg, #1e293b); }
.pz-app button { font-family: inherit; touch-action: none; }
.pz-intro { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; font-size: 19px; line-height: 1.6; white-space: pre-line; }
.pz-intro-icon { font-size: 84px; animation: pz-bob 1.6s ease-in-out infinite; }
.pz-zone { position: absolute; inset: 0; }
.pz-root { position: absolute; inset: 0; display: flex; flex-direction: column; max-width: 600px; margin: 0 auto; }
.pz-head { display: flex; align-items: center; gap: 6px; padding: 7px 8px; font-size: 15px; font-weight: 600; background: rgba(0,0,0,.3); }
.pz-head.compact { padding: 3px 6px; gap: 4px; font-size: 14px; }
.pz-name { flex: 1; min-width: 0; display: flex; gap: 4px; color: var(--c); }
.pz-name span { color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pz-chip { padding: 2px 9px; border-radius: 10px; background: rgba(0,0,0,.38); white-space: nowrap; font-variant-numeric: tabular-nums; }
.pz-chip.pts { color: #fde047; animation: pz-pop .3s cubic-bezier(.3,1.8,.5,1); }
.pz-chip.hurry { background: #dc2626; animation: pz-pulse .4s ease-in-out infinite alternate; }
.pz-tools { display: flex; justify-content: center; align-items: center; gap: 8px; padding: 6px 8px; }
.pz-btn { min-height: 44px; padding: 0 14px; border-radius: 14px; border: 2px solid rgba(255,255,255,.35); background: rgba(255,255,255,.14); color: #fff; font-size: 15px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.pz-btn small { display: block; font-size: 13px; line-height: 1.2; }
.pz-tools .pz-btn { flex: 0 1 112px; min-width: 0; min-height: 50px; padding: 2px 6px; }
.pz-btn:active { transform: scale(.93); }
.pz-btn:disabled { opacity: .35; cursor: default; transform: none; }
.pz-stage { position: relative; flex: 1; min-height: 0; padding: 4px; }
.pz-stage.s1 { animation: pz-shake .45s linear; } .pz-stage.s2 { animation: pz-shake2 .45s linear; }
.pz-svg { display: block; width: 100%; height: 100%; touch-action: none; overflow: visible; }
.pz-main { flex: 1; min-height: 0; display: flex; }
.pz-main .pz-stage { min-width: 0; }
.pz-side { width: 66px; display: flex; flex-direction: column; justify-content: center; gap: 6px; padding: 2px 4px 2px 0; }
.pz-side .pz-btn { padding: 0 2px; min-height: 44px; font-size: 14px; }
.pz-warn { position: absolute; left: 50%; top: 36%; translate: -50% 0; padding: 6px 18px; border-radius: 16px; font-size: 22px; font-weight: 700; white-space: nowrap; pointer-events: none; background: #dc2626; border: 3px solid #fff; animation: pz-pulse .22s ease-in-out infinite alternate; }
.pz-end { position: absolute; z-index: 5; left: 50%; top: 50%; translate: -50% -50%; width: max-content; min-width: 220px; max-width: 96%; box-sizing: border-box; padding: 10px 20px; border-radius: 22px; text-align: center; pointer-events: none; color: #14202e; border: 4px solid #14202e; animation: pz-slam .45s cubic-bezier(.3,1.5,.5,1) .5s both; }
.pz-end.good { background: linear-gradient(#a7f3d0, #38bdf8); } .pz-end.bad { background: linear-gradient(#fecaca, #fca5a5); }
.pz-end-title { font-size: 24px; font-weight: 700; } .pz-end-pts { font-size: 40px; line-height: 1.1; font-weight: 700; animation: pz-pop .5s cubic-bezier(.3,1.8,.5,1) .9s both; } .pz-end-sub { font-size: 15px; }
.pz-stars { font-size: 32px; line-height: 1.2; } .pz-stars span { display: inline-block; filter: grayscale(1); opacity: .35; } .pz-stars .on { filter: none; opacity: 1; animation: pz-star .5s cubic-bezier(.3,1.8,.5,1) both; }
.pz-first { display: inline-block; margin-top: 4px; padding: 2px 14px; border-radius: 12px; font-weight: 700; background: #fde047; animation: pz-pop .5s cubic-bezier(.3,1.8,.5,1) both; }
@keyframes pz-bob { 50% { transform: translateY(-12px) rotate(-5deg); } }
@keyframes pz-pop { from { transform: scale(.4); } }
@keyframes pz-pulse { to { transform: scale(1.06); } }
@keyframes pz-star { from { transform: scale(3) rotate(-90deg); opacity: 0; } }
@keyframes pz-slam { from { transform: scale(2.4) rotate(-9deg); opacity: 0; } }
@keyframes pz-shake { 15% { transform: translate(-7px, 4px); } 35% { transform: translate(7px, -4px); } 55% { transform: translate(-5px, -3px); } 75% { transform: translate(4px, 3px); } }
@keyframes pz-shake2 { 15% { transform: translate(7px, -4px); } 35% { transform: translate(-7px, 4px); } 55% { transform: translate(5px, 3px); } 75% { transform: translate(-4px, -3px); } }
.fx, .fx-ring, .fx-float { pointer-events: none; }
.fx circle { animation: fx-fly .6s ease-out both; } .fx.confetti circle { animation: fx-fall 1.5s ease-out both; }
.fx-ring { fill: none; stroke-width: 6; transform-box: fill-box; transform-origin: center; animation: fx-ring .45s ease-out both; }
.fx-float { stroke: #14202e; stroke-width: 8; paint-order: stroke; font-size: 40px; font-weight: 700; animation: fx-float 1.1s ease-out both; }
@keyframes fx-fly { to { transform: translate(var(--dx), var(--dy)) scale(.2); opacity: 0; } }
@keyframes fx-fall { 45% { transform: translate(calc(var(--dx) * .7), var(--dy)); opacity: 1; } to { transform: translate(var(--dx), 90px) scale(.5); opacity: 0; } }
@keyframes fx-ring { from { transform: scale(.4); } to { transform: scale(1.2); opacity: 0; } }
@keyframes fx-float { from { transform: translateY(10px); opacity: 0; } 25% { opacity: 1; } to { transform: translateY(-64px); opacity: 0; } }
`;
