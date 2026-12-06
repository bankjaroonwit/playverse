import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK } from '../_shared/ui';
import {
  applyMove,
  botMove,
  buildResult,
  capturedBy,
  inCheck,
  kingSquare,
  legalMoves,
  newGame,
  outcome,
  rc,
  type Level,
  type Move,
  type Outcome,
  type Piece,
  type PieceType,
  type Rules,
  type Side,
  type State,
} from './logic';
import { PieceArt } from './pieces';

const TEXT = {
  th: {
    bot: 'บอท',
    round: (i: number, n: number) => `เกม ${i}/${n}`,
    turn: (name: string) => `ตาของ ${name}`,
    yourTurn: 'ตาของคุณ · แตะหมากที่จะเดิน',
    check: 'รุก!',
    thinking: 'บอทกำลังคิด…',
    wins: (name: string) => `${name} ชนะ!`,
    reason: {
      mate: 'รุกจน',
      hill: 'ราชาขึ้นยึดกลางกระดาน',
      checks: 'รุกครบ 3 ครั้ง',
      stalemate: 'อับ เดินไม่ได้แต่ไม่โดนรุก',
      fifty: 'เดิน 50 ตาไม่มีใครกินหรือเดินเบี้ย',
      repeat: 'ตำแหน่งซ้ำ 3 ครั้ง',
      material: 'หมากเหลือไม่พอรุกจน',
    },
    draw: 'เสมอ!',
    promote: 'เบี้ยถึงฝั่ง! เลือกหมากที่จะเลื่อนขั้น',
    white: 'ขาว',
    black: 'ดำ',
    checks: (n: number) => `รุก ${n}/3`,
    next: 'เกมต่อไป',
    results: 'ดูผล',
    score: (n: number) => `${n} แต้ม`,
  },
  en: {
    bot: 'Bot',
    round: (i: number, n: number) => `Game ${i}/${n}`,
    turn: (name: string) => `${name}'s turn`,
    yourTurn: 'Your turn · tap a piece to move',
    check: 'Check!',
    thinking: 'Bot is thinking…',
    wins: (name: string) => `${name} wins!`,
    reason: {
      mate: 'checkmate',
      hill: 'king reached the hill',
      checks: 'three checks',
      stalemate: 'stalemate',
      fifty: 'fifty-move rule',
      repeat: 'threefold repetition',
      material: 'not enough material to mate',
    },
    draw: 'Draw!',
    promote: 'Pawn promotes! Pick a piece',
    white: 'White',
    black: 'Black',
    checks: (n: number) => `checks ${n}/3`,
    next: 'Next game',
    results: 'See results',
    score: (n: number) => `${n} pts`,
  },
};

const BOT_MS = 550;
const LIGHT = '#f6e3b4';
const DARK = '#b98a5a';

interface Seat {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  bot: boolean;
}

