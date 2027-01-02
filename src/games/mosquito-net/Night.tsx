import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { PuzzleEnd, PuzzleHead, timeBonus, useRoundClock, type BoardProps } from '../_shared/puzzleRounds';
import { useLatest } from '../_shared/hooks';
import type { Play, Pt } from './levels';
import { Looks, draw, toWorld, viewOf, type View } from './render';
import { FAIL_COST, HINT_COST, pointsFor, starsFor } from './score';
import { STEP_MS, Sim, lengthOf, penTo, type Mods } from './sim';
import type { Text } from './text';

export interface NightShared {
  t: Text;
  limitMs: number;
  mods: Mods;
  levels: readonly Play[];
  seeds: readonly number[];
}

/** Shorter than this is a slip of the finger, not a net. */
const MIN_ROPE = 0.6;
const LOST_MS = 1500;
const CONFETTI = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

interface Ended {
  solved: boolean;
  pts: number;
  stars: number;
  tries: number;
  bestMs: number;
  rope: number;
}

export function Night({ ctx, shared, ...board }: BoardProps & { shared: NightShared }) {
  const { t, limitMs, mods } = shared;
  const play = shared.levels[board.n]!;
  const seed = shared.seeds[board.n]!;

  const canvas = useRef<HTMLCanvasElement>(null);
  const [first] = useState(() => new Sim(play, mods, seed));
  const sim = useRef(first);
  const [firstLooks] = useState(() => new Looks());
  const looks = useRef(firstLooks);
  const view = useRef<View>({ w: 1, h: 1, s: 1, ox: 0, oy: 1 });
  const stroke = useRef<Pt[]>([]);
  const pen = useRef<number | null>(null);
  /** Time a lost try has been on show. */
  const lostFor = useRef(0);
  const spare = useRef(0);
  const fails = useRef(0);
  const bestMs = useRef(0);
  const late = useRef(false);
  const done = useRef(false);
  const lastBump = useRef(0);
  const [used, setUsed] = useState(0);
  const [phase, setPhase] = useState<Sim['state']>('draw');
  const [hint, setHint] = useState(false);
  const [end, setEnd] = useState<Ended | null>(null);

  const finish = (solved: boolean) => {
    if (done.current) return;
    done.current = true;
    pen.current = null;
    const ms = clock.spent.current;
    const rope = solved ? lengthOf(stroke.current) : 0;
    const stars = solved ? starsFor(rope, play.ink) : 0;
    const pts = pointsFor({
      won: solved,
      stars,
      bonus: timeBonus(ms, limitMs),
      fails: fails.current,
      hint,
      bestMs: bestMs.current,
    });
    setEnd({ solved, pts, stars, tries: fails.current + (solved ? 1 : 0), bestMs: bestMs.current, rope });
    if (solved) {
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
      const p = sim.current.cat.getPosition();
      for (const c of CONFETTI) looks.current.burst(view.current, p.x, p.y + 0.5, c, 12, 330);
    } else {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
    }
    board.onEnd({ solved, pts, ms });
  };

  const clock = useRoundClock(ctx, limitMs, {
    stopped: end !== null,
    hurry: board.hurry,
    // A net already holding the mosquitoes off gets to finish.
    onTimeout: () => {
      if (sim.current.state === 'run') late.current = true;
      else finish(false);
    },
  });

  const again = () => {
    sim.current = new Sim(play, mods, seed + fails.current);
    stroke.current = [];
    pen.current = null;
    spare.current = 0;
    lostFor.current = 0;
    setUsed(0);
    setPhase('draw');
  };
  const failed = () => {
    const s = sim.current;
    fails.current++;
    bestMs.current = Math.max(bestMs.current, Math.min(s.ms, 7999));
    lostFor.current = 0;
    setPhase('lost');
    const p = s.cat.getPosition();
    looks.current.shake = 1;
    looks.current.flash = 1;
    looks.current.say(p.x, Math.max(1.5, p.y + 1), t.loss[s.loss!], '#fecaca');
    looks.current.say(p.x, Math.max(0.6, p.y), `−${FAIL_COST}`, '#fca5a5');
    looks.current.burst(view.current, p.x, p.y, s.loss === 'splash' ? '#7dd3fc' : '#fca5a5', 22, 260);
    ctx.audio.play('miss');
    ctx.haptics.vibrate('heavy');
  };

  const frame = (dt: number) => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g) return;
    // Layout size, not the bounding box: the board may be turned to face its player.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.current = viewOf(w, h);

    const s = sim.current;
    if (s.state !== 'draw') {
      spare.current += dt;
      while (spare.current >= STEP_MS) {
        spare.current -= STEP_MS;
        for (const e of s.step()) {
          if (e.type === 'bump') {
            looks.current.burst(view.current, e.x, e.y, '#e0f2fe', e.hard ? 9 : 2, 90);
            if (e.hard) looks.current.shake = Math.max(looks.current.shake, 0.35);
            if (s.ms - lastBump.current > 160) {
              lastBump.current = s.ms;
              ctx.audio.play('tick');
            }
          } else if (s.state === 'won') {
            setPhase('won');
            finish(true);
          } else if (!done.current) {
            failed();
            if (late.current) finish(false);
          }
        }
      }
      if (s.state === 'lost' && !done.current) {
        lostFor.current += dt;
        if (lostFor.current > LOST_MS) again();
      }
    }
    draw(
      g,
      view.current,
      {
        play,
        sim: sim.current,
        stroke: sim.current.state === 'draw' ? stroke.current : [],
        hint,
        pen: pen.current !== null,
        won: sim.current.state === 'won',
      },
      looks.current,
      dt / 1000,
    );
  };
  const live = useLatest(frame);
  useEffect(() => ctx.onFrame((dt) => live.current(dt)), [ctx, live]);

  /** Where a finger is, in level units, whichever way the board faces. */
  const at = (e: PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const [lx, ly] =
      board.rotate === 180
        ? [r.width - x, r.height - y]
        : board.rotate === 90
          ? [y, r.width - x]
          : board.rotate === 270
            ? [r.height - y, x]
            : [x, y];
    return toWorld(view.current, lx, ly);
  };
  const drawTo = (to: Pt) => {
    const pts = stroke.current;
    if (penTo(sim.current, pts, to, play.ink.most)) {
      setUsed(lengthOf(pts));
      return;
    }
    if (used >= play.ink.most) return;
    const last = pts[pts.length - 1]!;
    looks.current.say(last[0], last[1] + 0.6, t.empty, '#fde047');
    ctx.audio.play('dryfire');
    setUsed(play.ink.most);
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (done.current || pen.current !== null || sim.current.state !== 'draw') return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone, or this is a test */
    }
    pen.current = e.pointerId;
    stroke.current = [];
    setUsed(0);
    drawTo(at(e));
    ctx.audio.play('tap');
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (pen.current === e.pointerId && !done.current) drawTo(at(e));
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (pen.current !== e.pointerId) return;
    pen.current = null;
    if (done.current) return;
    if (lengthOf(stroke.current) < MIN_ROPE || !sim.current.release(stroke.current)) {
      stroke.current = [];
      setUsed(0);
      return;
    }
    setPhase('run');
    looks.current.shake = 0.3;
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
  };
  const cancel = (e: PointerEvent<HTMLCanvasElement>) => {
    if (pen.current !== e.pointerId) return;
    pen.current = null;
    stroke.current = [];
    setUsed(0);
  };

  const press = (e: PointerEvent, fn: () => void) => {
    e.preventDefault();
    if (!done.current) fn();
  };
  const showHint = () => {
    if (hint) return;
    setHint(true);
    looks.current.say(5, 6, `−${HINT_COST}`, '#fca5a5');
    ctx.audio.play('score');
  };
  /** Give this net up (it counts as a miss) and start another. */
  const redraw = () => {
    if (sim.current.state === 'lost') return again();
    if (sim.current.state !== 'run') return;
    fails.current++;
    bestMs.current = Math.max(bestMs.current, sim.current.ms);
    looks.current.say(5, 6, `−${FAIL_COST}`, '#fca5a5');
    ctx.audio.play('click');
    if (late.current) finish(false);
    else again();
  };

  const { ink } = play;
  const stars = starsFor(used, ink);
  const tools = (
    <>
      <button
        type="button"
        className="pz-btn"
        disabled={phase === 'draw' || !!end}
        onPointerDown={(e) => press(e, redraw)}
      >
        ✏️<small>{t.retry}</small>
      </button>
      <button
        type="button"
        className="pz-btn"
        disabled={hint || !!end}
        onPointerDown={(e) => press(e, showHint)}
      >
        💡
        <small>
          {t.hint} −{HINT_COST}
        </small>
      </button>
    </>
  );
  return (
    <div className="pz-root mn-root">
      <PuzzleHead
        board={board}
        stage={t.stage(board.n + 1, board.of)}
        secs={clock.secs}
        pts={end?.pts ?? 0}
      />
      <div className="mn-ink">
        <div className={`s${stars}`} style={{ width: `${Math.max(0, 100 - (used / ink.most) * 100)}%` }} />
        {[ink.three, ink.two].map((x, i) => (
          <i key={i} className={used <= x ? 'on' : ''} style={{ left: `${100 - (x / ink.most) * 100}%` }}>
            {i ? '⭐⭐' : '⭐⭐⭐'}
          </i>
        ))}
      </div>
      <div className="pz-main">
        <div className="mn-stage">
          <canvas
            ref={canvas}
            className="mn-canvas"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
          />
          {phase === 'draw' && used === 0 && !end && <div className="mn-tip">{t.draw}</div>}
          {end && (
            <PuzzleEnd
              good={end.solved}
              title={end.solved ? `😴 ${t.safe}` : `⏰ ${t.timeUp}`}
              pts={end.pts}
              stars={end.solved ? end.stars : undefined}
              lines={
                end.solved
                  ? [`${t.rope(end.rope.toFixed(1))} · ${t.tries(end.tries)}`]
                  : [t.best(Math.floor(end.bestMs / 1000))]
              }
              first={board.first && t.first}
              waiting={board.waiting && t.waiting}
            />
          )}
        </div>
        {board.compact && <div className="pz-side">{tools}</div>}
      </div>
      {!board.compact && <div className="pz-tools">{tools}</div>}
    </div>
  );
}
