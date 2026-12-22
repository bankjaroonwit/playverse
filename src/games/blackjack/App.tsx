import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { isRed } from '../_shared/cards';
import { CardFace } from '../_shared/CardFace';
import { useBoxSize } from '../_shared/cardTable';
import { fx } from '../_shared/canvas';
import type { GameAppProps } from '../_shared/react';
import { CARD_CSS, FlipCard } from '../_shared/tableCards';
import { DISPLAY, GREEN, INK, Note, PINK, SUN, Title, btn, center } from '../_shared/ui';
import {
  LIMITS,
  RESHUFFLE_AT,
  RUSH_S,
  STAKES,
  buildResult,
  canMove,
  deal,
  dealerDraws,
  isBust,
  isNatural,
  newShoe,
  nextTurn,
  play,
  settle,
  total,
  type BjCard,
  type Hand,
  type Move,
  type Outcome,
  type Table,
  type Turn,
} from './logic';
import { TEXT } from './text';

const BACK: [string, string] = ['#7f1d1d', '#b91c1c'];
const RED = '#e5383b';
const CHIP: Record<number, string> = { 10: '#3a86ff', 20: '#2ec27e', 50: '#7c3aed' };
const TONE: Record<Outcome, string> = {
  blackjack: '#ffd23f',
  win: '#7dffb0',
  push: '#e5e7eb',
  lose: '#ff9aa8',
  bust: '#ff9aa8',
};

type Stage =
  | { kind: 'bet' }
  | { kind: 'deal' }
  | { kind: 'turn'; at: Turn }
  | { kind: 'dealer'; open: boolean }
  | { kind: 'result' };

interface Burst {
  id: number;
  text: string;
  color: string;
  bits: { x: number; y: number; r: number; d: number; s: string }[];
}

