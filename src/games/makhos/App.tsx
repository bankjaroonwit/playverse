import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK } from '../_shared/ui';
import {
  N,
  applyMove,
  botMove,
  buildResult,
  count,
  dark,
  legalMoves,
  newGame,
  outcome,
  rc,
  type Level,
  type Move,
  type Outcome,
  type Piece,
  type Rules,
  type Side,
  type State,
} from './logic';

const TEXT = {
  th: {
    bot: 'บอท',
    round: (i: number, n: number) => `เกม ${i}/${n}`,
    turn: (name: string) => `ตาของ ${name}`,
    yourTurn: 'ตาของคุณ · แตะหมากที่จะเดิน',
    mustCapture: 'ต้องกิน! แตะหมากที่เรืองแดง',
    keepGoing: 'กินต่อได้อีก! ต้องกินต่อ',
    thinking: 'บอทกำลังคิด…',
    wins: (name: string) => `${name} ชนะ!`,
    draw: 'เสมอ! (เดินฮอสวนไปมานานเกินไป)',
    king: 'ได้ฮอส!',
    men: (m: number, k: number) => `เบี้ย ${m} · ฮอส ${k}`,
    next: 'เกมต่อไป',
    results: 'ดูผล',
    score: (n: number) => `${n} แต้ม`,
  },
  en: {
    bot: 'Bot',
    round: (i: number, n: number) => `Game ${i}/${n}`,
    turn: (name: string) => `${name}'s turn`,
    yourTurn: 'Your turn · tap a piece to move',
    mustCapture: 'You must capture! Tap a glowing piece',
    keepGoing: 'Another capture! Keep going',
    thinking: 'Bot is thinking…',
    wins: (name: string) => `${name} wins!`,
    draw: 'Draw! (kings shuffled too long)',
    king: 'Crowned!',
    men: (m: number, k: number) => `men ${m} · kings ${k}`,
    next: 'Next game',
    results: 'See results',
    score: (n: number) => `${n} pts`,
  },
};

/** Piece looks: side 0 (bottom) light, side 1 (top) dark, like a wooden set. */
const LOOK: Record<Side, { fill: string; ring: string; crown: string }> = {
  0: { fill: '#fff4dc', ring: '#e9c98f', crown: '#e0a100' },
  1: { fill: '#e5383b', ring: '#b4161b', crown: '#ffd23f' },
};
const BOT_MS = 650;
const CHAIN_MS = 420;

interface Seat {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  bot: boolean;
}

interface Ghost {
  key: number;
  piece: Piece;
  at: number;
}

function Crown({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 30" style={{ width: '58%' }} aria-hidden>
      <path
        d="M4 24 L7 8 L15 16 L20 4 L25 16 L33 8 L36 24 Z"
        fill={color}
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="5" y="22" width="30" height="5" rx="2" fill={color} stroke={INK} strokeWidth="3" />
    </svg>
  );
}

function Disc({ piece, glow, lifted }: { piece: Piece; glow: string | null; lifted: boolean }) {
  const look = LOOK[piece.side];
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: '50%',
        background: look.fill,
        border: `calc(var(--sq) * 0.05) solid ${INK}`,
        boxShadow: `0 calc(var(--sq) * ${lifted ? 0.12 : 0.06}) 0 ${INK}${glow ? `, 0 0 0 calc(var(--sq) * 0.07) ${glow}` : ''}`,
        transform: lifted ? 'translateY(calc(var(--sq) * -0.08)) scale(1.06)' : undefined,
        transition: 'transform 140ms, box-shadow 140ms',
        boxSizing: 'border-box',
        display: 'grid',
        placeItems: 'center',
        position: 'relative',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: '16%',
          borderRadius: '50%',
          border: `calc(var(--sq) * 0.035) solid ${look.ring}`,
        }}
      />
      {piece.king && <Crown color={look.crown} />}
    </div>
  );
}

