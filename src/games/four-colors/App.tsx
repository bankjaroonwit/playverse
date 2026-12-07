import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { HandoffVeil, TABLE_CSS } from '../_shared/cardTable';
import { CardView } from './CardView';
import {
  COLORS,
  botMove,
  buildResult,
  canPlay,
  drawCards,
  drawForTurn,
  favouriteColor,
  handPoints,
  newRound,
  pass,
  play,
  playable,
  roundScore,
  seatAfter,
  takePending,
  top,
  type Card,
  type Color,
  type Event,
  type PlayChoice,
  type Round,
  type Rules,
} from './logic';
import { PAINT, TEXT } from './text';

interface Seat {
  id: string;
  name: string;
  bot: boolean;
  avatarId: string;
  color: string;
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'handoff'; seat: number }
  | { kind: 'turn' }
  | { kind: 'drawn'; cardId: number }
  | { kind: 'pickColor'; cardId: number; from: 'turn' | 'drawn' }
  | { kind: 'pickSwap'; cardId: number; from: 'turn' | 'drawn' }
  | { kind: 'bot' }
  | { kind: 'roundEnd'; winner: number; points: number; hands: Card[][] };

interface Flight {
  id: number;
  card?: Card;
  x: number;
  y: number;
  dx: number;
  dy: number;
  delay: number;
}

const BOT_COLORS = ['#ff7f11', '#9b5de5', '#12b886'];
const BOT_THINK_MS = 950;
const AFTER_MOVE_MS = 650;
const BOT_FORGETS = 0.15;
const INK = '#231942';
/** The oval the direction arrows run round (clockwise in screen terms). */
const RING = 'M 46 0 A 46 36 0 1 1 -46 0 A 46 36 0 1 1 46 0';
const HUMAN_PHASES = new Set<Phase['kind']>(['turn', 'drawn', 'pickColor', 'pickSwap']);

/** Where opponent `i` of `k` sits around the table (percent of the table area). */
function seatPos(i: number, k: number): { left: number; top: number } {
  if (k === 1) return { left: 50, top: 15 };
  const theta = Math.PI + 0.28 - (i * (Math.PI + 0.56)) / (k - 1);
  return { left: 50 + 39 * Math.cos(theta), top: 44 - 32 * Math.sin(theta) };
}

