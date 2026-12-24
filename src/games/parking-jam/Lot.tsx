import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  localDelta,
  PuzzleEnd,
  PuzzleHead,
  timeBonus,
  useRoundClock,
  type BoardProps,
} from '../_shared/puzzleRounds';
import { FxLayer, useFx } from '../_shared/svgFx';
import { CarArt } from './CarArt';
import {
  CAT_MS,
  CAT_TAPS,
  EXIT_ROW,
  GUARD_MS,
  HINT_COST,
  SIZE,
  TAXI,
  TICKET_COST,
  TOW_COST,
  WARN_MS,
  isOut,
  pointsFor,
  reach,
  solve,
  starsFor,
  tankFor,
  type Move,
  type Pos,
  type Puzzle,
  type Trouble,
} from './logic';
import type { Text } from './text';

export interface LotShared {
  t: Text;
  limitMs: number;
  ice: boolean;
  fuel: boolean;
  lots: readonly Puzzle[];
  troubles: readonly (readonly Trouble[])[];
}

interface Drag {
  pointer: number;
  car: number;
  x: number;
  y: number;
  /** Screen pixels per cell. */
  cell: number;
  lo: number;
  hi: number;
  off: number;
}

/** What changes as the player plays. Kept in a ref (events come faster than renders) and copied to state. */
interface Game {
  pos: Pos;
  moves: number;
  history: Pos[];
  lost: number;
  cat: { car: number; taps: number; until: number } | null;
  /** The guard is watching until then. */
  redUntil: number;
  red: boolean;
  nextTrouble: number;
  warned: number;
  now: number;
}

interface Ended {
  solved: boolean;
  pts: number;
}

