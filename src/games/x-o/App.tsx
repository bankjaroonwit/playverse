import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PAPER } from '../_shared/ui';
import {
  botMove,
  buildResult,
  legalMoves,
  makeSpec,
  newState,
  outcome,
  place,
  targetFor,
  type Level,
  type Mark,
  type Outcome,
  type State,
} from './logic';

const TEXT = {
  th: {
    bot: 'บอท',
    round: (i: number, n: number) => `รอบ ${i}/${n}`,
    yourTurn: (name: string) => `ตาของ ${name}`,
    thinking: 'บอทกำลังคิด…',
    wins: (name: string) => `${name} ชนะ!`,
    draw: 'เสมอ!',
    next: 'รอบต่อไป',
    results: 'ดูผล',
    score: (n: number) => `${n} แต้ม`,
    vanishHint: 'ตัวจาง ๆ จะหายไปเมื่อลงตัวต่อไป',
    gravityHint: 'แตะคอลัมน์ไหน ตัวจะตกลงไปล่างสุด',
  },
  en: {
    bot: 'Bot',
    round: (i: number, n: number) => `Round ${i}/${n}`,
    yourTurn: (name: string) => `${name}'s turn`,
    thinking: 'Bot is thinking…',
    wins: (name: string) => `${name} wins!`,
    draw: "It's a draw!",
    next: 'Next round',
    results: 'See results',
    score: (n: number) => `${n} pts`,
    vanishHint: 'The faded mark goes when you place the next one',
    gravityHint: 'Tap a column: your mark drops to the bottom',
  },
};

const MARK_COLOR: Record<Mark, string> = { 0: '#ff4d8d', 1: '#3a86ff' };
const BOT_MS = 650;
const TURN_MS = 6000;

interface Seat {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  bot: boolean;
}

/** An X or an O, drawn with an ink outline; `fresh` animates the stroke in. */
function MarkIcon({ mark, fresh, faded }: { mark: Mark; fresh: boolean; faded: boolean }) {
  const color = MARK_COLOR[mark];
  const cls = fresh ? 'xo-draw' : undefined;
  return (
    <svg viewBox="0 0 100 100" style={{ width: '78%', height: '78%', opacity: faded ? 0.35 : 1 }} aria-hidden>
      {mark === 0 ? (
        <>
          <path
            d="M24 24 L76 76 M76 24 L24 76"
            stroke={INK}
            strokeWidth="22"
            strokeLinecap="round"
            className={cls}
            pathLength={1}
          />
          <path
            d="M24 24 L76 76 M76 24 L24 76"
            stroke={color}
            strokeWidth="13"
            strokeLinecap="round"
            className={cls}
            pathLength={1}
          />
        </>
      ) : (
        <>
          <circle
            cx="50"
            cy="50"
            r="27"
            fill="none"
            stroke={INK}
            strokeWidth="22"
            className={cls}
            pathLength={1}
          />
          <circle
            cx="50"
            cy="50"
            r="27"
            fill="none"
            stroke={color}
            strokeWidth="13"
            className={cls}
            pathLength={1}
          />
        </>
      )}
    </svg>
  );
}

