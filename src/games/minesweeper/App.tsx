import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PINK, ScoreStrip, SOFT, Title, btn, center, shell } from '../_shared/ui';
import {
  POINTS_PER_CELL,
  SURVIVOR_BONUS,
  buildResult,
  chord,
  emptyBoard,
  flagsPlaced,
  hiddenMine,
  randomClosed,
  reveal,
  safeLeft,
  showMines,
  soloPoints,
  toggleFlag,
  type Board,
  type RevealResult,
  type Size,
} from './logic';
import { TEXT } from './text';

const LONG_PRESS_MS = 380;
const END_DELAY_MS = 1600;
/** A blow-up or a clear plays out longer before the results. */
const BIG_END_MS = 2800;
/** Ripple speed: delay per ring of cells away from the tap. */
const RIPPLE_MS = 38;
const GAP = 2;
const PAD = 6;
const CHAIN_MS = 90;
/** Fog troublemaker: an opened number hides this long after it was last seen. */
const FOG_MS = 4000;
/** Itchy-finger troublemaker: think longer than this and a random cell opens. */
const ITCHY_MS = 8000;
/** Lucky-clover troublemaker: chance a move finds a mine for you. */
const LUCKY_CHANCE = 0.2;

const CSS = `
@keyframes ms-open { 0% { transform: scale(.35) rotateX(85deg); filter: brightness(1.8) } 60% { transform: scale(1.1) } 100% { transform: none; filter: none } }
@keyframes ms-flag { 0% { transform: translateY(-70%) scale(1.8); opacity: 0 } 55% { transform: translateY(6%) scale(.9); opacity: 1 } 75% { transform: rotate(-14deg) } 90% { transform: rotate(8deg) } 100% { transform: none } }
@keyframes ms-mine { 0% { transform: none; background: #a78bfa; font-size: 0 } 35% { transform: scale(1.4); background: #ffd23f } 60% { background: #ff4d6d } 100% { transform: none } }
@keyframes ms-shine { 0%, 100% { transform: none; filter: none } 45% { transform: scale(1.12); filter: brightness(1.45) drop-shadow(0 0 6px #ffd23f) } }
@keyframes ms-shake { 0%, 100% { transform: none } 15% { transform: translate(-7px, 4px) } 30% { transform: translate(6px, -5px) } 45% { transform: translate(-5px, -3px) } 60% { transform: translate(4px, 5px) } 80% { transform: translate(-2px, 2px) } }
@keyframes ms-shake2 { 0%, 100% { transform: none } 15% { transform: translate(7px, -4px) } 30% { transform: translate(-6px, 5px) } 45% { transform: translate(5px, 3px) } 60% { transform: translate(-4px, -5px) } 80% { transform: translate(2px, -2px) } }
@keyframes ms-spark { from { transform: translate(-50%, -50%) rotate(var(--a)) translateX(0) scale(1); opacity: 1 } to { transform: translate(-50%, -50%) rotate(var(--a)) translateX(var(--d)) scale(.2); opacity: 0 } }
@keyframes ms-ring { from { transform: translate(-50%, -50%) scale(.2); opacity: .95 } to { transform: translate(-50%, -50%) scale(3.2); opacity: 0 } }
@keyframes ms-float { 0% { transform: translate(-50%, -30%) scale(.6); opacity: 0 } 20% { transform: translate(-50%, -60%) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, -190%) scale(1); opacity: 0 } }
@keyframes ms-confetti { from { transform: translate(0, -30px) rotate(0deg); opacity: 1 } to { transform: translate(var(--dx), var(--fall)) rotate(var(--r)); opacity: .85 } }
@keyframes ms-flash { from { opacity: .75 } to { opacity: 0 } }
@keyframes ms-unfog { 0% { transform: scale(.8); filter: blur(3px) brightness(1.6) } 60% { transform: scale(1.12); filter: none } 100% { transform: none } }
@keyframes ms-lucky { 0% { transform: scale(.2) rotate(-90deg); filter: brightness(2.2) drop-shadow(0 0 10px #4ade80) } 60% { transform: scale(1.35) rotate(10deg) } 100% { transform: none; filter: none } }
@keyframes ms-itchy { from { transform: scaleX(1) } to { transform: scaleX(0) } }
@keyframes ms-itchy-warn { 0%, 100% { background: #ffd23f } 50% { background: #ff4d6d } }
@keyframes ms-glow { 0%, 100% { box-shadow: 0 4px 0 #231942 } 50% { box-shadow: 0 4px 0 #231942, 0 0 34px 8px #ffd23faa } }
`;