export function Makhos({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rules: Rules = { backCapture: ctx.modifiers.includes('backCapture') };
  const rounds = Number(ctx.settings.rounds ?? '1');
  const level = (ctx.settings.level ?? 'normal') as Level;
  const hints = !ctx.modifiers.includes('noHints');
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
  /** Seat playing the bottom (light, moves first) side this game; swaps every game. */
  const bottomSeat = round % 2;
  const seatOf = (side: Side) => (side === 0 ? bottomSeat : 1 - bottomSeat);

  const [state, setStateRaw] = useState<State>(() => newGame(0));
  const stateRef = useRef(state);
  const setState = (s: State) => {
    stateRef.current = s;
    setStateRaw(s);
  };
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<Outcome>(null);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [flash, setFlash] = useState<{ id: number; text: string } | null>(null);
  const [wins, setWins] = useState<number[]>([0, 0]);
  const winsRef = useRef([0, 0]);
  const draws = useRef(0);
  const nextKey = useRef(1);
  const epoch = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const moves = result ? [] : legalMoves(state, rules);
  const current = seats[seatOf(state.turn)]!;
  const humanTurn = started && running && !result && !current.bot;
  const botTurn = started && !result && current.bot;
  const capturing = moves.some((m) => m.captured !== undefined);
  const movable = new Set(moves.map((m) => m.from));
  const targets = selected === null ? [] : moves.filter((m) => m.from === selected);

  const hudTurn = (seat: number) => {
    if (seats[seat]!.bot) return;
    ctx.turns.reset();
    for (let k = 0; k < seat; k++) ctx.turns.next();
  };

  const play = (m: Move) => {
    const s = stateRef.current;
    const a = applyMove(s, m, rules);
    if (m.captured !== undefined) {
      const piece = s.board[m.captured]!;
      const key = nextKey.current++;
      setGhosts((g) => [...g, { key, piece, at: m.captured! }]);
      ctx.timer.after(450, () => alive.current && setGhosts((g) => g.filter((x) => x.key !== key)));
      ctx.audio.play('score');
      ctx.haptics.vibrate('medium');
    } else ctx.audio.play('tap');
    if (a.promoted) {
      const id = nextKey.current++;
      setFlash({ id, text: t.king });
      ctx.timer.after(1300, () => alive.current && setFlash((f) => (f?.id === id ? null : f)));
      ctx.audio.play('win');
    }
    setState(a.state);
    setLastMove(m);
    setSelected(a.continues ? m.to : null);
    const o = outcome(a.state, rules);
    if (o) {
      setResult(o);
      setSelected(null);
      if (o.kind === 'win') {
        const w = seatOf(o.side);
        winsRef.current = winsRef.current.map((v, k) => (k === w ? v + 1 : v));
        setWins(winsRef.current);
        if (!seats[w]!.bot) ctx.reportScore(seats[w]!.id, 1);
        ctx.audio.play(seats[w]!.bot ? 'miss' : 'win');
        ctx.haptics.vibrate('success');
      } else draws.current += 1;
      return;
    }
    if (!a.continues) hudTurn(seatOf(a.state.turn));
  };

  const tapSquare = (i: number) => {
    if (!humanTurn) return;
    const s = stateRef.current;
    const target = targets.find((m) => m.to === i);
    if (target) return play(target);
    if (s.chain !== null) return; // must finish the capture with the same piece
    if (movable.has(i)) {
      setSelected(i === selected ? null : i);
      ctx.audio.play('click');
    } else setSelected(null);
  };

  // Bot turns (each step of a capture sequence is shown separately).
  useEffect(() => {
    if (!botTurn || !running) return;
    const e = epoch.current;
    return ctx.timer.after(stateRef.current.chain !== null ? CHAIN_MS : BOT_MS, () => {
      if (!alive.current || e !== epoch.current) return;
      play(botMove(stateRef.current, rules, level, ctx.rng));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one think per bot step
  }, [botTurn, running, state]);

  useEffect(() => {
    if (!started) return;
    queueMicrotask(() => hudTurn(bottomSeat));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per game
  }, [started, round]);

  const nextGame = () => {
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
    setSelected(null);
    setLastMove(null);
    setState(newGame(0));
  };

  const pos = (i: number): CSSProperties => {
    const [r, c] = rc(i);
    return {
      position: 'absolute',
      left: `calc(${c} * var(--sq))`,
      top: `calc(${r} * var(--sq))`,
      width: 'var(--sq)',
      height: 'var(--sq)',
      padding: 'calc(var(--sq) * 0.1)',
      boxSizing: 'border-box',
      transition: 'left 260ms cubic-bezier(0.3, 0.7, 0.4, 1), top 260ms cubic-bezier(0.3, 0.7, 0.4, 1)',
    };
  };

  const chip = (seatIdx: number) => {
    const seat = seats[seatIdx]!;
    const side = (seatIdx === bottomSeat ? 0 : 1) as Side;
    const active = !result && seatOf(state.turn) === seatIdx;
    const c = count(state, side);
    return (
      <div
        className={active ? 'mk-active' : undefined}
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '5px 10px',
          borderRadius: 16,
          border: `3px solid ${active ? INK : '#d9c9a8'}`,
          background: active ? '#fff' : 'rgba(255,255,255,0.55)',
          transform: active ? 'scale(1.03)' : 'scale(0.97)',
          transition: 'transform 200ms',
        }}
      >
        <Avatar id={seat.avatarId} color={seat.color} size={30} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {seat.name}
          </div>
          <div style={{ fontSize: 11, color: '#6b5a3c' }}>
            {t.men(c.men, c.kings)}
            {rounds > 1 && ` · ${t.score(wins[seatIdx] ?? 0)}`}
          </div>
        </div>
        <div
          style={{
            width: 24,
            height: 24,
            flex: 'none',
            borderRadius: '50%',
            background: LOOK[side].fill,
            border: `3px solid ${INK}`,
            boxSizing: 'border-box',
          }}
        />
      </div>
    );
  };

  let status: string;
  if (result?.kind === 'win') status = t.wins(seats[seatOf(result.side)]!.name);
  else if (result) status = t.draw;
  else if (current.bot) status = t.thinking;
  else if (state.chain !== null) status = t.keepGoing;
  else if (capturing) status = t.mustCapture;
  else status = seats.some((s) => s.bot) ? t.yourTurn : t.turn(current.name);

  const topSeat = 1 - bottomSeat;

  return (
    <div
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        containerType: 'size',
        background: 'radial-gradient(ellipse at 50% 30%, #fbf1dc 0%, #f1dfba 100%)',
        color: INK,
        fontFamily: 'Kanit, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 10,
        boxSizing: 'border-box',
        userSelect: 'none',
      }}
    >
      <style>{CSS}</style>
      <div style={{ display: 'flex', width: 'min(100%, 520px)' }}>{chip(topSeat)}</div>

      <div
        style={
          {
            '--sq': 'calc(min(100cqw - 32px, 100cqh - 170px, 560px) / 8)',
            position: 'relative',
            width: 'calc(var(--sq) * 8 + 8px)',
            height: 'calc(var(--sq) * 8 + 8px)',
            border: `4px solid ${INK}`,
            borderRadius: 12,
            boxShadow: `0 6px 0 ${INK}`,
            overflow: 'hidden',
            background: '#f6e3b4',
            flex: 'none',
          } as CSSProperties
        }
      >
        {/* Squares */}
        {Array.from({ length: N * N }, (_, i) => {
          const isDark = dark(i);
          const isTarget = targets.some((m) => m.to === i);
          const recent = lastMove && (lastMove.from === i || lastMove.to === i);
          return (
            <button
              key={i}
              type="button"
              disabled={!humanTurn || !(isTarget || movable.has(i))}
              onClick={() => tapSquare(i)}
              aria-label={`square ${i}`}
              style={{
                ...pos(i),
                transition: undefined,
                padding: 0,
                border: 'none',
                background: isDark ? (recent ? '#a8754a' : '#8b5a3c') : '#f6e3b4',
                cursor: humanTurn && (isTarget || movable.has(i)) ? 'pointer' : 'default',
              }}
            >
              {isTarget && (
                <span
                  className="mk-dot"
                  style={{
                    position: 'absolute',
                    inset: '32%',
                    borderRadius: '50%',
                    background: capturing ? '#ff4d6d' : '#ffd23f',
                    border: `calc(var(--sq) * 0.04) solid ${INK}`,
                  }}
                />
              )}
            </button>
          );
        })}

        {/* Pieces, keyed by id so moves slide */}
        {state.board.map((p, i) =>
          p ? (
            <div key={p.id} style={{ ...pos(i), pointerEvents: 'none' }}>
              <Disc
                piece={p}
                lifted={selected === i}
                glow={
                  humanTurn && hints && movable.has(i) && selected !== i
                    ? capturing
                      ? '#ff4d6d'
                      : 'rgba(255, 210, 63, 0.75)'
                    : selected === i
                      ? '#ffd23f'
                      : null
                }
              />
            </div>
          ) : null,
        )}
        {ghosts.map((g) => (
          <div key={`g${g.key}`} className="mk-gone" style={{ ...pos(g.at), pointerEvents: 'none' }}>
            <Disc piece={g.piece} glow={null} lifted={false} />
          </div>
        ))}
        {flash && (
          <div key={flash.id} className="mk-flash">
            👑 {flash.text}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', width: 'min(100%, 520px)' }}>{chip(bottomSeat)}</div>

      <div style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span
          style={{
            fontFamily: DISPLAY,
            fontSize: result ? 20 : 15,
            color: !result && (capturing || state.chain !== null) && !current.bot ? '#c9184a' : INK,
          }}
        >
          {rounds > 1 && !result && (
            <span style={{ color: '#6b5a3c', marginRight: 8 }}>{t.round(round + 1, rounds)}</span>
          )}
          {status}
        </span>
        {result && (
          <button type="button" onClick={nextGame} className="mk-pop" style={pill}>
            {round + 1 >= rounds ? t.results : t.next}
          </button>
        )}
      </div>
    </div>
  );
}

const pill: CSSProperties = {
  padding: '9px 20px',
  borderRadius: 999,
  border: `3px solid ${INK}`,
  background: '#ff4d8d',
  color: '#fff',
  fontFamily: DISPLAY,
  fontSize: 16,
  boxShadow: `0 4px 0 ${INK}`,
};

const CSS = `
@keyframes mk-gone { from { transform: scale(1); opacity: 1 } to { transform: scale(0.2) rotate(40deg); opacity: 0 } }
.mk-gone { animation: mk-gone 420ms ease-in both }
@keyframes mk-dot { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.18) } }
.mk-dot { animation: mk-dot 1s ease-in-out infinite }
@keyframes mk-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, 0.8) } 50% { box-shadow: 0 0 0 6px rgba(255, 201, 60, 0) } }
.mk-active { animation: mk-pulse 1.3s ease-in-out infinite }
@keyframes mk-flash { 0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.1); opacity: 1 } 30% { transform: translate(-50%, -50%) scale(1) } 80% { opacity: 1 } 100% { opacity: 0; transform: translate(-50%, -50%) } }
.mk-flash { position: absolute; left: 50%; top: 50%; background: #ffd23f; border: 3px solid ${INK}; border-radius: 16px; padding: 6px 18px; font-family: Mitr, Kanit, sans-serif; font-size: 22px; box-shadow: 0 4px 0 ${INK}; pointer-events: none; animation: mk-flash 1.3s ease-out both; white-space: nowrap }
@keyframes mk-pop { from { transform: scale(0.8); opacity: 0 } to { transform: none; opacity: 1 } }
.mk-pop { animation: mk-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) both }
`;