export function Lot({ ctx, shared, ...board }: BoardProps & { shared: LotShared }) {
  const { t, limitMs, ice, fuel } = shared;
  const puzzle = shared.lots[board.n]!;
  const troubles = shared.troubles[board.n]!;
  const { cars, best } = puzzle;
  const tank = tankFor(best);

  const [first] = useState<Game>(() => ({
    pos: puzzle.start,
    moves: 0,
    history: [],
    lost: 0,
    cat: null,
    redUntil: 0,
    red: false,
    nextTrouble: 0,
    warned: 0,
    now: 0,
  }));
  const game = useRef(first);
  const [v, setV] = useState(first);
  const drag = useRef<Drag | null>(null);
  const [held, setHeld] = useState<{ car: number; off: number } | null>(null);
  const [hint, setHint] = useState<Move | null>(null);
  const [warn, setWarn] = useState(false);
  const [shake, setShake] = useState(0);
  const [honk, setHonk] = useState({ car: -1, n: 0 });
  const done = useRef(false);
  const [end, setEnd] = useState<Ended | null>(null);
  const plate = useRef<SVGRectElement>(null);
  const fx = useFx(ctx);

  const patch = (p: Partial<Game>) => {
    game.current = { ...game.current, ...p };
    setV(game.current);
  };
  const middle = (car: number, at = game.current.pos[car]!) => {
    const c = cars[car]!;
    const along = (at + c.len / 2) * 100;
    const across = c.line * 100 + 50;
    return c.horiz ? { x: along, y: across } : { x: across, y: along };
  };
  const say = (car: number, text: string, color: string) => {
    const m = middle(car);
    fx.add('float', Math.min(480, Math.max(120, m.x)), Math.max(60, m.y), { text, color });
  };
  const bad = () => {
    setShake((n) => n + 1);
    ctx.audio.play('miss');
    ctx.haptics.vibrate('heavy');
  };
  const letGo = () => {
    drag.current = null;
    setHeld(null);
  };

  const finish = (solved: boolean) => {
    if (done.current) return;
    done.current = true;
    letGo();
    setHint(null);
    setWarn(false);
    patch({ cat: null, red: false });
    const { moves, lost } = game.current;
    const ms = clock.spent.current;
    const pts = solved ? pointsFor(moves, best, timeBonus(ms, limitMs), lost) : 0;
    setEnd({ solved, pts });
    if (solved) {
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
      fx.add('confetti', 600, EXIT_ROW * 100 + 50);
      fx.add('burst', 430, EXIT_ROW * 100 + 50, { color: '#cbd5e1', size: 1.3 });
    } else bad();
    board.onEnd({ solved, pts, ms });
  };

  const troubleStep = (now: number) => {
    const g = game.current;
    g.now = now;
    const coming = troubles[g.warned];
    if (coming && now >= coming.at - WARN_MS) {
      patch({ warned: g.warned + 1 });
      if (coming.kind === 'guard') {
        setWarn(true);
        ctx.audio.play('dryfire');
      }
    }
    const due = troubles[game.current.nextTrouble];
    if (due && now >= due.at) {
      patch({ nextTrouble: game.current.nextTrouble + 1 });
      if (due.kind === 'guard') {
        // Whatever is being dragged is parked where it is: the ticket is only for touching a car now.
        if (drag.current) drop();
        if (done.current) return;
        setWarn(false);
        patch({ redUntil: now + GUARD_MS, red: true });
        ctx.audio.play('bang');
        ctx.haptics.vibrate('medium');
      } else if (!game.current.cat) {
        let car = due.pick % cars.length;
        if (drag.current?.car === car) car = (car + 1) % cars.length;
        patch({ cat: { car, taps: 0, until: now + CAT_MS } });
        const m = middle(car);
        fx.add('ring', m.x, m.y, { color: '#fdba74' });
        ctx.audio.play('tap');
      }
    }
    if (game.current.red && now >= game.current.redUntil) patch({ red: false });
    if (game.current.cat && now >= game.current.cat.until) patch({ cat: null });
  };

  const clock = useRoundClock(ctx, limitMs, {
    stopped: end !== null,
    hurry: board.hurry,
    onTimeout: () => finish(false),
    onTick: troubleStep,
  });

  const commit = (car: number, to: number) => {
    const g = game.current;
    if (done.current || to === g.pos[car]) return;
    const from = middle(car);
    patch({
      pos: g.pos.map((p, k) => (k === car ? to : p)),
      moves: g.moves + 1,
      history: [...g.history, g.pos],
    });
    setHint(null);
    fx.add('burst', from.x, from.y, { color: '#cbd5e1', size: 0.7 });
    ctx.audio.play('click');
    ctx.haptics.vibrate('light');
    if (isOut(game.current.pos)) finish(true);
    else if (fuel && game.current.moves >= tank) {
      patch({ pos: puzzle.start, moves: 0, history: [], cat: null, lost: game.current.lost + TOW_COST });
      fx.add('float', 300, 300, { text: t.towed, color: '#fca5a5' });
      bad();
    }
  };

  /** Park the car being dragged at the nearest cell (on ice: at the end of its slide). */
  const drop = () => {
    const d = drag.current;
    if (!d) return;
    letGo();
    const from = game.current.pos[d.car]!;
    if (ice) {
      if (Math.abs(d.off) > 0.25) commit(d.car, d.off > 0 ? d.hi : d.lo);
    } else commit(d.car, Math.min(d.hi, Math.max(d.lo, Math.round(from + d.off))));
  };

  const down = (e: PointerEvent<SVGGElement>, car: number) => {
    e.preventDefault();
    if (done.current || drag.current) return;
    const g = game.current;
    if (g.red) {
      patch({ lost: g.lost + TICKET_COST });
      say(car, t.ticket, '#fca5a5');
      bad();
      return;
    }
    if (g.cat?.car === car) {
      const taps = g.cat.taps + 1;
      patch({ cat: taps >= CAT_TAPS ? null : { ...g.cat, taps } });
      const m = middle(car);
      if (taps >= CAT_TAPS) {
        fx.add('burst', m.x, m.y, { color: '#fdba74' });
        ctx.audio.play('score');
      } else {
        say(car, t.catStuck, '#fdba74');
        ctx.audio.play('tap');
      }
      ctx.haptics.vibrate('light');
      return;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone, or this is a test */
    }
    const [lo, hi] = reach(cars, g.pos, car);
    const cell = (plate.current?.getBoundingClientRect().width ?? 0) / SIZE || 50;
    drag.current = { pointer: e.pointerId, car, x: e.clientX, y: e.clientY, cell, lo, hi, off: 0 };
    setHeld({ car, off: 0 });
    ctx.haptics.vibrate('light');
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const [dx, dy] = localDelta(board.rotate, e.clientX - d.x, e.clientY - d.y);
    const from = game.current.pos[d.car]!;
    const raw = (cars[d.car]!.horiz ? dx : dy) / d.cell;
    d.off = Math.min(d.hi - from, Math.max(d.lo - from, raw));
    setHeld({ car: d.car, off: d.off });
    // The taxi drives off as soon as its nose is through the gate.
    if (d.car === TAXI && d.hi === SIZE - 2 && from + d.off > SIZE - 2.05) drop();
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    if (Math.abs(d.off) < 0.08) {
      setHonk((h) => ({ car: d.car, n: h.n + 1 }));
      say(d.car, t.honk, '#fff');
      ctx.audio.play('tap');
    }
    drop();
  };
  const cancel = (e: PointerEvent) => {
    if (drag.current && e.pointerId === drag.current.pointer) letGo();
  };

  const press = (e: PointerEvent, fn: () => void) => {
    e.preventDefault();
    if (!done.current && !game.current.red && !drag.current) fn();
  };
  const undo = () => {
    const g = game.current;
    const prev = g.history[g.history.length - 1];
    if (!prev || fuel) return;
    if (g.cat && prev[g.cat.car] !== g.pos[g.cat.car]) {
      say(g.cat.car, t.catStuck, '#fdba74');
      ctx.audio.play('dryfire');
      return;
    }
    patch({ pos: prev, moves: g.moves - 1, history: g.history.slice(0, -1) });
    setHint(null);
    ctx.audio.play('tap');
  };
  const reset = () => {
    const g = game.current;
    if (!g.history.length) return;
    // With low fuel a restart is a tow, or it would be a free refill.
    patch({ pos: puzzle.start, moves: 0, history: [], cat: null, lost: g.lost + (fuel ? TOW_COST : 0) });
    if (fuel) fx.add('float', 300, 300, { text: `−${TOW_COST}`, color: '#fca5a5' });
    setHint(null);
    setShake((n) => n + 1);
    ctx.audio.play('click');
  };
  const showHint = () => {
    if (hint) return;
    const next = solve(cars, game.current.pos, ice)?.[0];
    if (!next) {
      fx.add('float', 300, 300, { text: t.deadEnd, color: '#fca5a5' });
      ctx.audio.play('dryfire');
      return;
    }
    setHint(next);
    patch({ lost: game.current.lost + HINT_COST });
    say(next.car, `−${HINT_COST}`, '#fca5a5');
    ctx.audio.play('score');
  };

  const at = (k: number): CSSProperties => {
    const c = cars[k]!;
    const gone = end?.solved && k === TAXI;
    const along = (v.pos[k]! + (held?.car === k ? held.off : 0) + (gone ? 6 : 0)) * 100;
    const across = c.line * 100;
    return {
      transform: c.horiz ? `translate(${along}px, ${across}px)` : `translate(${across}px, ${along}px)`,
    };
  };
  const arrow = hint && middleOf(hint);
  function middleOf(m: Move) {
    const c = cars[m.car]!;
    const a = (v.pos[m.car]! + c.len / 2) * 100;
    const b = (m.to + c.len / 2) * 100;
    const y = c.line * 100 + 50;
    return { a, b, y, horiz: c.horiz };
  }

  const count = fuel ? `⛽ ${t.fuel(tank - v.moves)}` : t.moves(v.moves);
  const tools = (
    <>
      <span className={`pj-count${fuel && tank - v.moves <= 3 ? ' low' : ''}`}>
        <b key={v.moves}>{count}</b>
        <small>{t.best(best)}</small>
      </span>
      {!fuel && (
        <button
          type="button"
          className="pz-btn"
          disabled={!v.history.length || !!end}
          onPointerDown={(e) => press(e, undo)}
        >
          ↩️<small>{t.undo}</small>
        </button>
      )}
      <button
        type="button"
        className="pz-btn"
        aria-label={t.reset}
        disabled={!v.history.length || !!end}
        onPointerDown={(e) => press(e, reset)}
      >
        🔄<small>{t.reset}</small>
      </button>
      <button
        type="button"
        className="pz-btn"
        aria-label={t.hint}
        disabled={!!hint || !!end}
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
    <div className={`pz-root pj-root${board.compact ? ' compact' : ''}${v.red ? ' red' : ''}`}>
      <PuzzleHead
        board={board}
        stage={t.stage(board.n + 1, board.of)}
        secs={clock.secs}
        pts={end?.pts ?? 0}
      />
      <div className="pz-main">
        <div className={`pz-stage${shake ? (shake % 2 ? ' s1' : ' s2') : ''}`}>
          <svg
            viewBox="-14 -14 704 628"
            className="pz-svg"
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
          >
            <rect x="-10" y="-10" width="620" height="620" rx="20" className="pj-kerb" />
            <rect ref={plate} x="0" y="0" width="600" height="600" rx="10" className="pj-floor" />
            <rect x="596" y={EXIT_ROW * 100 + 2} width="94" height="96" className="pj-floor" />
            {Array.from({ length: SIZE - 1 }, (_, k) => (
              <path
                key={k}
                className="pj-line"
                d={`M${(k + 1) * 100} 6 V194 M${(k + 1) * 100} 306 V594 M6 ${(k + 1) * 100} H594`}
              />
            ))}
            <path className="pj-way" d={`M20 ${EXIT_ROW * 100 + 50} H680`} />
            <g
              className={`pj-gate${end?.solved ? ' open' : ''}`}
              transform={`translate(612 ${EXIT_ROW * 100})`}
            >
              <rect
                x="-8"
                y="-16"
                width="20"
                height="20"
                rx="5"
                fill="#475569"
                stroke="#14202e"
                strokeWidth="4"
              />
              <g className="pj-arm">
                <rect
                  x="-3"
                  y="-6"
                  width="10"
                  height="102"
                  rx="4"
                  fill="#fff"
                  stroke="#14202e"
                  strokeWidth="3"
                />
                <path d="M2 14 v14 M2 42 v14 M2 70 v14" stroke="#e5383b" strokeWidth="8" />
              </g>
            </g>
            {cars.map((c, k) => (
              <g
                key={k}
                className={`pj-car${held?.car === k ? ' held' : ''}${end?.solved && k === TAXI ? ' gone' : ''}${hint?.car === k ? ' hinted' : ''}`}
                style={at(k)}
                role="button"
                aria-label={k === TAXI ? t.taxi : t.car(k)}
                data-car={k}
                onPointerDown={(e) => down(e, k)}
              >
                <g className="pj-drop" style={{ animationDelay: `${k * 45}ms` }}>
                  <g key={honk.car === k ? honk.n : 0} className={honk.car === k ? 'pj-honk' : undefined}>
                    <CarArt car={c} k={k} />
                  </g>
                </g>
                {v.cat?.car === k && (
                  <text
                    className="pj-cat"
                    x={c.horiz ? c.len * 50 : 50}
                    y={(c.horiz ? 50 : c.len * 50) + 24}
                    textAnchor="middle"
                  >
                    {v.cat.taps ? '🙀' : '😺'}
                    <tspan className="pj-zzz" dx="-8" dy="-30">
                      💤
                    </tspan>
                  </text>
                )}
              </g>
            ))}
            {arrow && (
              <g className="pj-arrow" transform={arrow.horiz ? undefined : 'matrix(0 1 1 0 0 0)'}>
                <path d={`M${arrow.a} ${arrow.y} H${arrow.b}`} />
                <path
                  d={`M${arrow.b - Math.sign(arrow.b - arrow.a) * 26} ${arrow.y - 24} L${arrow.b} ${arrow.y} L${arrow.b - Math.sign(arrow.b - arrow.a) * 26} ${arrow.y + 24}`}
                />
              </g>
            )}
            <FxLayer list={fx.list} />
          </svg>
          {warn && <div className="pz-warn">👮 {t.warn}</div>}
          {v.red && <div className="pj-stop">✋ {t.stop}</div>}
          {end && (
            <PuzzleEnd
              good={end.solved}
              title={end.solved ? `🚕 ${t.out}` : `⏰ ${t.timeUp}`}
              pts={end.pts}
              stars={end.solved ? starsFor(v.moves, best) : undefined}
              lines={
                end.solved
                  ? [t.result(v.moves, best), ...(v.moves <= best ? [`💎 ${t.perfect}`] : [])]
                  : [t.could(best)]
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