type Fx = { name: 'open' | 'flag' | 'mine' | 'shine' | 'unfog' | 'lucky'; delay: number };
type Burst =
  | { id: number; kind: 'boom'; x: number; y: number }
  | { id: number; kind: 'float'; x: number; y: number; text: string; color: string }
  | { id: number; kind: 'confetti' }
  | { id: number; kind: 'flash'; color: string };

/** A burst before it gets its id. */
type NewBurst = Burst extends infer B ? (B extends Burst ? Omit<B, 'id'> : never) : never;

const CONFETTI = ['#ff4d8d', '#ffc93c', '#2ec27e', '#3a86ff', '#8b5cf6', '#ff6b3d'];

/** Number colours, 1 to 8. */
const NUM = ['', '#3a86ff', '#2ec27e', '#e5383b', '#7b2cbf', '#9d0208', '#0f766e', INK, '#6b7280'];

export function Minesweeper({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const size = (ctx.settings.size ?? 'small') as Size;
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const mods = {
    more: ctx.modifiers.includes('moreMines'),
    fog: ctx.modifiers.includes('fog'),
    itchy: ctx.modifiers.includes('itchy'),
    lucky: ctx.modifiers.includes('lucky'),
  };

  const [board, setBoard] = useState<Board>(() => emptyBoard(size, mods.more));
  const [flagMode, setFlagMode] = useState(false);
  const [boom, setBoom] = useState<number | null>(null);
  const [banner, setBanner] = useState('');
  const [current, setCurrent] = useState(ctx.turns.current);
  const [alive, setAlive] = useState<string[]>(() => ctx.players.map((p) => p.id));
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [seconds, setSeconds] = useState(0);
  const [over, setOver] = useState(false);
  // Effects: per-cell animations, bursts drawn over the board, and a board shake.
  const [fx, setFx] = useState<Record<number, Fx>>({});
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [shake, setShake] = useState(0);
  // Fog: when each opened cell was last seen; the clock the fog is judged by.
  const [seenAt, setSeenAt] = useState<Record<number, number>>({});
  const [now, setNow] = useState(0);
  // Itchy finger: moves made so far (restarts the countdown bar).
  const [moves, setMoves] = useState(0);
  const moveAt = useRef(0);
  const itchyRef = useRef<() => void>(() => {});
  const burstId = useRef(0);
  const boardRef = useRef(board);
  const totalsRef = useRef(totals);
  const aliveRef = useRef(alive);
  const ended = useRef(false);
  const startedAt = useRef<number | null>(null);
  const press = useRef<{ cell: number; fired: boolean; cancel: () => void } | null>(null);
  const cellRef = useRef(30);
  // The board is sized in pixels to fit the space it has.
  const area = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ w: 360, h: 520 });
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () => setFit({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [started]);

  useEffect(() => {
    cellRef.current = cellSizeFor(fit, board.rows, board.cols);
  }, [fit, board.rows, board.cols]);

  const player = ctx.players.find((p) => p.id === current) ?? ctx.players[0]!;
  const minesLeft = board.mines - flagsPlaced(board);

  // The clock starts on the first reveal.
  useEffect(() => {
    if (!running) return;
    let acc = 0;
    return ctx.onFrame((dt) => {
      acc += dt;
      if (acc < 250 || startedAt.current === null || ended.current) return;
      acc = 0;
      const at = ctx.timer.now();
      setSeconds(Math.floor((at - startedAt.current) / 1000));
      setNow(at);
      if (mods.itchy && at - moveAt.current >= ITCHY_MS) itchyRef.current();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- itchyRef is always current
  }, [running, ctx]);

  const say = (text: string, ms = 1300) => {
    setBanner(text);
    ctx.timer.after(ms, () => setBanner((b) => (b === text ? '' : b)));
  };

  /** Rings of cells away from `from` (for ripples). */
  const ringDist = (b: Board, from: number, i: number) =>
    Math.max(
      Math.abs(Math.floor(i / b.cols) - Math.floor(from / b.cols)),
      Math.abs((i % b.cols) - (from % b.cols)),
    );

  const animate = (cells: Record<number, Fx>) => setFx((cur) => ({ ...cur, ...cells }));

  const burst = (b: NewBurst, ms: number) => {
    const id = ++burstId.current;
    setBursts((cur) => [...cur, { ...b, id } as Burst]);
    ctx.timer.after(ms, () => setBursts((cur) => cur.filter((x) => x.id !== id)));
  };

  const shakeBoard = () => setShake((n) => n + 1);

  /** Centre of a cell, in board pixels. */
  const spot = (i: number) => ({
    x: PAD + (i % boardRef.current.cols) * (cellRef.current + GAP) + cellRef.current / 2,
    y: PAD + Math.floor(i / boardRef.current.cols) * (cellRef.current + GAP) + cellRef.current / 2,
  });

  /** Ripple newly opened cells out from the tapped one. */
  const rippleOpen = (before: Board, after: Board, from: number) => {
    const cells: Record<number, Fx> = {};
    const seen: Record<number, number> = {};
    const at = ctx.timer.now();
    after.cells.forEach((c, i) => {
      if (c.open && !before.cells[i]!.open && !c.mine) {
        cells[i] = { name: 'open', delay: ringDist(after, from, i) * RIPPLE_MS };
        seen[i] = at + cells[i].delay;
      }
    });
    animate(cells);
    if (mods.fog) setSeenAt((cur) => ({ ...cur, ...seen }));
  };

  /** Fog: an opened number nobody has looked at for a while. */
  const fogged = (i: number) => {
    const c = board.cells[i]!;
    const seen = seenAt[i];
    return mods.fog && c.open && !c.mine && c.n > 0 && !over && seen !== undefined && now - seen > FOG_MS;
  };

  /** Someone made a move: the itchy-finger countdown starts again. */
  const moved = () => {
    moveAt.current = ctx.timer.now();
    setMoves((n) => n + 1);
  };

  /** Lucky clover: now and then a move turns up a mine and flags it. */
  const maybeLucky = () => {
    if (!mods.lucky || !ctx.rng.chance(LUCKY_CHANCE)) return;
    const b = boardRef.current;
    const m = hiddenMine(ctx.rng, b);
    if (m === null) return;
    commit(toggleFlag(b, m));
    animate({ [m]: { name: 'lucky', delay: 0 } });
    const { x, y } = spot(m);
    burst({ kind: 'float', x, y, text: t.lucky, color: '#4ade80' }, 1200);
    burst({ kind: 'flash', color: '#4ade80' }, 400);
    ctx.audio.play('score');
    ctx.haptics.vibrate('success');
  };

  const explode = (at: number) => {
    const { x, y } = spot(at);
    burst({ kind: 'boom', x, y }, 1100);
    burst({ kind: 'flash', color: '#ff4d6d' }, 500);
    shakeBoard();
  };

  const celebrate = (b: Board) => {
    const cells: Record<number, Fx> = {};
    b.cells.forEach((_, i) => {
      cells[i] = { name: 'shine', delay: (Math.floor(i / b.cols) + (i % b.cols)) * 35 };
    });
    animate(cells);
    burst({ kind: 'confetti' }, BIG_END_MS);
    burst({ kind: 'flash', color: '#ffd23f' }, 600);
  };

  const commit = (b: Board) => {
    boardRef.current = b;
    setBoard(b);
  };

  const addPoints = (id: string, pts: number) => {
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + pts };
    totalsRef.current = next;
    setTotals(next);
    if (pts) ctx.reportScore(id, pts);
  };

  const finish = (stats: Record<string, number>, delay = END_DELAY_MS) => {
    if (ended.current) return;
    ended.current = true;
    setOver(true);
    ctx.timer.after(delay, () => ctx.finish(buildResult(totalsRef.current, stats)));
  };

  const elapsed = () => (startedAt.current === null ? 0 : (ctx.timer.now() - startedAt.current) / 1000);

  /** Move the turn on to the next player who is still in. */
  const passTurn = () => {
    let id = ctx.turns.next();
    for (let i = 0; i < ctx.players.length && !aliveRef.current.includes(id); i++) id = ctx.turns.next();
    setCurrent(id);
    ctx.haptics.vibrate('light');
  };

  const afterMove = (r: RevealResult, from: number) => {
    const b = r.board;
    const before = boardRef.current;
    rippleOpen(before, b, from);
    const safeTotal = b.rows * b.cols - b.mines;
    if (solo) {
      if (r.boom !== null) {
        const shown = showMines(b);
        commit(shown);
        setBoom(r.boom);
        const chain: Record<number, Fx> = {};
        let last = 0;
        shown.cells.forEach((c, i) => {
          if (!c.mine || i === r.boom || before.cells[i]!.open) return;
          const delay = 250 + ringDist(shown, r.boom!, i) * CHAIN_MS;
          last = Math.max(last, delay);
          chain[i] = { name: 'mine', delay };
        });
        chain[r.boom] = { name: 'mine', delay: 0 };
        animate(chain);
        explode(r.boom);
        // Little pops as the rest go off.
        for (const [i, f] of Object.entries(chain))
          if (Number(i) !== r.boom)
            ctx.timer.after(f.delay, () => {
              const { x, y } = spot(Number(i));
              burst({ kind: 'boom', x, y }, 700);
            });
        ctx.timer.after(Math.min(last, 1200), () => shakeBoard());
        ctx.audio.play('bang');
        ctx.haptics.vibrate('heavy');
        say(t.boom, BIG_END_MS);
        totalsRef.current = { [player.id]: soloPoints(safeTotal - safeLeft(b), false, elapsed()) };
        setTotals(totalsRef.current);
        finish({ cleared: 0, seconds: Math.round(elapsed()) }, Math.max(BIG_END_MS, last + 1400));
        return;
      }
      commit(b);
      if (r.opened) ctx.audio.play('tap');
      if (r.opened && safeLeft(b) > 0) maybeLucky();
      if (safeLeft(b) === 0) {
        ctx.audio.play('win');
        ctx.haptics.vibrate('success');
        say(t.cleared, BIG_END_MS);
        celebrate(b);
        totalsRef.current = { [player.id]: soloPoints(safeTotal, true, elapsed()) };
        setTotals(totalsRef.current);
        finish({ cleared: 1, seconds: Math.round(elapsed()) }, BIG_END_MS);
      }
      return;
    }

    // Pass & play.
    commit(b);
    if (r.boom !== null) {
      setBoom(r.boom);
      animate({ [r.boom]: { name: 'mine', delay: 0 } });
      explode(r.boom);
      {
        const { x, y } = spot(r.boom);
        burst({ kind: 'float', x, y, text: t.knockedOut, color: '#ff4d6d' }, 1400);
      }
      ctx.audio.play('bang');
      ctx.haptics.vibrate('heavy');
      const half = Math.floor((totalsRef.current[player.id] ?? 0) / 2);
      addPoints(player.id, -half);
      const left = aliveRef.current.filter((id) => id !== player.id);
      aliveRef.current = left;
      setAlive(left);
      if (left.length <= 1) {
        const last = ctx.players.find((p) => p.id === left[0]);
        if (last) {
          addPoints(last.id, SURVIVOR_BONUS);
          say(t.lastStanding(last.name), END_DELAY_MS);
        }
        finish({ cleared: 0 });
        return;
      }
      say(t.out(player.name));
      passTurn();
      return;
    }
    if (r.opened) {
      ctx.audio.play('score');
      addPoints(player.id, r.opened * POINTS_PER_CELL);
      const { x, y } = spot(from);
      burst(
        { kind: 'float', x, y, text: t.gained(r.opened * POINTS_PER_CELL), color: player.color.hex },
        1200,
      );
    }
    if (safeLeft(b) === 0) {
      ctx.audio.play('win');
      say(t.cleared, BIG_END_MS);
      celebrate(b);
      finish({ cleared: 1 }, BIG_END_MS);
      return;
    }
    if (r.opened) {
      maybeLucky();
      passTurn();
    }
  };

  const act = (i: number, flag: boolean) => {
    if (!running || ended.current) return;
    const b = boardRef.current;
    const cell = b.cells[i]!;
    if (flag) {
      if (cell.open) return;
      // Thinking out loud with flags counts as a move alone, not when it is someone's turn.
      if (solo && startedAt.current !== null) moved();
      const flagged = toggleFlag(b, i);
      commit(flagged);
      if (flagged.cells[i]!.flag) animate({ [i]: { name: 'flag', delay: 0 } });
      ctx.audio.play('click');
      ctx.haptics.vibrate('light');
      return;
    }
    if (cell.flag) return;
    if (cell.open) {
      // Fog: a tap blows it off and shows the number again.
      if (fogged(i)) {
        setSeenAt((cur) => ({ ...cur, [i]: ctx.timer.now() }));
        animate({ [i]: { name: 'unfog', delay: 0 } });
        ctx.audio.play('tap');
        ctx.haptics.vibrate('light');
        return;
      }
      // Solo only: open the rest around a fully flagged number.
      if (solo) {
        const r = chord(b, i);
        if (r.opened || r.boom !== null) moved();
        afterMove(r, i);
      }
      return;
    }
    if (startedAt.current === null) startedAt.current = ctx.timer.now();
    moved();
    afterMove(reveal(ctx.rng, b, i), i);
  };

  /** Itchy finger: too long without a move, and a random cell opens itself. */
  const itchyMove = () => {
    if (!running || ended.current || startedAt.current === null) return;
    const i = randomClosed(ctx.rng, boardRef.current);
    if (i === null) return;
    moved();
    const { x, y } = spot(i);
    burst({ kind: 'float', x, y, text: t.itchy, color: '#ff4d6d' }, 1200);
    animate({ [i]: { name: 'unfog', delay: 0 } });
    ctx.audio.play('miss');
    ctx.haptics.vibrate('medium');
    afterMove(reveal(ctx.rng, boardRef.current, i), i);
  };
  useEffect(() => {
    itchyRef.current = itchyMove;
  });

  const down = (i: number) => {
    press.current?.cancel();
    const p = { cell: i, fired: false, cancel: () => {} };
    p.cancel = ctx.timer.after(LONG_PRESS_MS, () => {
      p.fired = true;
      act(i, true);
    });
    press.current = p;
  };
  const up = (i: number) => {
    const p = press.current;
    press.current = null;
    if (!p || p.cell !== i) return;
    p.cancel();
    if (!p.fired) act(i, flagMode);
  };
  const cancelPress = () => {
    press.current?.cancel();
    press.current = null;
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>💣</div>
        <Title size={22}>{solo ? t.soloHowTo : t.howTo}</Title>
        <div style={{ color: SOFT, fontSize: 14 }}>{t.firstSafe}</div>
      </div>
    );
  }

  const cell = Math.max(
    14,
    Math.floor(
      Math.min(
        (fit.w - PAD * 2 - GAP * (board.cols - 1)) / board.cols,
        (fit.h - PAD * 2 - GAP * (board.rows - 1)) / board.rows,
      ),
    ),
  );

  return (
    <div style={{ ...shell, gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36 }}>
        {solo ? (
          <span style={{ fontFamily: DISPLAY, fontSize: 18, color: INK }}>
            {t.mines(minesLeft)} · ⏱️ {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </span>
        ) : (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '2px 12px 2px 2px',
              borderRadius: 999,
              background: player.color.hex,
              color: player.color.onHex,
              fontFamily: DISPLAY,
              transition: 'background 200ms',
            }}
          >
            <Avatar id={player.avatarId} color={player.color.hex} size={30} />
            {t.turnOf(player.name)}
          </span>
        )}
        <span style={{ flex: 1 }} />
        {!solo && <span style={{ fontFamily: DISPLAY, color: SOFT }}>{t.mines(minesLeft)}</span>}
        <button
          type="button"
          onClick={() => {
            setFlagMode((f) => !f);
            ctx.audio.play('click');
          }}
          style={{
            ...btn(flagMode ? '#ffe1e1' : '#fff'),
            padding: '6px 12px',
            fontSize: 15,
            border: `2.5px solid ${flagMode ? PINK : INK}`,
          }}
        >
          {flagMode ? t.flagMode : t.digMode}
        </button>
      </div>
      {mods.itchy && (
        <div
          style={{
            height: 6,
            marginTop: -4,
            borderRadius: 999,
            background: 'rgba(35,25,66,0.12)',
            overflow: 'hidden',
            visibility: moves > 0 && !over ? 'visible' : 'hidden',
          }}
        >
          <div
            key={moves}
            // A clock, not decoration: it keeps running under reduced motion too.
            data-full-motion
            style={{
              height: '100%',
              transformOrigin: 'left',
              animation: `ms-itchy ${ITCHY_MS}ms linear both, ms-itchy-warn .5s linear ${ITCHY_MS - 2500}ms infinite`,
              animationPlayState: running ? 'running' : 'paused',
              background: '#ffd23f',
            }}
          />
        </div>
      )}

      <div
        ref={area}
        style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', position: 'relative' }}
      >
        <style>{CSS}</style>
        <div
          onContextMenu={(e) => e.preventDefault()}
          style={{
            position: 'relative',
            animation: shake
              ? `${shake % 2 ? 'ms-shake' : 'ms-shake2'} .45s ease-out`
              : over && safeLeft(board) === 0
                ? 'ms-glow 1s ease-in-out infinite'
                : undefined,
            display: 'grid',
            gridTemplateColumns: `repeat(${board.cols}, ${cell}px)`,
            gridTemplateRows: `repeat(${board.rows}, ${cell}px)`,
            gap: GAP,
            padding: PAD,
            borderRadius: 14,
            background: INK,
            boxShadow: `0 4px 0 ${INK}`,
            touchAction: 'manipulation',
            userSelect: 'none',
          }}
        >
          {board.cells.map((c, i) => (
            <button
              key={i}
              type="button"
              aria-label={
                fogged(i) ? 'fog' : c.open ? (c.mine ? 'mine' : String(c.n)) : c.flag ? 'flag' : 'closed'
              }
              onPointerDown={(e) => {
                e.preventDefault();
                down(i);
              }}
              onPointerUp={() => up(i)}
              onPointerLeave={cancelPress}
              onPointerCancel={cancelPress}
              onContextMenu={(e) => {
                e.preventDefault();
                cancelPress();
                act(i, true);
              }}
              style={{
                ...cellStyle(c, i === boom, cell),
                ...(fogged(i) ? FOG_STYLE : {}),
                ...fxStyle(fx[i]),
              }}
            >
              {fogged(i)
                ? ''
                : c.open
                  ? c.mine
                    ? '💣'
                    : c.n || ''
                  : c.flag
                    ? over && solo && !c.mine
                      ? '❌'
                      : '🚩'
                    : ''}
            </button>
          ))}
          {bursts.map((b) => (
            <BurstView key={b.id} burst={b} cell={cell} />
          ))}
        </div>
        {banner && (
          <div
            className="animate-pop-in"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'rgba(35,25,66,0.88)',
              color: '#fff',
              padding: '10px 18px',
              borderRadius: 18,
              fontFamily: DISPLAY,
              fontSize: 22,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {banner}
          </div>
        )}
      </div>

      {!solo && (
        <ScoreStrip
          players={ctx.players.filter((p) => alive.includes(p.id))}
          totals={totals}
          highlight={player.id}
        />
      )}
      {solo && (
        <div style={{ textAlign: 'center', fontFamily: DISPLAY, fontSize: 20, color: PINK }}>
          {over
            ? (totals[player.id] ?? 0)
            : board.cells.filter((c) => c.open && !c.mine).length * POINTS_PER_CELL}
        </div>
      )}
    </div>
  );
}