export function Chess({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rules: Rules = {
    hill: ctx.modifiers.includes('hill'),
    threeCheck: ctx.modifiers.includes('threeCheck'),
  };
  const hints = !ctx.modifiers.includes('noHints');
  const rounds = Number(ctx.settings.rounds ?? '1');
  const level = (ctx.settings.level ?? 'normal') as Level;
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
  const vsBot = seats.some((s) => s.bot);

  const [round, setRound] = useState(0);
  /** Seat playing White this game; swaps every game. */
  const whiteSeat = round % 2;
  const seatOf = (side: Side) => (side === 0 ? whiteSeat : 1 - whiteSeat);
  // Against the bot the human always sits at the bottom, so flip when they play Black.
  const flip = vsBot && seats[whiteSeat]!.bot;

  const [state, setStateRaw] = useState<State>(() => newGame());
  const stateRef = useRef(state);
  const setState = (s: State) => {
    stateRef.current = s;
    setStateRaw(s);
  };
  const [selected, setSelected] = useState<number | null>(null);
  const [promoting, setPromoting] = useState<Move[] | null>(null);
  const [result, setResult] = useState<Outcome>(null);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [wins, setWins] = useState<number[]>([0, 0]);
  const winsRef = useRef([0, 0]);
  const draws = useRef(0);
  const epoch = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const moves = result ? [] : legalMoves(state);
  const current = seats[seatOf(state.turn)]!;
  const humanTurn = started && running && !result && !current.bot && !promoting;
  const botTurn = started && !result && current.bot;
  const movable = new Set(moves.map((m) => m.from));
  const targets = selected === null ? [] : moves.filter((m) => m.from === selected);
  const checked = !result && inCheck(state) ? kingSquare(state.board, state.turn) : -1;

  const hudTurn = (seat: number) => {
    if (seats[seat]!.bot) return;
    ctx.turns.reset();
    for (let k = 0; k < seat; k++) ctx.turns.next();
  };

  const play = (m: Move) => {
    const s = stateRef.current;
    const next = applyMove(s, m);
    if (m.capture) {
      ctx.audio.play('score');
      ctx.haptics.vibrate('medium');
    } else ctx.audio.play('tap');
    setState(next);
    setLastMove(m);
    setSelected(null);
    setPromoting(null);
    const o = outcome(next, rules);
    if (o) {
      setResult(o);
      if (o.kind === 'win') {
        const w = seatOf(o.side);
        winsRef.current = winsRef.current.map((v, k) => (k === w ? v + 1 : v));
        setWins(winsRef.current);
        if (!seats[w]!.bot) ctx.reportScore(seats[w]!.id, 1);
        ctx.audio.play(seats[w]!.bot ? 'miss' : 'win');
        ctx.haptics.vibrate('success');
      } else {
        draws.current += 1;
        ctx.audio.play('countdown');
      }
      return;
    }
    if (inCheck(next)) ctx.audio.play('countdown');
    hudTurn(seatOf(next.turn));
  };

  const tapSquare = (i: number) => {
    if (!humanTurn) return;
    const options = targets.filter((m) => m.to === i);
    if (options.length > 1) {
      setPromoting(options);
      return;
    }
    if (options.length === 1) return play(options[0]!);
    const p = stateRef.current.board[i];
    if (p && p.side === stateRef.current.turn && movable.has(i)) {
      setSelected(i === selected ? null : i);
      ctx.audio.play('click');
    } else setSelected(null);
  };

  useEffect(() => {
    if (!botTurn || !running) return;
    const e = epoch.current;
    return ctx.timer.after(BOT_MS, () => {
      if (!alive.current || e !== epoch.current) return;
      play(botMove(stateRef.current, level, ctx.rng, rules));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one think per bot turn
  }, [botTurn, running, state]);

  useEffect(() => {
    if (!started) return;
    queueMicrotask(() => hudTurn(whiteSeat));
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
    setPromoting(null);
    setLastMove(null);
    setState(newGame());
  };

  const view = (i: number) => (flip ? 63 - i : i);
  const pos = (i: number): CSSProperties => {
    const [r, c] = rc(view(i));
    return {
      position: 'absolute',
      left: `calc(${c} * var(--sq))`,
      top: `calc(${r} * var(--sq))`,
      width: 'var(--sq)',
      height: 'var(--sq)',
      boxSizing: 'border-box',
    };
  };

  const chip = (seatIdx: number) => {
    const seat = seats[seatIdx]!;
    const side = (seatIdx === whiteSeat ? 0 : 1) as Side;
    const active = !result && seatOf(state.turn) === seatIdx;
    const taken = capturedBy(state, side);
    return (
      <div
        className={active ? 'ch-active' : undefined}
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
            {seat.name} · {side === 0 ? t.white : t.black}
            {rules.threeCheck && <span style={{ color: '#c9184a' }}> · {t.checks(state.checks[side])}</span>}
          </div>
          <div style={{ display: 'flex', height: 16, gap: 0, overflow: 'hidden' }}>
            {taken.map((type, k) => (
              <span key={k} style={{ width: 14, height: 16, flex: 'none' }}>
                <PieceArt type={type} side={other(side)} />
              </span>
            ))}
            {rounds > 1 && (
              <span style={{ fontSize: 11, color: '#6b5a3c', marginLeft: 'auto' }}>
                {t.score(wins[seatIdx] ?? 0)}
              </span>
            )}
          </div>
        </div>
        <div style={{ width: 26, height: 26, flex: 'none' }}>
          <PieceArt type="k" side={side} />
        </div>
      </div>
    );
  };

  let status: string;
  if (result?.kind === 'win')
    status = `${t.wins(seats[seatOf(result.side)]!.name)} (${t.reason[result.reason]})`;
  else if (result) status = `${t.draw} (${t.reason[result.reason]})`;
  else if (current.bot) status = t.thinking;
  else if (checked >= 0) status = `${t.check} ${vsBot ? t.yourTurn : t.turn(current.name)}`;
  else status = vsBot ? t.yourTurn : t.turn(current.name);

  const bottomSeat = flip ? 1 - whiteSeat : whiteSeat;
  const topSeat = 1 - bottomSeat;
  const files = 'abcdefgh';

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
            background: LIGHT,
            flex: 'none',
          } as CSSProperties
        }
      >
        {Array.from({ length: 64 }, (_, i) => {
          const [r, c] = rc(i);
          const isDark = (r + c) % 2 === 1;
          const target = targets.find((m) => m.to === i);
          const recent = lastMove && (lastMove.from === i || lastMove.to === i);
          const hill = rules.hill && [27, 28, 35, 36].includes(i);
          const [vr, vc] = rc(view(i));
          return (
            <button
              key={i}
              type="button"
              disabled={!humanTurn || !(target || movable.has(i))}
              onClick={() => tapSquare(i)}
              aria-label={`${files[c]}${8 - r}`}
              style={{
                ...pos(i),
                padding: 0,
                border: 'none',
                background:
                  i === checked
                    ? '#ff6b6b'
                    : recent
                      ? isDark
                        ? '#d1a54a'
                        : '#f3d27a'
                      : isDark
                        ? DARK
                        : LIGHT,
                boxShadow: hill ? 'inset 0 0 0 calc(var(--sq) * 0.06) #2ec27e' : undefined,
                cursor: humanTurn && (target || movable.has(i)) ? 'pointer' : 'default',
              }}
            >
              {vc === 0 && (
                <span style={{ ...coord, top: 1, left: 3, color: isDark ? LIGHT : DARK }}>{8 - r}</span>
              )}
              {vr === 7 && (
                <span style={{ ...coord, bottom: 0, right: 3, color: isDark ? LIGHT : DARK }}>
                  {files[c]}
                </span>
              )}
              {target && hints && (
                <span
                  className="ch-dot"
                  style={
                    target.capture
                      ? {
                          position: 'absolute',
                          inset: '6%',
                          borderRadius: '50%',
                          border: 'calc(var(--sq) * 0.08) solid rgba(255, 77, 109, 0.85)',
                        }
                      : {
                          position: 'absolute',
                          inset: '36%',
                          borderRadius: '50%',
                          background: 'rgba(35, 25, 66, 0.35)',
                        }
                  }
                />
              )}
            </button>
          );
        })}

        {state.board.map((p: Piece | null, i) =>
          p ? (
            <div
              key={p.id}
              className="ch-piece"
              style={{
                ...pos(i),
                padding: 'calc(var(--sq) * 0.06)',
                pointerEvents: 'none',
                transform: selected === i ? 'translateY(calc(var(--sq) * -0.08)) scale(1.08)' : undefined,
                filter: selected === i ? 'drop-shadow(0 4px 0 rgba(35,25,66,.35))' : undefined,
              }}
            >
              <PieceArt type={p.type} side={p.side} />
            </div>
          ) : null,
        )}

        {promoting && (
          <div style={promoBox}>
            <div style={{ fontFamily: DISPLAY, fontSize: 15, marginBottom: 6 }}>{t.promote}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['q', 'r', 'b', 'n'] as PieceType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    const m = promoting.find((x) => x.promo === type);
                    if (m) play(m);
                  }}
                  style={promoBtn}
                >
                  <PieceArt type={type} side={state.turn} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', width: 'min(100%, 520px)' }}>{chip(bottomSeat)}</div>

      <div style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'center' }}>
        <span
          style={{ fontFamily: DISPLAY, fontSize: result ? 17 : 15, color: checked >= 0 ? '#c9184a' : INK }}
        >
          {rounds > 1 && !result && (
            <span style={{ color: '#6b5a3c', marginRight: 8 }}>{t.round(round + 1, rounds)}</span>
          )}
          {status}
        </span>
        {result && (
          <button type="button" onClick={nextGame} className="ch-pop" style={pill}>
            {round + 1 >= rounds ? t.results : t.next}
          </button>
        )}
      </div>
    </div>
  );
}