export function XO({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const size = Number(ctx.settings.board ?? '3');
  const rounds = Number(ctx.settings.rounds ?? '3');
  const level = (ctx.settings.level ?? 'normal') as Level;
  const spec = makeSpec(size, ctx.modifiers.includes('gravity'), ctx.modifiers.includes('vanish'));
  const timed = ctx.modifiers.includes('timer');
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [seats] = useState<Seat[]>(() => {
    const humans = ctx.players.slice(0, 2).map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color.hex,
      bot: false,
    }));
    if (humans.length < 2)
      humans.push({ id: 'bot', name: t.bot, avatarId: 'robot', color: '#9b5de5', bot: true });
    return humans;
  });

  const [round, setRound] = useState(0);
  /** Seat playing X this round (X moves first; it alternates every round). */
  const xSeat = round % 2;
  const seatOf = (m: Mark) => (m === 0 ? xSeat : 1 - xSeat);
  const [state, setStateRaw] = useState<State>(() => newState(spec, 0));
  const stateRef = useRef(state);
  const setState = (s: State) => {
    stateRef.current = s;
    setStateRaw(s);
  };
  const [result, setResult] = useState<Outcome>(null);
  const [last, setLast] = useState<number | null>(null);
  const [wins, setWins] = useState<number[]>([0, 0]);
  const winsRef = useRef([0, 0]);
  const draws = useRef(0);
  const turnStart = useRef(0);
  const epoch = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const current = seats[seatOf(state.turn)]!;
  const botTurn = started && !result && current.bot;
  const humanTurn = started && running && !result && !current.bot;

  const hudTurn = (seat: number) => {
    if (seats[seat]!.bot) return;
    ctx.turns.reset();
    for (let k = 0; k < seat; k++) ctx.turns.next();
  };

  const move = (i: number) => {
    const s = stateRef.current;
    if (outcome(s, spec)) return;
    const r = place(s, spec, i);
    setState(r.state);
    setLast(i);
    ctx.audio.play(r.vanished !== null ? 'click' : 'tap');
    ctx.haptics.vibrate('light');
    const o = outcome(r.state, spec);
    if (o) {
      setResult(o);
      ctx.hud.setTimer(null);
      if (o.kind === 'win') {
        const w = seatOf(o.mark);
        winsRef.current = winsRef.current.map((v, k) => (k === w ? v + 1 : v));
        setWins(winsRef.current);
        if (!seats[w]!.bot) ctx.reportScore(seats[w]!.id, 1);
        ctx.audio.play(seats[w]!.bot ? 'miss' : 'win');
        ctx.haptics.vibrate('success');
      } else {
        draws.current += 1;
        ctx.audio.play('score');
      }
      return;
    }
    turnStart.current = ctx.timer.now();
    hudTurn(seatOf(r.state.turn));
  };

  const tap = (i: number) => {
    if (!humanTurn) return;
    const target = targetFor(stateRef.current, spec, i);
    if (target === null) return;
    move(target);
  };

  // Bot turns.
  useEffect(() => {
    if (!botTurn || !running) return;
    const e = epoch.current;
    return ctx.timer.after(BOT_MS, () => {
      if (!alive.current || e !== epoch.current) return;
      move(botMove(stateRef.current, spec, level, ctx.rng));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one think per bot turn
  }, [botTurn, running, state]);

  // First turn: highlight X in the HUD.
  useEffect(() => {
    if (!started) return;
    queueMicrotask(() => {
      turnStart.current = ctx.timer.now();
      hudTurn(xSeat);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per round
  }, [started, round]);

  // Move timer (twist): a human who runs out of time gets a random move.
  useEffect(() => {
    if (!timed || !humanTurn) return;
    turnStart.current = ctx.timer.now();
    const off = ctx.onFrame((_dt, now) => ctx.hud.setTimer(Math.max(0, TURN_MS - (now - turnStart.current))));
    const cancel = ctx.timer.after(TURN_MS, () => {
      const moves = legalMoves(stateRef.current, spec);
      if (moves.length) move(ctx.rng.pick(moves));
    });
    return () => {
      off();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart per turn
  }, [humanTurn, state]);

  const nextRound = () => {
    if (!result) return;
    if (round + 1 >= rounds) {
      const humans = seats.filter((s) => !s.bot);
      ctx.finish(
        buildResult(
          Object.fromEntries(humans.map((s) => [s.id, winsRef.current[seats.indexOf(s)] ?? 0])),
          draws.current,
        ),
      );
      return;
    }
    epoch.current += 1;
    setRound(round + 1);
    setResult(null);
    setLast(null);
    setState(newState(spec, 0));
  };

  // The mark that will vanish when its owner plays next (vanish twist).
  const doomed =
    spec.keep > 0 && !result && state.history[state.turn].length >= spec.keep
      ? state.history[state.turn][0]
      : undefined;
  const winLine = result?.kind === 'win' ? result.line : [];
  const gap = size === 3 ? 8 : size === 6 ? 5 : 3;

  const chip = (seatIdx: number) => {
    const seat = seats[seatIdx]!;
    const mark = (seatIdx === xSeat ? 0 : 1) as Mark;
    const active = !result && seatOf(state.turn) === seatIdx;
    return (
      <div
        className={active ? 'xo-active' : undefined}
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 10px',
          borderRadius: 18,
          border: `3px solid ${active ? INK : '#d9d3e6'}`,
          background: active ? '#fff' : 'rgba(255,255,255,0.6)',
          transform: active ? 'scale(1.03)' : 'scale(0.97)',
          transition: 'transform 200ms, border-color 200ms',
        }}
      >
        <Avatar id={seat.avatarId} color={seat.color} size={32} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {seat.name}
          </div>
          <div style={{ fontSize: 12, color: '#5b4f7a' }}>{t.score(wins[seatIdx] ?? 0)}</div>
        </div>
        <div style={{ width: 30, height: 30, display: 'grid', placeItems: 'center' }}>
          <MarkIcon mark={mark} fresh={false} faded={false} />
        </div>
      </div>
    );
  };

  let status: string;
  if (result?.kind === 'win') status = t.wins(seats[seatOf(result.mark)]!.name);
  else if (result) status = t.draw;
  else if (current.bot) status = t.thinking;
  else status = t.yourTurn(current.name);

  return (
    <div
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        containerType: 'size',
        background: PAPER,
        color: INK,
        fontFamily: 'Kanit, sans-serif',
        padding: 12,
        boxSizing: 'border-box',
        userSelect: 'none',
      }}
    >
      <style>{CSS}</style>
      <div className="xo-layout">
        <div className="xo-top">
          <div style={{ display: 'flex', gap: 10, width: '100%' }}>
            {chip(0)}
            {chip(1)}
          </div>
          <div style={{ fontSize: 13, color: '#5b4f7a', display: 'flex', gap: 10 }}>
            {rounds > 1 && <span>{t.round(round + 1, rounds)}</span>}
            {!result && <span style={{ fontFamily: DISPLAY, color: INK }}>{status}</span>}
          </div>
        </div>

        <div
          className="xo-board"
          style={{
            position: 'relative',
            width: 'var(--board)',
            aspectRatio: '1',
            display: 'grid',
            gridTemplateColumns: `repeat(${size}, 1fr)`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            gap,
            padding: gap,
            boxSizing: 'border-box',
            background: INK,
            borderRadius: size === 3 ? 24 : 16,
          }}
        >
          {state.cells.map((c, i) => {
            const playable = humanTurn && targetFor(state, spec, i) !== null;
            return (
              <button
                key={i}
                type="button"
                onClick={() => tap(i)}
                disabled={!playable}
                aria-label={`cell ${i + 1}`}
                style={{
                  border: 'none',
                  padding: 0,
                  borderRadius: size === 3 ? 16 : size === 6 ? 9 : 5,
                  background: winLine.includes(i) ? '#ffe08a' : last === i ? '#fff4c2' : '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: playable ? 'pointer' : 'default',
                  transition: 'background 200ms',
                }}
              >
                {c !== null && (
                  <MarkIcon key={`${i}-${c}`} mark={c} fresh={last === i} faded={doomed === i} />
                )}
              </button>
            );
          })}
          {winLine.length > 0 && (
            <svg
              viewBox={`0 0 ${size} ${size}`}
              style={{
                position: 'absolute',
                inset: gap,
                width: `calc(100% - ${gap * 2}px)`,
                height: `calc(100% - ${gap * 2}px)`,
                pointerEvents: 'none',
              }}
              aria-hidden
            >
              {(() => {
                const a = winLine[0]!;
                const b = winLine[winLine.length - 1]!;
                const p = (i: number) => [(i % size) + 0.5, Math.floor(i / size) + 0.5] as const;
                const [x1, y1] = p(a);
                const [x2, y2] = p(b);
                const w = size === 3 ? 0.11 : 0.18;
                return (
                  <>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={INK}
                      strokeWidth={w * 1.7}
                      strokeLinecap="round"
                      className="xo-draw-line"
                      pathLength={1}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#ffc93c"
                      strokeWidth={w}
                      strokeLinecap="round"
                      className="xo-draw-line"
                      pathLength={1}
                    />
                  </>
                );
              })()}
            </svg>
          )}
        </div>

        <div className="xo-bottom">
          {!result && (spec.keep > 0 || spec.gravity) && (
            <div style={{ fontSize: 12, color: '#5b4f7a', textAlign: 'center' }}>
              {spec.gravity ? t.gravityHint : t.vanishHint}
            </div>
          )}

          {result && (
            <div className="xo-pop" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontFamily: DISPLAY, fontSize: 22 }}>{status}</span>
              <button type="button" onClick={nextRound} style={pill}>
                {round + 1 >= rounds ? t.results : t.next}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const pill: CSSProperties = {
  padding: '10px 20px',
  borderRadius: 999,
  border: `3px solid ${INK}`,
  background: '#ff4d8d',
  color: '#fff',
  fontFamily: DISPLAY,
  fontSize: 17,
  boxShadow: `0 4px 0 ${INK}`,
};

const CSS = `
@keyframes xo-draw { from { stroke-dasharray: 1; stroke-dashoffset: 1 } to { stroke-dasharray: 1; stroke-dashoffset: 0 } }
.xo-draw { animation: xo-draw 260ms ease-out both }
.xo-draw-line { animation: xo-draw 420ms 120ms ease-out both }
@keyframes xo-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, 0.8) } 50% { box-shadow: 0 0 0 6px rgba(255, 201, 60, 0) } }
.xo-active { animation: xo-pulse 1.3s ease-in-out infinite }
@keyframes xo-pop { from { transform: scale(0.8); opacity: 0 } to { transform: none; opacity: 1 } }
.xo-pop { animation: xo-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) both }
.xo-layout { width: 100%; height: 100%; display: grid; grid-template-areas: "top" "board" "bottom"; align-content: center; justify-items: center; gap: 10px; --board: min(100cqw - 24px, 100cqh - 200px, 560px) }
.xo-top { grid-area: top; width: min(100%, 520px); display: flex; flex-direction: column; align-items: center; gap: 8px }
.xo-board { grid-area: board }
.xo-bottom { grid-area: bottom; display: flex; flex-direction: column; align-items: center; gap: 8px; min-height: 48px }
@container (min-aspect-ratio: 4/3) {
  .xo-layout { grid-template-areas: "top board" "bottom board"; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: 1fr 1fr; align-items: center; column-gap: 20px; --board: min(100cqh - 24px, 100cqw - 300px, 560px) }
  .xo-top { align-self: end }
  .xo-bottom { align-self: start }
}
`;