function cellStyle(cell: Board['cells'][number], exploded: boolean, size: number): CSSProperties {
  const base: CSSProperties = {
    border: 'none',
    padding: 0,
    margin: 0,
    borderRadius: 5,
    fontFamily: DISPLAY,
    fontWeight: 700,
    fontSize: Math.round(size * 0.58),
    lineHeight: 1,
    display: 'grid',
    placeItems: 'center',
    touchAction: 'manipulation',
    cursor: 'pointer',
  };
  if (!cell.open)
    return {
      ...base,
      background: 'linear-gradient(160deg, #c4b5fd 0%, #a78bfa 100%)',
      boxShadow: 'inset 0 -3px 0 rgba(35,25,66,0.35), inset 0 2px 0 rgba(255,255,255,0.5)',
    };
  return {
    ...base,
    background: exploded ? '#ff4d6d' : cell.mine ? '#ffd6dc' : '#fff6e9',
    color: NUM[cell.n] ?? INK,
    cursor: 'default',
  };
}

/** Board cell size in pixels that fits the available space. */
function cellSizeFor(fit: { w: number; h: number }, rows: number, cols: number): number {
  return Math.max(
    14,
    Math.floor(
      Math.min((fit.w - PAD * 2 - GAP * (cols - 1)) / cols, (fit.h - PAD * 2 - GAP * (rows - 1)) / rows),
    ),
  );
}