export function Blackjack({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rounds = Number(ctx.settings.rounds ?? '10');
  const running = life.phase === 'running';
  const solo = ctx.players.length === 1;
  const mod = (id: string) => ctx.modifiers.includes(id);
  const rush = mod('rush');
  const rollLimit = () => (mod('limit') ? ctx.rng.pick(LIMITS) : 21);

  const [round, setRound] = useState(0);
  const [limit, setLimit] = useState(rollLimit);
  const [stage, setStage] = useState<Stage>({ kind: 'bet' });
  const [table, setTable] = useState<Table | null>(null);
  const [bets, setBets] = useState<number[]>(() => ctx.players.map(() => 20));
  const [totals, setTotals] = useState<number[]>(() => ctx.players.map(() => 0));
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(RUSH_S);
  const [shuffled, setShuffled] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [shake, setShake] = useState(0);
  const [flash, setFlash] = useState<{ n: number; color: string }>({ n: 0, color: RED });
  const shoe = useRef<BjCard[]>([]);
  const blackjacks = useRef(0);
  const nextId = useRef(1);
  const [setBox, { w, h }] = useBoxSize();

  const draw = () => shoe.current.pop()!;

  // ---- effects ----
  const burst = (text: string, color: string, bits: string[], n = 20) => {
    const id = nextId.current++;
    const made = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + fx(-0.2, 0.2);
      const d = fx(70, 190);
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        r: fx(-400, 400),
        d: fx(0, 90),
        s: bits[i % bits.length]!,
      };
    });
    setBursts((b) => [...b.slice(-3), { id, text, color, bits: made }]);
    ctx.timer.after(1500, () => setBursts((b) => b.filter((x) => x.id !== id)));
  };
  const quake = (color: string) => {
    setShake((s) => s + 1);
    setFlash((f) => ({ n: f.n + 1, color }));
  };
  const cheerHand = (hand: Hand, lim: number) => {
    if (isBust(hand.cards, lim)) {
      burst(t.bust, RED, ['💥', '✖️', '💢']);
      quake(RED);
      ctx.audio.play('bang');
      ctx.haptics.vibrate('heavy');
    } else if (!hand.split && isNatural(hand.cards)) {
      burst(t.natural, SUN, ['⭐', '✨', '♠️', '🪙'], 28);
      setFlash((f) => ({ n: f.n + 1, color: SUN }));
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
    } else if (total(hand.cards, lim).value === lim) {
      burst(t.full(lim), GREEN, ['✨', '⭐']);
      ctx.audio.play('score');
      ctx.haptics.vibrate('medium');
    } else if (hand.cards.at(-1)!.wild) {
      burst(t.joker, '#c084fc', ['🃏', '✨', '🎉']);
      ctx.audio.play('score');
    }
  };

  // ---- actions ----
  const setBet = (i: number, n: number) => {
    if (!running || stage.kind !== 'bet') return;
    ctx.audio.play('click');
    ctx.haptics.vibrate('light');
    setBets((b) => b.map((x, k) => (k === i ? n : x)));
  };

  const start = () => {
    if (!running || stage.kind !== 'bet') return;
    const fresh = shoe.current.length < RESHUFFLE_AT;
    if (fresh) shoe.current = newShoe(ctx.rng, mod('joker'));
    setShuffled(fresh && round > 0);
    ctx.audio.play('go');
    setTable(deal(draw, bets, limit));
    setStage({ kind: 'deal' });
  };

  const goOn = (tb: Table) => {
    const at = nextTurn(tb);
    setLeft(RUSH_S);
    setBusy(false);
    // Tell the platform whose turn it is (finished hands are skipped over).
    if (at)
      for (let i = 0; i < ctx.players.length && ctx.turns.current !== ctx.players[at.seat]!.id; i++)
        ctx.turns.next();
    setStage(at ? { kind: 'turn', at } : { kind: 'dealer', open: false });
  };

  const act = (move: Move) => {
    if (!running || stage.kind !== 'turn' || busy || !table || !canMove(table, stage.at, move)) return;
    const next = play(table, stage.at, move, draw);
    setTable(next);
    setLeft(RUSH_S);
    ctx.audio.play(move === 'stand' ? 'click' : 'tap');
    ctx.haptics.vibrate(move === 'hit' || move === 'stand' ? 'light' : 'medium');
    if (move === 'double') burst('×2', SUN, ['🪙', '🪙', '✨'], 16);
    if (move === 'split') burst('✂️', '#7dd3fc', ['♠️', '♥️', '♦️', '♣️'], 16);
    // Let the card land before anything else can happen.
    setBusy(true);
    if (move === 'stand') return;
    const at = stage.at;
    ctx.timer.after(620, () => {
      cheerHand(next.seats[at.seat]![at.hand]!, next.limit);
      setBusy(false);
    });
  };

  // A finished hand rests a moment, then play moves on; the dealer opens and draws; then the count.
  useEffect(() => {
    if (!table) return;
    if (stage.kind === 'deal') {
      const n = table.seats.length;
      return ctx.timer.after(900 + (solo ? 500 : n * 160), () => {
        const lucky = table.seats.find((s) => isNatural(s[0]!.cards));
        if (lucky) cheerHand(lucky[0]!, table.limit);
        if (isNatural(table.dealer)) setStage({ kind: 'dealer', open: false });
        else if (lucky) ctx.timer.after(900, () => goOn(table));
        else goOn(table);
      });
    }
    if (stage.kind === 'turn') {
      const { seat, hand } = stage.at;
      if (!table.seats[seat]![hand]!.done) return;
      return ctx.timer.after(isBust(table.seats[seat]![hand]!.cards, table.limit) ? 1650 : 1250, () =>
        goOn(table),
      );
    }
    if (stage.kind === 'dealer') {
      if (!stage.open)
        return ctx.timer.after(650, () => {
          ctx.audio.play('tap');
          setStage({ kind: 'dealer', open: true });
        });
      if (dealerDraws(table))
        return ctx.timer.after(950, () => {
          ctx.audio.play('tap');
          setTable({ ...table, dealer: [...table.dealer, draw()] });
        });
      return ctx.timer.after(1000, () => {
        const gains = table.seats.map((s) => s.reduce((a, x) => a + settle(x, table).gain, 0));
        gains.forEach((g, i) => g && ctx.reportScore(ctx.players[i]!.id, g));
        setTotals((old) => old.map((x, i) => x + gains[i]!));
        blackjacks.current += table.seats
          .flat()
          .filter((x) => settle(x, table).outcome === 'blackjack').length;
        const over = isBust(table.dealer, table.limit);
        const best = Math.max(...gains);
        if (over) {
          burst(t.dealerBust, '#7dffb0', ['💥', '🎉', '🪙'], 30);
          setShake((s) => s + 1);
        } else if (isNatural(table.dealer)) {
          burst(t.dealerNatural, RED, ['♠️', '♣️', '💀']);
          quake(RED);
        } else if (best > 0)
          burst(
            solo ? `+${best}` : t.dealerHas(total(table.dealer, table.limit).value),
            '#7dffb0',
            ['🪙', '⭐', '🎉'],
            26,
          );
        ctx.audio.play(best > 0 ? 'score' : 'miss');
        ctx.haptics.vibrate(best > 0 ? 'success' : 'light');
        setStage({ kind: 'result' });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one step per stage or card
  }, [stage, table]);

  // Quick call: one tick a second, then stand.
  const thinking = stage.kind === 'turn' && !busy && !table!.seats[stage.at.seat]![stage.at.hand]!.done;
  useEffect(() => {
    if (!rush || !thinking) return;
    return ctx.timer.after(1000, () => {
      if (left > 1) {
        if (left <= 4) ctx.audio.play('tick');
        setLeft(left - 1);
      } else {
        burst(t.timeUp, SUN, ['⏰', '💦']);
        ctx.audio.play('miss');
        setTable((tb) => (tb && stage.kind === 'turn' ? play(tb, stage.at, 'stand', draw) : tb));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts on each tick or move
  }, [rush, thinking, left, stage]);

  const nextRound = () => {
    if (!running || stage.kind !== 'result') return;
    ctx.audio.play('tap');
    if (round + 1 >= rounds) {
      ctx.finish(
        buildResult(Object.fromEntries(ctx.players.map((p, i) => [p.id, totals[i]!])), blackjacks.current),
      );
      return;
    }
    setRound(round + 1);
    setLimit(rollLimit());
    setTable(null);
    setStage({ kind: 'bet' });
  };

  if (life.phase === 'ready')
    return (
      <div style={center}>
        <div style={{ display: 'flex' }}>
          <div style={{ transform: 'rotate(-8deg)' }}>
            <CardFace size={86} card={{ rank: 'A', suit: '♠' }} />
          </div>
          <div style={{ transform: 'rotate(8deg)', marginLeft: -18 }}>
            <CardFace size={86} card={{ rank: 'K', suit: '♥' }} />
          </div>
        </div>
        <Title size={22}>{t.howTo}</Title>
        <Note>{t.rules}</Note>
      </div>
    );

  // ---- layout ----
  const wide = w > h * 1.05;
  const fieldW = wide ? w - Math.min(220, w * 0.3) : w;
  // Card size: whatever height is left once the seats, labels and buttons have their share.
  const seatRows = solo ? 0 : wide ? 1 : Math.ceil(ctx.players.length / 4);
  const splits = Math.max(0, ...(table?.seats.map((x) => x.length - 1) ?? [0]));
  const room = h - 24 - 24 - (wide ? 0 : 150) - seatRows * 56 - (splits ? 19 * seatRows : 0) - 14;
  const cw = Math.max(
    30,
    wide
      ? Math.min(fieldW * 0.11, (room - (solo ? 56 : 90)) / 1.4)
      : Math.min(w * 0.18, (room - (solo ? 120 : 134)) / 2.8),
  );
  const small = Math.max(11, Math.min(13, w * 0.034));
  const active = stage.kind === 'turn' ? stage.at : null;
  const open = stage.kind === 'result' || (stage.kind === 'dealer' && stage.open);
  const shownSeat = solo ? 0 : (active?.seat ?? null);
  const result = stage.kind === 'result';

  const cardRow = (cards: BjCard[], id: string, room: number, face: (k: number) => boolean, gap: number) => {
    const step = cards.length < 2 ? 0 : Math.min(cw * 0.62, (room - cw) / (cards.length - 1));
    return (
      <div style={{ position: 'relative', width: cw + step * (cards.length - 1), height: cw * 1.4 }}>
        {cards.map((c, k) => (
          <div
            key={`${round}-${id}-${k}`}
            style={{ position: 'absolute', left: k * step, top: 0, transition: 'left 260ms ease-out' }}
          >
            <FlipCard
              card={c}
              w={cw}
              faceUp={face(k)}
              back={BACK}
              from={[fieldW * 0.4, -60]}
              delay={k < 2 ? gap + k * 260 : 0}
            />
            {c.wild && face(k) && (
              <div
                className="bj-joker"
                style={{
                  ...jokerFace,
                  borderRadius: cw * 0.1,
                  fontSize: cw * 0.5,
                  animationDelay: `${k < 2 ? gap + k * 260 + 520 : 480}ms`,
                }}
              >
                🃏
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const dealerCards = table?.dealer ?? [];
  const dealerFace = (k: number) => open || (k === 0 && !mod('hidden'));
  const seen = dealerCards.filter((_, k) => dealerFace(k));
  const dealerSum = seen.length ? String(total(seen, limit).value) : dealerCards.length ? '?' : '–';
  const dealerOver = open && isBust(dealerCards, limit);

  const sum = (hd: Hand) => {
    const s = total(hd.cards, limit);
    return s.soft && !hd.done && !hd.cards.some((c) => c.wild)
      ? `${s.value - 10} / ${s.value}`
      : `${s.value}`;
  };

  const bigHand = (hd: Hand, k: number, n: number) => {
    const on = !!active && active.hand === k && !hd.done;
    const out = result ? settle(hd, table!) : null;
    const over = isBust(hd.cards, limit) && !busy;
    return (
      <div
        key={k}
        className={over ? 'bj-bust' : on ? 'bj-on' : undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 5,
          padding: '7px 8px',
          borderRadius: 18,
          border: `2px solid ${out ? TONE[out.outcome] : on ? SUN : 'transparent'}`,
          opacity: n > 1 && active && !on ? 0.65 : 1,
          transition: 'opacity 200ms',
          position: 'relative',
        }}
      >
        {cardRow(
          hd.cards,
          `${shownSeat}-${k}-${n}`,
          fieldW / n - 40,
          () => true,
          solo && stage.kind === 'deal' ? 130 : 0,
        )}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span
            key={hd.cards.length}
            className="bj-pop"
            style={{ ...bubble, background: over ? RED : '#fff', color: over ? '#fff' : INK }}
          >
            {stage.kind === 'deal' ? '…' : busy && on ? '…' : sum(hd)}
          </span>
          <span
            key={hd.bet}
            className="bj-pop"
            style={{ ...chip, background: CHIP[hd.doubled ? hd.bet / 2 : hd.bet] }}
          >
            {hd.bet}
          </span>
        </div>
        {out && (
          <div className="bj-stamp" style={{ ...stamp, color: TONE[out.outcome] }}>
            {t.outcome[out.outcome]} {out.gain > 0 ? `+${out.gain}` : out.gain < 0 ? `−${-out.gain}` : ''}
          </div>
        )}
      </div>
    );
  };

  const seatBox = (i: number) => {
    const p = ctx.players[i]!;
    const hands = table!.seats[i]!;
    const on = active?.seat === i;
    const gain = result ? hands.reduce((a, x) => a + settle(x, table!).gain, 0) : null;
    return (
      <div
        key={p.id}
        className={gain !== null && gain > 0 ? 'bj-win' : on ? 'bj-on' : undefined}
        style={{
          ...seat,
          borderColor: on
            ? SUN
            : gain === null
              ? 'rgba(255,255,255,.16)'
              : gain > 0
                ? '#7dffb0'
                : gain < 0
                  ? '#ff7a8a'
                  : '#ddd',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 3, width: '100%', minWidth: 0 }}>
          <Avatar id={p.avatarId} color={p.color.hex} size={18} />
          <span style={{ ...clip, flex: 1, fontSize: 11 }}>{p.name}</span>
        </div>
        {hands.map((hd, k) => {
          const o = result ? settle(hd, table!).outcome : null;
          return (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 3, maxWidth: '100%' }}>
              <span
                style={{
                  ...clip,
                  background: '#fff',
                  borderRadius: 5,
                  padding: '0 3px',
                  fontSize: 12,
                  lineHeight: '17px',
                  fontFamily: DISPLAY,
                }}
              >
                {hd.cards.map((c, n) => (
                  <span
                    key={n}
                    className="bj-pop"
                    style={{
                      display: 'inline-block',
                      marginRight: 2,
                      color: c.wild ? '#7c3aed' : isRed(c) ? RED : INK,
                      animationDelay:
                        stage.kind === 'deal' ? `${(n * ctx.players.length + i) * 80}ms` : undefined,
                    }}
                  >
                    {c.wild ? '★' : c.rank}
                  </span>
                ))}
              </span>
              <b
                style={{
                  fontFamily: DISPLAY,
                  fontSize: 13,
                  color: o ? TONE[o] : isBust(hd.cards, limit) ? '#ff9aa8' : '#fff',
                }}
              >
                {stage.kind === 'deal'
                  ? ''
                  : isNatural(hd.cards) && !hd.split
                    ? 'BJ'
                    : total(hd.cards, limit).value}
              </b>
            </div>
          );
        })}
        {gain !== null && (
          <div
            className="bj-pop"
            style={{
              fontFamily: DISPLAY,
              fontSize: 13,
              color: gain > 0 ? '#7dffb0' : gain < 0 ? '#ff9aa8' : '#fff',
            }}
          >
            {gain > 0 ? `+${gain}` : gain < 0 ? `−${-gain}` : t.outcome.push}
          </div>
        )}
      </div>
    );
  };

  const betPicker = (i: number, big: boolean) => (
    <div style={{ display: 'flex', gap: big ? 14 : 6 }}>
      {STAKES.map((n) => {
        const on = bets[i] === n;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            aria-label={`${ctx.players[i]!.name}: ${t.bet(n)}`}
            onClick={() => setBet(i, n)}
            className={on ? 'bj-chip-on' : undefined}
            style={{
              ...chip,
              width: big ? 74 : 36,
              height: big ? 74 : 36,
              fontSize: big ? 25 : 14,
              background: CHIP[n],
              opacity: on ? 1 : 0.5,
              transform: on ? 'scale(1.08)' : 'scale(.92)',
              outline: on ? `3px solid ${SUN}` : 'none',
              cursor: 'pointer',
              transition: 'transform 140ms, opacity 140ms',
            }}
          >
            {n}
          </button>
        );
      })}
    </div>
  );

  const middle = (() => {
    if (stage.kind === 'bet')
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            maxHeight: '100%',
            minHeight: 0,
          }}
        >
          <div style={{ fontFamily: DISPLAY, fontSize: 19 }}>{t.chooseBet}</div>
          {solo ? (
            betPicker(0, true)
          ) : (
            <div
              style={{
                display: 'grid',
                gap: 5,
                width: '100%',
                gridTemplateColumns:
                  wide && ctx.players.length > 3 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
                maxWidth: wide ? 640 : 380,
                overflowY: 'auto',
                padding: '8px 4px',
                boxSizing: 'border-box',
              }}
            >
              {ctx.players.map((p, i) => (
                <div key={p.id} style={betRow}>
                  <Avatar id={p.avatarId} color={p.color.hex} size={26} />
                  <span style={{ ...clip, flex: 1, fontSize: 14 }}>{p.name}</span>
                  {!wide && <b style={{ fontFamily: DISPLAY, fontSize: 14, color: SUN }}>{totals[i]}</b>}
                  {betPicker(i, false)}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    if (shownSeat !== null) {
      const hands = table!.seats[shownSeat]!;
      return (
        <div
          key={shownSeat}
          className="bj-seat-in"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}
        >
          {!solo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: DISPLAY, fontSize: 18 }}>
              <Avatar
                id={ctx.players[shownSeat]!.avatarId}
                color={ctx.players[shownSeat]!.color.hex}
                size={28}
              />
              {t.turn(ctx.players[shownSeat]!.name)}
            </div>
          )}
          <div style={{ display: 'flex', gap: 4 }}>{hands.map((x, k) => bigHand(x, k, hands.length))}</div>
        </div>
      );
    }
    return (
      <div
        key={stage.kind}
        className="bj-pop"
        style={{ fontFamily: DISPLAY, fontSize: 24, color: dealerOver ? '#7dffb0' : '#fff' }}
      >
        {stage.kind === 'deal'
          ? t.dealing
          : !result
            ? t.dealerTurn
            : dealerOver
              ? t.dealerBust
              : isNatural(dealerCards)
                ? t.dealerNatural
                : t.dealerHas(total(dealerCards, limit).value)}
      </div>
    );
  })();

  const moveBtn = (move: Move, bg: string, color: string) => {
    const ok = !!table && !!active && !busy && canMove(table, active, move);
    return (
      <button
        type="button"
        onClick={() => act(move)}
        disabled={!ok}
        style={{
          ...btn(ok ? bg : '#3f4a45', ok ? color : '#9aa7a0'),
          padding: '6px 4px',
          borderRadius: 14,
          boxShadow: `0 3px 0 ${INK}`,
          lineHeight: 1.15,
        }}
      >
        <div style={{ fontSize: 19 }}>{t[move]}</div>
        <div style={{ fontSize: 11, fontFamily: 'Kanit, sans-serif' }}>{t[`${move}Sub`]}</div>
      </button>
    );
  };

  return (
    <div
      ref={setBox}
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background: 'radial-gradient(ellipse at 50% 30%, #1f8a57 0%, #11603b 55%, #083822 100%)',
        fontFamily: 'Kanit, sans-serif',
        color: '#fff',
        userSelect: 'none',
        boxShadow: 'inset 0 0 0 6px #5b3a1e',
      }}
    >
      <style>{CARD_CSS + CSS}</style>
      <div
        className={shake ? (shake % 2 ? 'bj-shake' : 'bj-shake2') : undefined}
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: wide ? 'row' : 'column',
          padding: 12,
          gap: 6,
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              width: '100%',
              fontSize: small,
              color: '#d1fae5',
            }}
          >
            <span>{t.round(round + 1, rounds)}</span>
            {shuffled && stage.kind === 'deal' && <span className="bj-pop">🔀 {t.shuffled}</span>}
            {mod('limit') && (
              <b
                key={round}
                className="bj-limit"
                style={{
                  fontFamily: DISPLAY,
                  fontSize: 16,
                  color: INK,
                  background: SUN,
                  borderRadius: 99,
                  padding: '0 12px',
                }}
              >
                {t.limit(limit)}
              </b>
            )}
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 0,
              width: '100%',
              display: 'flex',
              flexDirection: wide && stage.kind !== 'bet' ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'space-evenly',
              gap: 4,
            }}
          >
            {!(wide && stage.kind === 'bet') && !(stage.kind === 'bet' && ctx.players.length > 5) && (
              <div
                className={dealerOver ? 'bj-bust' : undefined}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: DISPLAY, fontSize: 15 }}
                >
                  <Avatar id="robot" color="#d9a441" size={28} />
                  {t.dealer}
                  <span
                    key={dealerSum}
                    className="bj-pop"
                    style={{
                      ...bubble,
                      background: dealerOver ? RED : '#fff',
                      color: dealerOver ? '#fff' : INK,
                    }}
                  >
                    {stage.kind === 'deal' ? '…' : dealerSum}
                  </span>
                </div>
                {dealerCards.length ? (
                  cardRow(dealerCards, 'd', wide ? fieldW * 0.42 : fieldW - 60, dealerFace, 260)
                ) : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    {[0, 1].map((k) => (
                      <div
                        key={k}
                        style={{
                          width: cw,
                          height: cw * 1.4,
                          borderRadius: 8,
                          border: '2px dashed rgba(255,255,255,.3)',
                          boxSizing: 'border-box',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
            {!wide && h > 520 && ctx.players.length < 4 && (
              <div style={{ fontSize: 12, color: '#fde68a', textAlign: 'center' }}>{t.felt(limit - 4)}</div>
            )}
            <div
              style={{
                minHeight: stage.kind === 'bet' ? 0 : solo ? cw * 1.4 + 60 : 40,
                display: 'grid',
                placeItems: 'center',
                width: wide && stage.kind !== 'bet' ? 'auto' : '100%',
              }}
            >
              {middle}
            </div>
          </div>

          {!solo && table && stage.kind !== 'bet' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${wide ? ctx.players.length : Math.min(4, ctx.players.length)}, minmax(0, 1fr))`,
                gap: 5,
                width: '100%',
              }}
            >
              {ctx.players.map((_, i) => seatBox(i))}
            </div>
          )}
        </div>

        <div style={{ ...panel, ...(wide ? { width: Math.min(208, w * 0.28) } : { minHeight: 122 }) }}>
          {rush && stage.kind === 'turn' && (
            <div
              style={{
                width: '100%',
                height: 9,
                borderRadius: 9,
                background: 'rgba(255,255,255,.2)',
                overflow: 'hidden',
                flex: 'none',
              }}
            >
              <div
                style={{
                  height: '100%',
                  borderRadius: 9,
                  width: `${(left / RUSH_S) * 100}%`,
                  background: left <= 3 ? RED : SUN,
                  transition: 'width 950ms linear, background 200ms',
                }}
              />
            </div>
          )}
          {stage.kind === 'bet' ? (
            <MainBtn label={t.deal} onClick={start} />
          ) : result ? (
            <MainBtn label={round + 1 >= rounds ? t.finish : t.next} onClick={nextRound} />
          ) : stage.kind === 'turn' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: '100%' }}>
              {moveBtn('hit', GREEN, INK)}
              {moveBtn('stand', PINK, INK)}
              {moveBtn('double', SUN, INK)}
              {moveBtn('split', '#7dd3fc', INK)}
            </div>
          ) : (
            <div style={{ fontFamily: DISPLAY, fontSize: 17, color: '#d1fae5' }}>
              {stage.kind === 'deal' ? t.dealing : t.dealerTurn}
            </div>
          )}
        </div>
      </div>

      {flash.n > 0 && (
        <div
          key={flash.n}
          className="bj-flash"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: flash.color }}
        />
      )}
      {bursts.map((b) => (
        <div
          key={b.id}
          style={{ position: 'absolute', left: fieldW / 2, top: '46%', zIndex: 9, pointerEvents: 'none' }}
        >
          <div className="bj-ring" style={{ borderColor: b.color }} />
          {b.bits.map((x, i) => (
            <span
              key={i}
              className="bj-bit"
              style={{
                ['--x' as string]: `${x.x}px`,
                ['--y' as string]: `${x.y}px`,
                ['--r' as string]: `${x.r}deg`,
                animationDelay: `${x.d}ms`,
              }}
            >
              {x.s}
            </span>
          ))}
          <div className="bj-word" style={{ color: b.color, fontSize: Math.min(46, w * 0.115) }}>
            {b.text}
          </div>
        </div>
      ))}
    </div>
  );
}

function MainBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bj-pulse"
      style={{ ...btn(SUN, INK), fontSize: 21, padding: '12px 34px' }}
    >
      {label}
    </button>
  );
}

const clip: CSSProperties = {
  minWidth: 0,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};
const bubble: CSSProperties = {
  minWidth: 32,
  height: 30,
  padding: '0 8px',
  boxSizing: 'border-box',
  borderRadius: 99,
  display: 'inline-grid',
  placeItems: 'center',
  fontFamily: DISPLAY,
  fontSize: 18,
  boxShadow: '0 3px 8px rgba(0,0,0,.35)',
};
const chip: CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: '50%',
  border: '4px dashed #fff',
  boxSizing: 'border-box',
  color: '#fff',
  display: 'inline-grid',
  placeItems: 'center',
  padding: 0,
  fontFamily: DISPLAY,
  fontSize: 12,
  boxShadow: '0 3px 0 rgba(0,0,0,.4)',
};
const stamp: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '34%',
  fontFamily: DISPLAY,
  fontSize: 23,
  whiteSpace: 'nowrap',
  background: 'rgba(12,20,16,.88)',
  border: '3px solid currentColor',
  borderRadius: 14,
  padding: '2px 14px',
};
const seat: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 2,
  padding: '4px 5px',
  borderRadius: 12,
  border: '2px solid',
  background: 'rgba(0,0,0,.32)',
  minWidth: 0,
};
const betRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 7,
  background: 'rgba(0,0,0,.3)',
  borderRadius: 14,
  padding: '3px 10px',
  minWidth: 0,
};
const panel: CSSProperties = {
  flex: 'none',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 7,
  padding: 9,
  boxSizing: 'border-box',
  borderRadius: 18,
  background: 'rgba(4,20,12,.62)',
};
const jokerFace: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  background: 'linear-gradient(135deg, #fde68a, #f9a8d4 50%, #a5b4fc)',
  border: `2px solid ${INK}`,
  boxSizing: 'border-box',
};

const CSS = `
@keyframes bj-pop { 0% { transform: scale(.3); opacity: 0 } 65% { transform: scale(1.2); opacity: 1 } 100% { transform: scale(1) } }
.bj-pop { animation: bj-pop 340ms ease-out both }
.bj-limit { animation: bj-pop 620ms cubic-bezier(.3,1.8,.5,1) both }
@keyframes bj-joker { 0% { transform: rotateY(90deg) scale(1.3); opacity: 0 } 100% { transform: none; opacity: 1 } }
.bj-joker { animation: bj-joker 320ms ease-out both }
@keyframes bj-seat { from { transform: translateX(60px); opacity: 0 } to { transform: none; opacity: 1 } }
.bj-seat-in { animation: bj-seat 320ms cubic-bezier(.2,.9,.3,1.1) both }
@keyframes bj-on { 0%, 100% { box-shadow: 0 0 0 0 rgba(255,201,60,.1) } 50% { box-shadow: 0 0 16px 3px rgba(255,201,60,.6) } }
.bj-on { animation: bj-on 1.1s ease-in-out infinite }
@keyframes bj-win { 0%, 100% { transform: none } 50% { transform: translateY(-5px); box-shadow: 0 0 16px 2px rgba(125,255,176,.6) } }
.bj-win { animation: bj-win 640ms ease-in-out 4 }
@keyframes bj-bust { 0% { transform: rotate(0) } 20% { transform: rotate(-5deg) } 45% { transform: rotate(4deg) } 100% { transform: rotate(-2deg) translateY(4px); filter: grayscale(.6) brightness(.8) } }
.bj-bust { animation: bj-bust 480ms ease-out both }
@keyframes bj-stamp { 0% { transform: translate(-50%,-50%) scale(2.6) rotate(-20deg); opacity: 0 } 60% { transform: translate(-50%,-50%) scale(.92) rotate(-7deg); opacity: 1 } 100% { transform: translate(-50%,-50%) rotate(-7deg) } }
.bj-stamp { animation: bj-stamp 380ms ease-in both }
@keyframes bj-chip { 0% { translate: 0 -16px } 60% { translate: 0 3px } 100% { translate: 0 0 } }
.bj-chip-on { animation: bj-chip 260ms ease-in both }
@keyframes bj-pulse { 0%, 100% { transform: none } 50% { transform: scale(1.05) } }
.bj-pulse { animation: bj-pulse 1.1s ease-in-out infinite }
@keyframes bj-flash { from { opacity: .5 } to { opacity: 0 } }
.bj-flash { animation: bj-flash 460ms ease-out both }
@keyframes bj-shake { 0%, 100% { transform: none } 15% { transform: translate(-9px, 4px) } 35% { transform: translate(8px, -5px) } 55% { transform: translate(-5px, 3px) } 75% { transform: translate(4px, -2px) } }
@keyframes bj-shake2 { 0%, 100% { transform: none } 15% { transform: translate(9px, 4px) } 35% { transform: translate(-8px, -5px) } 55% { transform: translate(5px, 3px) } 75% { transform: translate(-4px, -2px) } }
.bj-shake { animation: bj-shake 420ms ease-out }
.bj-shake2 { animation: bj-shake2 420ms ease-out }
@keyframes bj-bit { 0% { transform: translate(-50%,-50%) scale(.3); opacity: 1 } 70% { opacity: 1 } 100% { transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + 40px)) rotate(var(--r)) scale(1.1); opacity: 0 } }
.bj-bit { position: absolute; font-size: 22px; animation: bj-bit 1000ms cubic-bezier(.1,.7,.4,1) both }
@keyframes bj-ring { from { transform: translate(-50%,-50%) scale(.2); opacity: 1 } to { transform: translate(-50%,-50%) scale(2.4); opacity: 0 } }
.bj-ring { position: absolute; width: 130px; height: 130px; border: 8px solid; border-radius: 50%; animation: bj-ring 620ms ease-out both }
@keyframes bj-word { 0% { transform: translate(-50%,-50%) scale(.2) rotate(-14deg); opacity: 0 } 18% { transform: translate(-50%,-50%) scale(1.25) rotate(-5deg); opacity: 1 } 30%, 75% { transform: translate(-50%,-50%) rotate(-5deg); opacity: 1 } 100% { transform: translate(-50%,-90%) rotate(-5deg); opacity: 0 } }
.bj-word { position: absolute; font-family: ${DISPLAY}; font-weight: 700; white-space: nowrap; -webkit-text-stroke: 7px ${INK}; paint-order: stroke fill; animation: bj-word 1300ms ease-out both }
`;