export function FourColors({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const rules: Rules = {
    stack: ctx.modifiers.includes('stack'),
    sevenZero: ctx.modifiers.includes('sevenZero'),
    drawUntil: ctx.modifiers.includes('drawUntil'),
  };
  const totalRounds = Number(ctx.settings.rounds ?? '1');
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [seats] = useState<Seat[]>(() => {
    const humans: Seat[] = ctx.players.map((p) => ({
      id: p.id,
      name: p.name,
      bot: false,
      avatarId: p.avatarId,
      color: p.color.hex,
    }));
    const want = Number(ctx.settings.bots ?? '2');
    const count = Math.max(solo ? 1 : 0, Math.min(3, want, 8 - humans.length));
    const bots: Seat[] = Array.from({ length: count }, (_, i) => ({
      id: `bot${i}`,
      name: t.bots[i]!,
      bot: true,
      avatarId: 'robot',
      color: BOT_COLORS[i]!,
    }));
    return [...humans, ...bots];
  });
  const n = seats.length;

  const [round, setRoundState] = useState<Round>(() => newRound(ctx.rng, n, 0));
  const roundRef = useRef(round);
  const setRound = (r: Round) => {
    roundRef.current = r;
    setRoundState(r);
  };
  const [phase, setPhaseState] = useState<Phase>({ kind: 'idle' });
  const phaseRef = useRef(phase);
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const [roundNo, setRoundNo] = useState(0);
  const [viewer, setViewerState] = useState(0);
  const viewerRef = useRef(0);
  const setViewer = (v: number) => {
    viewerRef.current = v;
    setViewerState(v);
  };
  const lastHuman = useRef(-1);
  const [called, setCalledState] = useState(false);
  const calledRef = useRef(false);
  const setCalled = (v: boolean) => {
    calledRef.current = v;
    setCalledState(v);
  };
  const [totals, setTotals] = useState<number[]>(() => seats.map(() => 0));
  const totalsRef = useRef(totals);
  const wins = useRef<number[]>(seats.map(() => 0));
  const [flights, setFlights] = useState<Flight[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [turnFlash, setTurnFlash] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [badges, setBadges] = useState<Record<number, { id: number; text: string }>>({});
  const nextId = useRef(1);
  const epoch = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const rootRef = useRef<HTMLDivElement>(null);
  const seatEls = useRef<(HTMLElement | null)[]>([]);
  const handRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLButtonElement>(null);
  const pileRef = useRef<HTMLDivElement>(null);

  /** Run `fn` after `ms` of game time, unless the round changed or the game unmounted. */
  const later = (ms: number, fn: () => void) => {
    const e = epoch.current;
    ctx.timer.after(ms, () => {
      if (alive.current && e === epoch.current) fn();
    });
  };

  // --- animation helpers ---------------------------------------------------------------
  const centerOf = (el: Element | null | undefined) => {
    const root = rootRef.current?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    if (!root || !r) return { x: 0, y: 0 };
    return { x: r.left - root.left + r.width / 2, y: r.top - root.top + r.height / 2 };
  };
  const seatEl = (s: number) => (s === viewerRef.current ? handRef.current : seatEls.current[s]);
  const fly = (from: { x: number; y: number }, to: { x: number; y: number }, card?: Card, delay = 0) => {
    const id = nextId.current++;
    setFlights((f) => [
      ...f,
      { id, card, x: from.x, y: from.y, dx: to.x - from.x, dy: to.y - from.y, delay },
    ]);
    ctx.timer.after(520 + delay, () => alive.current && setFlights((f) => f.filter((x) => x.id !== id)));
  };
  const badge = (seat: number, text: string) => {
    const id = nextId.current++;
    setBadges((b) => ({ ...b, [seat]: { id, text } }));
    ctx.timer.after(
      1300,
      () =>
        alive.current &&
        setBadges((b) => {
          if (b[seat]?.id !== id) return b;
          const rest = { ...b };
          delete rest[seat];
          return rest;
        }),
    );
  };
  const say = (text: string) => {
    const id = nextId.current++;
    setToast({ id, text });
    ctx.timer.after(1700, () => alive.current && setToast((x) => (x?.id === id ? null : x)));
  };

  const show = (events: Event[]) => {
    for (const e of events) {
      if (e.type === 'play') {
        fly(centerOf(seatEl(e.seat)), centerOf(pileRef.current), e.card);
        ctx.audio.play('tap');
      } else if (e.type === 'draw' && e.count > 0) {
        const from = centerOf(deckRef.current);
        const to = centerOf(seatEl(e.seat));
        for (let k = 0; k < Math.min(4, e.count); k++) fly(from, to, undefined, k * 90);
        badge(e.seat, t.drew(e.count));
        ctx.audio.play('click');
      } else if (e.type === 'skip') {
        badge(e.seat, t.skipped);
        ctx.audio.play('miss');
      } else if (e.type === 'reverse') say(t.reversed);
      else if (e.type === 'swap') say(t.swapped(seats[e.a]!.name, seats[e.b]!.name));
      else if (e.type === 'rotate') say(t.rotated);
    }
    if (events.some((e) => e.type === 'play' && (e.card.kind === 'draw2' || e.card.kind === 'wild4')))
      ctx.haptics.vibrate('heavy');
  };

  /** Highlight the human whose turn it is in the platform HUD. */
  const hudTurn = (seat: number) => {
    if (seats[seat]?.bot) return;
    ctx.turns.reset();
    for (let k = 0; k < seat; k++) ctx.turns.next();
  };

  // --- turn flow -------------------------------------------------------------------------
  /** A human's turn begins: a big "your turn" banner, a sound and a buzz so nobody misses it. */
  const startHumanTurn = (s: number) => {
    lastHuman.current = s;
    setPhase({ kind: 'turn' });
    const id = nextId.current++;
    setTurnFlash(id);
    ctx.timer.after(1300, () => alive.current && setTurnFlash((x) => (x === id ? 0 : x)));
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
  };
  const proceed = (r: Round) => {
    setRound(r);
    if (r.winner !== null) {
      setPhase({ kind: 'idle' });
      later(900, () => endRound(r));
      return;
    }
    const s = r.turn;
    setCalled(false);
    if (seats[s]!.bot) {
      setPhase({ kind: 'bot' });
      later(BOT_THINK_MS, botTurn);
      return;
    }
    hudTurn(s);
    if (solo || (s === viewerRef.current && lastHuman.current === s)) {
      startHumanTurn(s);
      return;
    }
    // In-game hand-over: the table dims and blurs under a card naming the next player.
    setPhase({ kind: 'handoff', seat: s });
  };

  const takePhone = () => {
    const p = phaseRef.current;
    if (p.kind !== 'handoff' || leaving || !running) return;
    ctx.audio.play('handoff');
    setLeaving(true);
    later(240, () => {
      setLeaving(false);
      setViewer(p.seat);
      startHumanTurn(p.seat);
    });
  };

  /** Play a card for the current player, with the forgot-to-call penalty. */
  const doPlay = (cardId: number, choice: PlayChoice, saidLastCard: boolean) => {
    const r = roundRef.current;
    const seat = r.turn;
    const forgot = r.hands[seat]!.length === 2 && !saidLastCard;
    const res = play(r, cardId, choice, rules, ctx.rng);
    let next = res.round;
    const events = [...res.events];
    if (r.hands[seat]!.length === 2 && saidLastCard) say(t.saidOne(seats[seat]!.name));
    if (forgot && next.winner === null) {
      const d = drawCards(next, seat, 2, ctx.rng);
      next = d.round;
      events.push({ type: 'draw', seat, count: d.drawn.length });
      say(t.forgot(seats[seat]!.name));
    }
    setPhase({ kind: 'idle' });
    setRound(next);
    show(events);
    later(AFTER_MOVE_MS, () => proceed(next));
  };

  const botTurn = () => {
    const r = roundRef.current;
    const seat = r.turn;
    if (!seats[seat]?.bot || r.winner !== null) return;
    const said = !ctx.rng.chance(BOT_FORGETS);
    if (r.pending > 0 && playable(r, seat).length === 0) {
      const res = takePending(r, ctx.rng);
      setRound(res.round);
      show(res.events);
      later(AFTER_MOVE_MS, () => proceed(res.round));
      return;
    }
    const m = botMove(r, rules, ctx.rng);
    if (m.type === 'play') return doPlay(m.cardId, m.choice, said);
    const d = drawForTurn(r, rules, ctx.rng);
    setRound(d.round);
    show([{ type: 'draw', seat, count: d.drawn.length }]);
    const last = d.drawn[d.drawn.length - 1];
    if (d.canPlayDrawn && last) {
      later(600, () => {
        const now = roundRef.current;
        const rest = now.hands[seat]!.filter((c) => c.id !== last.id);
        const choice: PlayChoice = {};
        if (last.color === null) choice.color = favouriteColor(rest, ctx.rng);
        if (rules.sevenZero && last.kind === 'num' && last.value === 7) {
          let best = -1;
          now.hands.forEach((h, i) => {
            if (i !== seat && h.length < rest.length && (best < 0 || h.length < now.hands[best]!.length))
              best = i;
          });
          if (best >= 0) choice.swapWith = best;
        }
        doPlay(last.id, choice, said);
      });
    } else later(AFTER_MOVE_MS, () => proceed(pass(d.round)));
  };

  const endRound = (r: Round) => {
    const w = r.winner!;
    const points = roundScore(r);
    const nextTotals = totalsRef.current.map((v, i) => (i === w ? v + points : v));
    totalsRef.current = nextTotals;
    setTotals(nextTotals);
    wins.current[w] = (wins.current[w] ?? 0) + 1;
    if (!seats[w]!.bot && points > 0) ctx.reportScore(seats[w]!.id, points);
    ctx.audio.play(seats[w]!.bot ? 'miss' : 'win');
    ctx.haptics.vibrate('success');
    setPhase({ kind: 'roundEnd', winner: w, points, hands: r.hands });
  };

  const nextRound = () => {
    if (phaseRef.current.kind !== 'roundEnd') return;
    if (roundNo + 1 >= totalRounds) {
      const humans = seats.filter((s) => !s.bot);
      const byId = (vals: readonly number[]) =>
        Object.fromEntries(humans.map((s) => [s.id, vals[seats.indexOf(s)] ?? 0]));
      ctx.finish(buildResult(byId(totalsRef.current), byId(wins.current)));
      return;
    }
    epoch.current += 1;
    lastHuman.current = -1;
    setRoundNo(roundNo + 1);
    proceed(newRound(ctx.rng, n, roundNo + 1));
  };

  // First turn once the game starts.
  useEffect(() => {
    if (!started) return;
    const e = epoch.current;
    queueMicrotask(() => {
      if (
        alive.current &&
        e === epoch.current &&
        phaseRef.current.kind === 'idle' &&
        roundRef.current.winner === null
      )
        proceed(roundRef.current);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at the start
  }, [started]);

  // --- human input -----------------------------------------------------------------------
  const myTurn = running && HUMAN_PHASES.has(phase.kind) && !seats[round.turn]!.bot;

  const tapCard = (card: Card) => {
    const p = phaseRef.current;
    const r = roundRef.current;
    if (!running || !canPlay(card, r)) return;
    if (p.kind !== 'turn' && !(p.kind === 'drawn' && p.cardId === card.id)) return;
    const from = p.kind === 'drawn' ? 'drawn' : 'turn';
    if (card.color === null) return setPhase({ kind: 'pickColor', cardId: card.id, from });
    if (rules.sevenZero && card.kind === 'num' && card.value === 7 && r.hands[r.turn]!.length > 1)
      return setPhase({ kind: 'pickSwap', cardId: card.id, from });
    doPlay(card.id, {}, calledRef.current);
  };

  const tapDeck = () => {
    const r = roundRef.current;
    if (!running || phaseRef.current.kind !== 'turn') return;
    // Draw only with nothing to play (or to take a stacked +N).
    if (r.pending === 0 && playable(r, r.turn).length > 0) return;
    if (r.pending > 0) {
      const res = takePending(r, ctx.rng);
      setPhase({ kind: 'idle' });
      setRound(res.round);
      show(res.events);
      later(AFTER_MOVE_MS, () => proceed(res.round));
      return;
    }
    const d = drawForTurn(r, rules, ctx.rng);
    setRound(d.round);
    show([{ type: 'draw', seat: r.turn, count: d.drawn.length }]);
    const last = d.drawn[d.drawn.length - 1];
    if (d.canPlayDrawn && last) return setPhase({ kind: 'drawn', cardId: last.id });
    setPhase({ kind: 'idle' });
    say(t.noLuck);
    later(AFTER_MOVE_MS + 150, () => proceed(pass(d.round)));
  };

  const keep = () => {
    if (!running || phaseRef.current.kind !== 'drawn') return;
    setPhase({ kind: 'idle' });
    proceed(pass(roundRef.current));
  };

  const pickColor = (color: Color) => {
    const p = phaseRef.current;
    if (!running || p.kind !== 'pickColor') return;
    doPlay(p.cardId, { color }, calledRef.current);
  };

  const pickSwap = (target: number) => {
    const p = phaseRef.current;
    if (!running || p.kind !== 'pickSwap') return;
    doPlay(p.cardId, { swapWith: target }, calledRef.current);
  };

  const cancelPick = () => {
    const p = phaseRef.current;
    if (p.kind !== 'pickColor' && p.kind !== 'pickSwap') return;
    setPhase(p.from === 'drawn' ? { kind: 'drawn', cardId: p.cardId } : { kind: 'turn' });
  };

  const callLastCard = () => {
    if (!myTurn || calledRef.current) return;
    setCalled(true);
    ctx.audio.play('score');
    ctx.haptics.vibrate('light');
  };

  // --- render ----------------------------------------------------------------------------
  const me = viewer;
  const hand = round.hands[me] ?? [];
  const hidden = !solo && !HUMAN_PHASES.has(phase.kind);
  const opponents = Array.from({ length: n - 1 }, (_, k) => (me + 1 + k) % n);
  const small = opponents.length >= 5;
  const topCard = top(round);
  const paint = PAINT[round.color];
  const current = seats[round.turn]!;
  const upNext = phase.kind === 'roundEnd' || round.winner !== null ? -1 : seatAfter(round, round.turn);
  const meNext = !myTurn && upNext === me;
  const showCall = myTurn && hand.length === 2 && playable(round, me).length > 0;
  const drawnId = phase.kind === 'drawn' ? phase.cardId : null;
  const canDraw = myTurn && phase.kind === 'turn' && (round.pending > 0 || playable(round, me).length === 0);

  let status: string;
  if (phase.kind === 'roundEnd') status = '';
  else if (myTurn && phase.kind === 'drawn') status = t.drawnPlayable;
  else if (myTurn && round.pending > 0) status = t.pending(round.pending);
  else if (myTurn && canDraw) status = t.mustDraw;
  else if (myTurn) status = t.yourTurn;
  else if (meNext) status = t.youNext;
  else if (current.bot) status = t.thinking(current.name);
  else status = t.waiting(current.name);

  const overlap = (count: number) =>
    count <= 1
      ? '0px'
      : `max(calc(var(--cw) * -0.74), min(6px, calc((100cqw - 28px - ${count} * var(--cw)) / ${count - 1})))`;

  return (
    <div
      ref={rootRef}
      data-full-motion
      style={
        {
          position: 'absolute',
          inset: 0,
          containerType: 'size',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          userSelect: 'none',
          fontFamily: 'Kanit, sans-serif',
          color: '#fff',
          background: 'radial-gradient(ellipse at 50% 35%, #1f2742 0%, #0c1020 78%)',
          '--cw': 'min(18cqw, 16cqh, 96px)',
          '--pw': 'min(19cqw, 15cqh, 96px)',
          '--bw': small ? 'min(4.4cqw, 4.6cqh, 20px)' : 'min(5.4cqw, 5.6cqh, 26px)',
        } as CSSProperties
      }
    >
      <style>{TABLE_CSS + CSS}</style>

      {/* Table */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {/* The oval table: a rim in the four suit colours round a green felt. */}
        <div
          aria-hidden
          style={{
            position: 'absolute',
            left: '50%',
            top: opponents.length === 1 ? '56%' : '52%',
            // Keep it a pleasant oval round the deck and pile, even on a short landscape screen.
            width: 'min(84%, calc(var(--pw) * 6.5))',
            height: `max(${opponents.length === 1 ? 60 : 68}%, calc(var(--pw) * 2.3))`,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            padding: 'min(2.6cqw, 14px)',
            boxSizing: 'border-box',
            background: `conic-gradient(from -45deg, ${PAINT.red.dark} 0 25%, ${PAINT.yellow.dark} 0 50%, ${PAINT.green.dark} 0 75%, ${PAINT.blue.dark} 0)`,
            boxShadow: '0 18px 40px rgba(0,0,0,.6), inset 0 2px 0 rgba(255,255,255,.25)',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              background: 'radial-gradient(ellipse at 50% 45%, #2fa67e 0%, #1d7a5c 60%, #135740 100%)',
              boxShadow: 'inset 0 0 0 3px rgba(255,255,255,.1), inset 0 10px 30px rgba(0,0,0,.4)',
              display: 'grid',
              placeItems: 'end center',
            }}
          >
            <div
              style={{
                marginBottom: '9%',
                fontFamily: 'Mitr, Kanit, sans-serif',
                fontSize: 'min(3.4cqw, 16px)',
                letterSpacing: 3,
                color: 'rgba(255,255,255,.28)',
              }}
            >
              {`${PAINT.red.shape} ${PAINT.yellow.shape} ${PAINT.green.shape} ${PAINT.blue.shape}`}
            </div>
          </div>
        </div>
        {totalRounds > 1 && (
          <div style={{ position: 'absolute', top: 8, left: 10, fontSize: 13, opacity: 0.85 }}>
            {t.round(roundNo + 1, totalRounds)}
          </div>
        )}

        {opponents.map((s, i) => {
          const pos = seatPos(i, opponents.length);
          const seat = seats[s]!;
          const count = round.hands[s]!.length;
          const shown = Math.min(7, count);
          const active = round.turn === s && phase.kind !== 'roundEnd';
          return (
            <div
              key={seat.id}
              ref={(el) => {
                seatEls.current[s] = el;
              }}
              style={{
                position: 'absolute',
                left: `${pos.left}%`,
                top: `${pos.top}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: 'calc(var(--bw) * 3.2)',
                  height: 'calc(var(--bw) * 1.7)',
                }}
              >
                {Array.from({ length: shown }, (_, k) => (
                  <CardView
                    key={k}
                    w="var(--bw)"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: 0,
                      marginLeft: 'calc(var(--bw) * -0.5)',
                      transformOrigin: '50% 130%',
                      transform: `rotate(${shown > 1 ? -32 + (k * 64) / (shown - 1) : 0}deg)`,
                      borderWidth: 2,
                    }}
                  />
                ))}
                <span
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -4,
                    minWidth: 20,
                    height: 20,
                    padding: '0 4px',
                    boxSizing: 'border-box',
                    borderRadius: 999,
                    border: '2px solid #fff',
                    background: count === 1 ? '#ff4d8d' : INK,
                    fontSize: 12,
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 500,
                  }}
                >
                  {count}
                </span>
              </div>
              <div
                className={active ? 'fc-active' : undefined}
                style={{ borderRadius: '50%', border: `3px solid ${active ? '#ffc93c' : 'transparent'}` }}
              >
                <Avatar id={seat.avatarId} color={seat.color} size={small ? 28 : 36} />
              </div>
              <span
                style={{
                  fontSize: 12,
                  maxWidth: 84,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  background: active ? '#ffc93c' : 'rgba(0,0,0,0.28)',
                  color: active ? INK : '#fff',
                  borderRadius: 999,
                  padding: '0 8px',
                }}
              >
                {seat.name}
              </span>
              {upNext === s && !active && (
                <span
                  style={{
                    position: 'absolute',
                    top: -14,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: 11,
                    padding: '0 7px',
                    borderRadius: 999,
                    border: '2px dashed #ffc93c',
                    color: '#ffe08a',
                    background: 'rgba(0,0,0,0.35)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t.next}
                </span>
              )}
              {badges[s] && (
                <span key={badges[s].id} className="fc-badge">
                  {badges[s].text}
                </span>
              )}
            </div>
          );
        })}

        {/* Centre: deck, pile and the direction ring */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: opponents.length === 1 ? '56%' : '52%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 'calc(var(--pw) * 0.35)',
          }}
        >
          <svg
            aria-hidden
            viewBox="-50 -50 100 100"
            key={round.dir}
            className="fc-ring"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 'calc(var(--pw) * 3.2)',
              height: 'calc(var(--pw) * 3.2)',
              marginLeft: 'calc(var(--pw) * -1.6)',
              marginTop: 'calc(var(--pw) * -1.6)',
              overflow: 'visible',
              transform: round.dir === 1 ? undefined : 'scaleX(-1)',
              pointerEvents: 'none',
            }}
          >
            {/* A quiet oval in the colour to play, with two arrowheads showing the direction of play */}
            <path
              d={RING}
              fill="none"
              stroke={paint.hex}
              strokeWidth="2.5"
              strokeDasharray="3 6"
              strokeLinecap="round"
              opacity={0.55}
              style={{ transition: 'stroke 300ms' }}
            />
            {[0, 180].map((a) => (
              <path
                key={a}
                transform={`rotate(${a}) translate(46 0) rotate(90)`}
                d="M-5 -4 L6 0 L-5 4 Z"
                fill={paint.hex}
                stroke={INK}
                strokeWidth="1.8"
                strokeLinejoin="round"
                opacity={0.9}
                style={{ transition: 'fill 300ms' }}
              />
            ))}
          </svg>
          <button
            ref={deckRef}
            type="button"
            onClick={tapDeck}
            disabled={!canDraw}
            aria-label={round.pending > 0 ? t.take(round.pending) : 'draw'}
            style={{
              position: 'relative',
              padding: 0,
              border: 'none',
              background: 'none',
              cursor: canDraw ? 'pointer' : 'default',
              filter: canDraw ? 'drop-shadow(0 0 8px #ffc93c)' : undefined,
            }}
          >
            <CardView w="var(--pw)" style={{ boxShadow: `3px 3px 0 ${INK}, 6px 6px 0 rgba(0,0,0,0.25)` }} />
            {myTurn && phase.kind === 'turn' && round.pending > 0 && (
              <span
                className="fc-badge"
                style={{ position: 'absolute', left: '50%', bottom: -10, transform: 'translateX(-50%)' }}
              >
                {t.take(round.pending)}
              </span>
            )}
          </button>
          <div
            ref={pileRef}
            style={{
              position: 'relative',
              padding: 5,
              borderRadius: 'calc(var(--pw) * 0.2)',
              border: `4px solid ${paint.hex}`,
              background: 'rgba(0,0,0,0.18)',
              transition: 'border-color 300ms',
            }}
          >
            <CardView
              key={topCard.id}
              card={topCard}
              w="var(--pw)"
              style={{ animation: 'fc-land 260ms ease-out' }}
            />
            <span
              style={{
                position: 'absolute',
                left: '50%',
                bottom: -24,
                transform: 'translateX(-50%)',
                whiteSpace: 'nowrap',
                fontSize: 12,
                background: paint.hex,
                color: paint.text,
                border: `2px solid ${INK}`,
                borderRadius: 999,
                padding: '0 8px',
              }}
            >
              {paint.shape} {t.colors[round.color]}
            </span>
          </div>
        </div>

        {turnFlash > 0 && (
          <div key={turnFlash} className="fc-turn">
            {t.yourTurnBig}
          </div>
        )}
        {toast && (
          <div key={toast.id} className="fc-toast">
            {toast.text}
          </div>
        )}

        {phase.kind === 'pickColor' && (
          <div style={overlay} onClick={cancelPick}>
            <div style={sheet} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 20 }}>{t.pickColor}</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 10,
                  width: 'min(240px, 70cqw)',
                }}
              >
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => pickColor(c)}
                    style={{
                      height: 64,
                      borderRadius: 16,
                      border: `3px solid ${INK}`,
                      background: PAINT[c].hex,
                      color: PAINT[c].text,
                      fontFamily: 'Mitr, Kanit, sans-serif',
                      fontSize: 17,
                      boxShadow: `0 4px 0 ${INK}`,
                    }}
                  >
                    {PAINT[c].shape} {t.colors[c]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {phase.kind === 'pickSwap' && (
          <div style={overlay} onClick={cancelPick}>
            <div style={sheet} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 20 }}>{t.pickSwap}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 'min(280px, 80cqw)' }}>
                {opponents.map((s) => (
                  <button key={s} type="button" onClick={() => pickSwap(s)} style={rowBtn}>
                    <Avatar id={seats[s]!.avatarId} color={seats[s]!.color} size={30} />
                    <span style={{ flex: 1, textAlign: 'left' }}>{seats[s]!.name}</span>
                    <span style={{ color: '#5b4f7a' }}>{t.cards(round.hands[s]!.length)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* My hand */}
      <div
        ref={handRef}
        className={myTurn ? 'fc-myturn' : undefined}
        style={{
          flex: 'none',
          padding: '4px 12px 14px',
          background: myTurn ? 'rgba(255, 201, 60, 0.2)' : 'rgba(0,0,0,0.22)',
          borderTop: myTurn
            ? '3px solid #ffc93c'
            : meNext
              ? '3px dashed #ffc93c'
              : '3px solid rgba(255,255,255,0.12)',
          transition: 'background 250ms',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 34 }}>
          <div
            className={myTurn ? 'fc-active' : undefined}
            style={{
              borderRadius: '50%',
              border: `3px solid ${myTurn ? '#ffc93c' : 'transparent'}`,
              flex: 'none',
            }}
          >
            <Avatar id={seats[me]!.avatarId} color={seats[me]!.color} size={26} />
          </div>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.25 }}>
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {seats[me]!.name} · {t.cards(hand.length)}
              {badges[me] && (
                <span key={badges[me].id} className="fc-badge" style={{ position: 'static', marginLeft: 6 }}>
                  {badges[me].text}
                </span>
              )}
            </div>
            <div
              style={{
                opacity: myTurn || meNext ? 1 : 0.85,
                color: myTurn || meNext ? '#ffe08a' : undefined,
                fontWeight: myTurn ? 500 : undefined,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {status}
            </div>
          </div>
          {showCall && (
            <button
              type="button"
              onClick={callLastCard}
              className={called ? undefined : 'fc-nudge'}
              style={{
                flex: 'none',
                padding: '8px 14px',
                borderRadius: 999,
                border: `3px solid ${INK}`,
                background: called ? '#2ec27e' : '#ff4d8d',
                color: '#fff',
                fontFamily: 'Mitr, Kanit, sans-serif',
                fontSize: 15,
                boxShadow: `0 3px 0 ${INK}`,
              }}
            >
              {called ? t.called : t.oneCard}
            </button>
          )}
          {myTurn && phase.kind === 'drawn' && (
            <>
              <button
                type="button"
                onClick={() => tapCard(hand.find((c) => c.id === drawnId)!)}
                style={pill('#2ec27e')}
              >
                {t.playIt}
              </button>
              <button type="button" onClick={keep} style={pill('#fff', INK)}>
                {t.keepIt}
              </button>
            </>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'safe center',
            alignItems: 'flex-end',
            overflowX: 'auto',
            overflowY: 'hidden',
            paddingTop: 'calc(var(--cw) * 0.22)',
            paddingBottom: 6,
            scrollbarWidth: 'none',
          }}
        >
          {hand.map((card, k) => {
            if (hidden)
              return (
                <CardView
                  key={card.id}
                  w="var(--cw)"
                  style={{ marginLeft: k === 0 ? 0 : overlap(hand.length) }}
                />
              );
            const ok = myTurn && canPlay(card, round) && (phase.kind === 'turn' || card.id === drawnId);
            return (
              <button
                key={card.id}
                type="button"
                disabled={!ok}
                onClick={() => tapCard(card)}
                style={{
                  flex: 'none',
                  padding: 0,
                  border: 'none',
                  background: 'none',
                  marginLeft: k === 0 ? 0 : overlap(hand.length),
                  transform: ok ? 'translateY(calc(var(--cw) * -0.2))' : undefined,
                  transition: 'transform 160ms',
                  cursor: ok ? 'pointer' : 'default',
                }}
              >
                <CardView
                  card={card}
                  w="var(--cw)"
                  style={{
                    boxShadow: ok ? `0 0 0 3px #fff3a6, 0 6px 14px rgba(0,0,0,0.35)` : `0 3px 0 ${INK}`,
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {flights.map((f) => (
        <div
          key={f.id}
          className="fc-fly"
          style={
            {
              position: 'absolute',
              left: f.x,
              top: f.y,
              marginLeft: 'calc(var(--pw) * -0.4)',
              marginTop: 'calc(var(--pw) * -0.58)',
              pointerEvents: 'none',
              animationDelay: `${f.delay}ms`,
              '--dx': `${f.dx}px`,
              '--dy': `${f.dy}px`,
            } as CSSProperties
          }
        >
          <CardView card={f.card} w="calc(var(--pw) * 0.8)" />
        </div>
      ))}

      {phase.kind === 'handoff' && (
        <HandoffVeil
          player={{
            name: seats[phase.seat]!.name,
            avatarId: seats[phase.seat]!.avatarId,
            color: seats[phase.seat]!.color,
          }}
          title={t.passTo}
          message={t.handoff}
          ready={t.ready}
          leaving={leaving}
          onReady={takePhone}
        />
      )}

      {phase.kind === 'roundEnd' && (
        <div style={{ ...overlay, background: 'rgba(16,40,33,0.82)' }}>
          <div style={{ ...sheet, width: 'min(420px, 92cqw)', maxHeight: '92cqh', overflowY: 'auto' }}>
            <Avatar id={seats[phase.winner]!.avatarId} color={seats[phase.winner]!.color} size={56} />
            <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 22, textAlign: 'center' }}>
              {t.wonRound(seats[phase.winner]!.name)}
            </div>
            <div style={{ color: '#5b4f7a', fontSize: 14, textAlign: 'center' }}>{t.gets(phase.points)}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
              {seats
                .map((s, i) => ({ s, i }))
                .sort((a, b) => totals[b.i]! - totals[a.i]!)
                .map(({ s, i }) => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 14,
                      border: `2px solid ${i === phase.winner ? '#ffc93c' : '#e4dff0'}`,
                      background: i === phase.winner ? '#fff8e1' : '#fff',
                    }}
                  >
                    <Avatar id={s.avatarId} color={s.color} size={28} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15 }}>{s.name}</div>
                      <div style={{ fontSize: 12, color: '#5b4f7a' }}>
                        {i === phase.winner
                          ? `+${phase.points}`
                          : t.left(phase.hands[i]!.length, handPoints(phase.hands[i]!))}
                      </div>
                    </div>
                    <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 18 }}>
                      {totals[i]}
                      <span style={{ fontSize: 11, color: '#5b4f7a', marginLeft: 3 }}>{t.total}</span>
                    </div>
                  </div>
                ))}
            </div>
            <button type="button" onClick={nextRound} style={pill('#ff4d8d')}>
              {roundNo + 1 >= totalRounds ? t.results : t.nextRound}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const overlay: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: 'rgba(16,40,33,0.6)',
  display: 'grid',
  placeItems: 'center',
  zIndex: 5,
};

const sheet: CSSProperties = {
  background: '#fff',
  color: INK,
  borderRadius: 24,
  border: `3px solid ${INK}`,
  boxShadow: `0 6px 0 ${INK}`,
  padding: 18,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
  boxSizing: 'border-box',
  animation: 'fc-pop 240ms cubic-bezier(0.34, 1.56, 0.64, 1)',
};

const rowBtn: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '8px 12px',
  borderRadius: 14,
  border: `2px solid ${INK}`,
  background: '#fff',
  color: INK,
  fontFamily: 'Kanit, sans-serif',
  fontSize: 15,
};

const pill = (bg: string, color = '#fff'): CSSProperties => ({
  flex: 'none',
  padding: '8px 16px',
  borderRadius: 999,
  border: `3px solid ${INK}`,
  background: bg,
  color,
  fontFamily: 'Mitr, Kanit, sans-serif',
  fontSize: 15,
  boxShadow: `0 3px 0 ${INK}`,
});

const CSS = `
@keyframes fc-fly { from { transform: translate(0, 0) scale(0.9); opacity: 1 } to { transform: translate(var(--dx), var(--dy)) scale(1); opacity: 0.95 } }
.fc-fly { animation: fc-fly 420ms cubic-bezier(0.3, 0.7, 0.4, 1) both; z-index: 4 }
@keyframes fc-land { from { transform: scale(1.18) rotate(-6deg) } to { transform: none } }
@keyframes fc-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, 0.75) } 50% { box-shadow: 0 0 0 7px rgba(255, 201, 60, 0) } }
.fc-active { animation: fc-pulse 1.2s ease-in-out infinite }
@keyframes fc-pop { from { transform: scale(0.8); opacity: 0 } to { transform: none; opacity: 1 } }
.fc-badge { position: absolute; bottom: -18px; background: #ff4d8d; color: #fff; border: 2px solid ${INK}; border-radius: 999px; padding: 0 8px; font-size: 13px; white-space: nowrap; animation: fc-pop 220ms cubic-bezier(0.34, 1.56, 0.64, 1) both; z-index: 3 }
.fc-toast { position: absolute; left: 50%; top: 30%; transform: translateX(-50%); background: #fff; color: ${INK}; border: 3px solid ${INK}; border-radius: 999px; padding: 6px 16px; font-family: Mitr, Kanit, sans-serif; font-size: 16px; white-space: nowrap; box-shadow: 0 4px 0 ${INK}; z-index: 6; animation: fc-pop 240ms cubic-bezier(0.34, 1.56, 0.64, 1) both }
@keyframes fc-nudge { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.08) } }
.fc-nudge { animation: fc-nudge 0.9s ease-in-out infinite }
@keyframes fc-turn { 0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.08); opacity: 1 } 25% { transform: translate(-50%, -50%) scale(1) } 80% { opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0 } }
.fc-turn { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%); background: #ffc93c; color: ${INK}; border: 3px solid ${INK}; border-radius: 18px; padding: 8px 22px; font-family: Mitr, Kanit, sans-serif; font-size: 26px; white-space: nowrap; box-shadow: 0 5px 0 ${INK}; z-index: 6; pointer-events: none; animation: fc-turn 1.3s ease-out both }
@keyframes fc-glow { 0%, 100% { box-shadow: inset 0 8px 18px -10px rgba(255, 201, 60, 0) } 50% { box-shadow: inset 0 10px 22px -8px rgba(255, 201, 60, 0.7) } }
.fc-myturn { animation: fc-glow 1.4s ease-in-out infinite }
@keyframes fc-flip { from { scale: 0.6; opacity: 0 } to { scale: 1; opacity: 1 } }
.fc-ring { animation: fc-flip 450ms cubic-bezier(0.34, 1.56, 0.64, 1) }
`;