/** A fogged-over number: misty and blank until someone taps it. */
const FOG_STYLE: CSSProperties = {
  background: 'radial-gradient(circle at 35% 35%, #ffffff 0%, #e5e7eb 55%, #cbd5e1 100%)',
  boxShadow: 'inset 0 0 6px rgba(100,116,139,0.45)',
  cursor: 'pointer',
  transition: 'background 600ms',
};

function fxStyle(f: Fx | undefined): CSSProperties {
  if (!f) return {};
  const ms = { open: 300, flag: 520, mine: 520, shine: 700, unfog: 420, lucky: 700 }[f.name];
  return { animation: `ms-${f.name} ${ms}ms ease-out ${f.delay}ms both` };
}

/** Effects drawn over the board: explosions, floating points, confetti, flashes. */
function BurstView({ burst, cell }: { burst: Burst; cell: number }) {
  const abs: CSSProperties = { position: 'absolute', pointerEvents: 'none' };
  if (burst.kind === 'flash')
    return (
      <div
        style={{
          ...abs,
          inset: 0,
          borderRadius: 14,
          background: burst.color,
          animation: 'ms-flash .5s ease-out both',
        }}
      />
    );
  if (burst.kind === 'float')
    return (
      <div
        style={{
          ...abs,
          left: burst.x,
          top: burst.y,
          fontFamily: DISPLAY,
          fontSize: Math.max(18, cell * 0.8),
          fontWeight: 700,
          color: '#fff',
          WebkitTextStroke: `1.5px ${INK}`,
          textShadow: `0 0 10px ${burst.color}, 0 2px 0 ${INK}`,
          whiteSpace: 'nowrap',
          animation: 'ms-float 1.2s ease-out both',
          zIndex: 3,
        }}
      >
        {burst.text}
      </div>
    );
  if (burst.kind === 'confetti')
    return (
      <div style={{ ...abs, inset: 0, overflow: 'hidden', borderRadius: 14, zIndex: 2 }}>
        {Array.from({ length: 46 }, (_, i) => {
          const left = (i * 37) % 100;
          return (
            <span
              key={i}
              style={
                {
                  position: 'absolute',
                  left: `${left}%`,
                  top: 0,
                  width: 7,
                  height: i % 3 ? 11 : 7,
                  borderRadius: i % 3 ? 2 : '50%',
                  background: CONFETTI[i % CONFETTI.length],
                  '--dx': `${((i * 53) % 60) - 30}px`,
                  '--fall': `${cell * 22}px`,
                  '--r': `${(i % 2 ? 1 : -1) * (360 + ((i * 97) % 360))}deg`,
                  animation: `ms-confetti ${1.6 + (i % 5) * 0.25}s ease-in ${(i % 9) * 0.08}s both`,
                } as CSSProperties
              }
            />
          );
        })}
      </div>
    );
  // An explosion: a flash, a shockwave ring and sparks flying out.
  return (
    <div style={{ ...abs, left: burst.x, top: burst.y, zIndex: 2 }}>
      <span
        style={{
          position: 'absolute',
          width: cell * 1.6,
          height: cell * 1.6,
          borderRadius: '50%',
          background: 'radial-gradient(circle, #fff 0%, #ffd23f 35%, #ff6b3d 60%, transparent 72%)',
          animation: 'ms-ring .5s ease-out both',
        }}
      />
      <span
        style={{
          position: 'absolute',
          width: cell * 1.3,
          height: cell * 1.3,
          borderRadius: '50%',
          border: '3px solid #ffd23f',
          animation: 'ms-ring .75s ease-out .05s both',
        }}
      />
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          style={
            {
              position: 'absolute',
              width: i % 2 ? 7 : 5,
              height: i % 2 ? 3 : 5,
              borderRadius: 3,
              background: i % 3 ? '#ffd23f' : '#ff6b3d',
              '--a': `${i * 30 + 8}deg`,
              '--d': `${cell * (1.4 + (i % 4) * 0.35)}px`,
              animation: `ms-spark ${0.45 + (i % 3) * 0.12}s ease-out both`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