const other = (s: Side): Side => (s === 0 ? 1 : 0);

const coord: CSSProperties = {
  position: 'absolute',
  fontSize: 'calc(var(--sq) * 0.2)',
  fontFamily: DISPLAY,
  lineHeight: 1,
  pointerEvents: 'none',
};

const promoBox: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  transform: 'translate(-50%, -50%)',
  background: '#fff6e9',
  border: `3px solid ${INK}`,
  borderRadius: 18,
  padding: '10px 12px',
  boxShadow: `0 5px 0 ${INK}`,
  textAlign: 'center',
  zIndex: 5,
};

const promoBtn: CSSProperties = {
  width: 'calc(var(--sq) * 1.1)',
  height: 'calc(var(--sq) * 1.1)',
  padding: 4,
  background: '#fff',
  border: `3px solid ${INK}`,
  borderRadius: 12,
  boxShadow: `0 3px 0 ${INK}`,
  cursor: 'pointer',
};

const pill: CSSProperties = {
  padding: '9px 20px',
  borderRadius: 999,
  border: `3px solid ${INK}`,
  background: '#ff4d8d',
  color: '#fff',
  fontFamily: DISPLAY,
  fontSize: 16,
  boxShadow: `0 4px 0 ${INK}`,
  flex: 'none',
};

const CSS = `
.ch-piece { transition: left 260ms cubic-bezier(0.3, 0.7, 0.4, 1), top 260ms cubic-bezier(0.3, 0.7, 0.4, 1), transform 140ms }
@keyframes ch-dot { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.12) } }
.ch-dot { animation: ch-dot 1.1s ease-in-out infinite }
@keyframes ch-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, 0.8) } 50% { box-shadow: 0 0 0 6px rgba(255, 201, 60, 0) } }
.ch-active { animation: ch-pulse 1.3s ease-in-out infinite }
@keyframes ch-pop { from { transform: scale(0.8); opacity: 0 } to { transform: none; opacity: 1 } }
.ch-pop { animation: ch-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) both }
`;
