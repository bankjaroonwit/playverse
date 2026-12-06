import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import type { Card } from '../_shared/cards';
import {
  DealerDisc,
  Felt,
  HandoffVeil,
  SeatBadge,
  TABLE_CSS,
  THEMES,
  panelStyle,
  seatPosition,
  slotsWithOpposite,
  tableButton,
  tableGeometry,
  useBoxSize,
} from '../_shared/cardTable';
import { CardFace } from '../_shared/CardFace';
import type { GameAppProps } from '../_shared/react';
import { CARD_CSS, FlipCard } from '../_shared/tableCards';
import { DISPLAY, INK, Note, PINK, SUN, Title, center } from '../_shared/ui';
import {
  botDealerDraws,
  buildResult,
  canDraw,
  dealerSeat,
  evaluate,
  newDeck,
  roundPayouts,
  totalRounds,
  type Hand,
} from './logic';
import { TEXT } from './text';

/** Hand key of the app when it deals (never a player id). */
const APP = '__app_dealer';
const THEME = THEMES.pokDeng;

type Stage =
  | { kind: 'dealerHandoff' }
  | { kind: 'dealerPeek' }
  | { kind: 'playerHandoff'; i: number }
  | { kind: 'player'; i: number; done: boolean }
  | { kind: 'dealerTurnHandoff' }
  | { kind: 'dealerTurn'; done: boolean }
  | { kind: 'appDealer' }
  | {
      kind: 'showdown';
      payouts: Record<string, number>;
      dealerPok: boolean;
      dealerDrew: boolean | null;
    };

interface Seat {
  id: string;
  name: string;
  avatarId: string;
  color: string;
}

export function PokDeng({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const solo = n === 1;
  const rotate = !solo && ctx.settings.dealer === 'rotate';
  const total = totalRounds(Number(ctx.settings.rounds ?? '10'), n, rotate);
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<Stage | null>(null);
  // The ref is read by handlers and timers; the state copy is what the screen shows.
  const handsRef = useRef<Record<string, Card[]>>({});
  const [hands, setHandsState] = useState<Record<string, Card[]>>({});
  const setHands = (h: Record<string, Card[]>) => {
    handsRef.current = h;
    setHandsState(h);
  };
  const deck = useRef<Card[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  /** Who is holding the phone (sits at the bottom of the table). */
  const [holder, setHolder] = useState<string>(ctx.players[0]!.id);
  const [peek, setPeek] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [setBox, size] = useBoxSize();

  const seat = dealerSeat(round, n, rotate);
  const dealer: SessionPlayer | null = seat === null ? null : ctx.players[seat]!;
  const dealerId = dealer?.id ?? APP;
  /** Players against the dealer, starting from the dealer's left. */
  const punters =
    seat === null ? ctx.players : Array.from({ length: n - 1 }, (_, k) => ctx.players[(seat + 1 + k) % n]!);

  const hudTurn = (id: string) => {
    const idx = ctx.players.findIndex((p) => p.id === id);
    if (idx < 0) return;
    ctx.turns.reset();
    for (let k = 0; k < idx; k++) ctx.turns.next();
  };

  const drawFor = (id: string) => {
    const h = handsRef.current;
    setHands({ ...h, [id]: [...h[id]!, deck.current.pop()!] });
    ctx.audio.play('tap');
  };

  /** Settle the round; `dId` is passed in because a fresh deal has not re-rendered yet. */
  const showdown = (dealerPok: boolean, dealerDrew: boolean | null, dId = dealerId) => {
    const payouts = roundPayouts(handsRef.current, dId);
    const next = { ...totalsRef.current };
    for (const [id, v] of Object.entries(payouts)) {
      if (id === APP) continue;
      next[id] = (next[id] ?? 0) + v;
      if (v) ctx.reportScore(id, v);
    }
    totalsRef.current = next;
    setTotals(next);
    setPeek(false);
    ctx.audio.play('score');
    setStage({ kind: 'showdown', payouts, dealerPok, dealerDrew });
  };

  const deal = (r: number) => {
    const s = dealerSeat(r, n, rotate);
    const dId = s === null ? APP : ctx.players[s]!.id;
    const d = newDeck(ctx.rng);
    const h: Record<string, Card[]> = {};
    for (const id of [...ctx.players.map((p) => p.id), ...(s === null ? [APP] : [])]) h[id] = [];
    for (let k = 0; k < 2; k++) for (const id of Object.keys(h)) h[id]!.push(d.pop()!);
    setHands(h);
    deck.current = d;
    setRound(r);
    setPeek(false);
    ctx.audio.play('go');
    if (s !== null) {
      setStage({ kind: 'dealerHandoff' });
      return;
    }
    if (evaluate(h[dId]!).kind === 'pok') {
      showdown(true, null, dId);
      return;
    }
    // Solo: nobody to hide the cards from.
    setStage(solo ? { kind: 'player', i: 0, done: false } : { kind: 'playerHandoff', i: 0 });
  };

  // First deal when the game starts.
  useEffect(() => {
    if (!started || stage !== null) return;
    return ctx.timer.after(0, () => deal(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on start
  }, [started]);

  // The app as dealer takes a moment, then draws or stays.
  useEffect(() => {
    if (stage?.kind !== 'appDealer') return;
    return ctx.timer.after(1200, () => {
      const drew = botDealerDraws(handsRef.current[APP]!, ctx.rng);
      if (drew) drawFor(APP);
      ctx.timer.after(drew ? 700 : 0, () => showdown(false, drew));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per dealer turn
  }, [stage]);

  /** Who the phone goes to at a hand-over stage, and what comes after. */
  const handoffTarget = (s: Stage | null): [SessionPlayer, Stage] | null => {
    if (!s) return null;
    if (s.kind === 'dealerHandoff' && dealer) return [dealer, { kind: 'dealerPeek' }];
    if (s.kind === 'playerHandoff') return [punters[s.i]!, { kind: 'player', i: s.i, done: false }];
    if (s.kind === 'dealerTurnHandoff' && dealer) return [dealer, { kind: 'dealerTurn', done: false }];
    return null;
  };

  const takePhone = () => {
    const target = handoffTarget(stage);
    if (!target || leaving || !running) return;
    const [p, then] = target;
    ctx.audio.play('handoff');
    setLeaving(true);
    ctx.timer.after(240, () => {
      setHolder(p.id);
      hudTurn(p.id);
      setPeek(false);
      setLeaving(false);
      setStage(then);
    });
  };

  const afterPlayers = () => setStage(dealer ? { kind: 'dealerTurnHandoff' } : { kind: 'appDealer' });

  const nextRound = () => {
    if (round + 1 >= total) {
      ctx.finish(buildResult(totalsRef.current));
      return;
    }
    deal(round + 1);
  };

  if (!started || !stage) {
    return (
      <div style={center}>
        <div style={{ display: 'flex', gap: 8 }}>
          <CardFace size={90} card={{ rank: '4', suit: '♥' }} />
          <CardFace size={90} card={{ rank: '5', suit: '♥' }} />
        </div>
        <Title size={22}>{t.howTo}</Title>
        <Note>{t.rules}</Note>
      </div>
    );
  }

  // ---- who sits where ----
  const appSeat: Seat = { id: APP, name: t.appDealer, avatarId: 'robot', color: '#d9a441' };
  const people: Seat[] = [
    ...(dealer ? [] : [appSeat]),
    ...ctx.players.map((p) => ({ id: p.id, name: p.name, avatarId: p.avatarId, color: p.color.hex })),
  ];
  const viewerIdx = Math.max(
    0,
    people.findIndex((p) => p.id === holder),
  );
  const g = tableGeometry(size.w, size.h, { portrait: 140, landscape: 180 });
  // The dealer sits straight across from whoever holds the phone.
  const slots = slotsWithOpposite(
    people.length,
    viewerIdx,
    people.findIndex((p) => p.id === dealerId),
  );
  const mini = g.card * 0.66;
  const big = g.card * (g.landscape ? 1.05 : 1.12);

  /** Whose private cards are in play right now (the phone holder in their own stage). */
  const ownStage =
    stage.kind === 'dealerPeek' || stage.kind === 'dealerTurn'
      ? dealerId
      : stage.kind === 'player'
        ? punters[stage.i]!.id
        : null;
  const showdownStage = stage.kind === 'showdown' ? stage : null;
  const myCards = hands[holder] ?? [];
  const canPeek = ownStage === holder;
  const myUp = !!showdownStage || (canPeek && (solo || peek));
  const myHand = myCards.length ? evaluate(myCards) : null;

  const handLabel = (h: Hand) => `${t.handName(h)}${h.deng > 1 ? ` · ${t.deng(h.deng)}` : ''}`;

  const seatView = (s: Seat, i: number) => {
    const [x, y] = seatPosition(g, i, people.length, viewerIdx, mini * 1.15, slots[i]);
    const isViewer = s.id === holder;
    const cards = hands[s.id] ?? [];
    const isDealer = s.id === dealerId;
    const active =
      (ownStage === s.id && stage.kind !== 'showdown') || (stage.kind === 'appDealer' && s.id === APP);
    const pay = showdownStage?.payouts[s.id];
    const hand = cards.length ? evaluate(cards) : null;
    return (
      <div
        key={s.id}
        className="ct-seat"
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          zIndex: isViewer ? 3 : 2,
        }}
      >
        {!isViewer && cards.length > 0 && (
          <div style={{ display: 'flex', marginBottom: -g.avatar * 0.25, zIndex: 1 }}>
            {cards.map((c, k) => (
              <div
                key={`${round}-${k}`}
                style={{ transform: `rotate(${(k - (cards.length - 1) / 2) * 9}deg)`, margin: '0 -3px' }}
              >
                <FlipCard
                  card={c}
                  w={mini}
                  faceUp={!!showdownStage}
                  delay={k * 90}
                  back={THEME.back}
                  from={k === 2 ? [0, -g.ry * 0.6] : undefined}
                />
              </div>
            ))}
          </div>
        )}
        <SeatBadge
          name={s.name}
          avatarId={s.avatarId}
          color={s.color}
          size={g.avatar}
          ring={
            pay !== undefined && pay > 0
              ? 'linear-gradient(135deg, #ffe680, #ffb300)'
              : active
                ? SUN
                : isDealer
                  ? '#d9a441'
                  : '#2a2a3a'
          }
          pulse={active}
          sub={s.id === APP ? t.dealerTag : `${totals[s.id] ?? 0}`}
          subColor={s.id === APP ? '#ffd27a' : '#7cc8ff'}
          corner={isDealer ? <DealerDisc size={g.avatar * 0.36} label={t.dealerShort} /> : undefined}
        />
        {showdownStage && hand && (
          <div
            className="ct-pop"
            style={{ ...handTag, background: hand.kind === 'points' ? 'rgba(0,0,0,.6)' : PINK }}
          >
            {handLabel(hand)}
          </div>
        )}
        {pay !== undefined && s.id !== dealerId && (
          <div
            className="ct-pop"
            style={{
              ...payTag,
              color: pay > 0 ? '#7dffb0' : pay < 0 ? '#ff8a9a' : '#ddd',
              animationDelay: '500ms',
            }}
          >
            {pay > 0 ? t.win(pay) : pay < 0 ? t.lose(Math.abs(pay)) : t.tie}
          </div>
        )}
        {stage.kind === 'appDealer' && s.id === APP && (
          <div className="ct-bubble" style={bubble}>
            {t.dealerThinking}
          </div>
        )}
      </div>
    );
  };

  // ---- the phone holder's own cards, big, hold to peek ----
  const [vx, vy] = seatPosition(g, viewerIdx, people.length, viewerIdx, mini * 1.15, 0);
  const bigCards = myCards.length > 0 && (
    <div
      role="button"
      aria-label={t.holdToPeek}
      tabIndex={0}
      onPointerDown={() => canPeek && setPeek(true)}
      onPointerUp={() => setPeek(false)}
      onPointerLeave={() => setPeek(false)}
      onPointerCancel={() => setPeek(false)}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'absolute',
        left: vx + g.avatar * 0.55,
        top: vy - big * 0.8,
        display: 'flex',
        touchAction: 'none',
        cursor: canPeek ? 'pointer' : 'default',
        zIndex: 4,
      }}
    >
      {myCards.map((c, k) => (
        <div
          key={`${round}-${holder}-${k}`}
          style={{ transform: `rotate(${(k - (myCards.length - 1) / 2) * 7}deg)`, margin: '0 2px' }}
        >
          <FlipCard
            card={c}
            w={big}
            faceUp={myUp}
            back={THEME.back}
            from={k === 2 ? [0, -g.ry * 0.7] : undefined}
          />
        </div>
      ))}
      {canPeek && !myUp && <div style={peekHint}>{t.holdToPeek}</div>}
      {myUp && myHand && !showdownStage && (
        <div style={{ ...peekHint, background: PINK }}>{handLabel(myHand)}</div>
      )}
    </div>
  );

  // ---- action panel ----
  const status = (text: string) => (
    <div style={{ fontFamily: DISPLAY, fontSize: 15, textAlign: 'center', color: '#f1e3d0' }}>{text}</div>
  );
  const panel = (() => {
    switch (stage.kind) {
      case 'dealerHandoff':
      case 'playerHandoff':
      case 'dealerTurnHandoff':
        return status(t.passing);
      case 'dealerPeek': {
        const pok = evaluate(hands[dealerId]!).kind === 'pok';
        return (
          <>
            {status(pok ? t.dealerPok : t.dealerCards)}
            {pok ? (
              <ActButton label={t.revealPok} onClick={() => running && showdown(true, null)} />
            ) : (
              <ActButton
                label={t.hideAndPass}
                onClick={() => running && setStage({ kind: 'playerHandoff', i: 0 })}
                bg="#3a3a4f"
              />
            )}
          </>
        );
      }
      case 'player': {
        const p = punters[stage.i]!;
        const cards = hands[p.id]!;
        const last = stage.i + 1 >= punters.length;
        const pass = () => {
          if (!running) return;
          setPeek(false);
          if (last) afterPlayers();
          else setStage({ kind: 'playerHandoff', i: stage.i + 1 });
        };
        if (canDraw(cards) && !stage.done)
          return (
            <>
              {status(t.yourTurn(p.name))}
              <DrawStay
                draw={t.draw}
                stay={t.stay}
                onDraw={() => {
                  if (!running) return;
                  drawFor(p.id);
                  setStage({ ...stage, done: true });
                }}
                onStay={() => running && setStage({ ...stage, done: true })}
              />
            </>
          );
        return (
          <>
            {status(evaluate(cards).kind === 'pok' ? t.pokNoDraw : t.yourTurn(p.name))}
            <ActButton
              label={solo ? t.reveal : last && !dealer ? t.hide : t.hideAndPass}
              onClick={pass}
              bg={solo ? PINK : '#3a3a4f'}
            />
          </>
        );
      }
      case 'dealerTurn': {
        const cards = hands[dealerId]!;
        if (canDraw(cards) && !stage.done)
          return (
            <>
              {status(t.dealerCards)}
              <DrawStay
                draw={t.draw}
                stay={t.stay}
                onDraw={() => {
                  if (!running) return;
                  drawFor(dealerId);
                  setStage({ ...stage, done: true });
                }}
                onStay={() => running && setStage({ ...stage, done: true })}
              />
            </>
          );
        return (
          <>
            {status(t.dealerCards)}
            <ActButton label={t.reveal} onClick={() => running && showdown(false, cards.length === 3)} />
          </>
        );
      }
      case 'appDealer':
        return status(t.dealerThinking);
      case 'showdown': {
        const dealerNet = stage.payouts[dealerId] ?? 0;
        const line = stage.dealerPok
          ? t.dealerPok
          : dealer
            ? t.dealerNet(dealerNet)
            : stage.dealerDrew === null
              ? ''
              : stage.dealerDrew
                ? t.dealerDrew
                : t.dealerStayed;
        return (
          <>
            {line && status(line)}
            <ActButton
              label={round + 1 >= total ? t.finish : t.next}
              onClick={() => running && nextRound()}
            />
          </>
        );
      }
    }
  })();

  const handoff = handoffTarget(stage);

  return (
    <div
      ref={setBox}
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background: THEME.bg,
        fontFamily: 'Kanit, sans-serif',
        color: '#fff',
        userSelect: 'none',
      }}
    >
      <style>{TABLE_CSS + CARD_CSS}</style>
      <Felt g={g} theme={THEME} />
      <div
        style={{ position: 'absolute', left: 10, top: 8, fontSize: 11.5, color: '#e9c9a8', lineHeight: 1.35 }}
      >
        <div>{t.round(round + 1, total)}</div>
        <div>{t.dealerIs(dealer?.name ?? t.appDealer)}</div>
      </div>
      {/* Printed on the felt, like a real Pok Deng mat. */}
      <div
        style={{
          position: 'absolute',
          left: g.cx,
          top: g.cy,
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: 'rgba(255, 220, 140, .55)',
          fontFamily: DISPLAY,
          pointerEvents: 'none',
        }}
      >
        <div style={{ fontSize: g.card * 0.55, letterSpacing: 2 }}>ป๊อกเด้ง</div>
        <div style={{ fontSize: Math.max(10, g.card * 0.2) }}>{t.matLine}</div>
      </div>

      {people.map((s, i) => seatView(s, i))}
      {bigCards}

      <div style={panelStyle(g)}>
        {panel}
        {showdownStage && !solo && (
          <div style={{ fontSize: 11.5, color: '#cfc3b0' }}>
            {ctx.players.map((p) => `${p.name} ${totals[p.id] ?? 0}`).join(' · ')}
          </div>
        )}
      </div>

      {handoff && (
        <HandoffVeil
          player={{ name: handoff[0].name, avatarId: handoff[0].avatarId, color: handoff[0].color.hex }}
          title={t.passTo}
          message={t.secret}
          ready={t.ready}
          leaving={leaving}
          onReady={takePhone}
        />
      )}
    </div>
  );
}

function ActButton({
  label,
  onClick,
  bg = PINK,
  color = '#fff',
}: {
  label: string;
  onClick: () => void;
  bg?: string;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ ...tableButton(bg, color), fontSize: 17, padding: '10px 22px' }}
    >
      {label}
    </button>
  );
}

function DrawStay({
  draw,
  stay,
  onDraw,
  onStay,
}: {
  draw: string;
  stay: string;
  onDraw: () => void;
  onStay: () => void;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: '100%' }}>
      <button type="button" onClick={onDraw} style={{ ...tableButton(SUN, INK), fontSize: 19 }}>
        {draw}
      </button>
      <button type="button" onClick={onStay} style={{ ...tableButton('#3a3a4f', '#fff'), fontSize: 19 }}>
        {stay}
      </button>
    </div>
  );
}

const handTag: CSSProperties = {
  position: 'relative',
  left: '50%',
  transform: 'translateX(-50%)',
  marginTop: 3,
  padding: '1px 9px',
  borderRadius: 999,
  fontFamily: DISPLAY,
  fontSize: 12,
  color: '#fff',
  whiteSpace: 'nowrap',
  width: 'max-content',
};

const payTag: CSSProperties = {
  position: 'relative',
  left: '50%',
  transform: 'translateX(-50%)',
  marginTop: 2,
  fontFamily: DISPLAY,
  fontSize: 15,
  textShadow: '0 2px 4px rgba(0,0,0,.6)',
  whiteSpace: 'nowrap',
  width: 'max-content',
};

const bubble: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: -16,
  transform: 'translateX(-50%)',
  background: '#fff',
  color: INK,
  fontSize: 11,
  fontFamily: DISPLAY,
  padding: '1px 8px',
  borderRadius: 999,
  whiteSpace: 'nowrap',
  boxShadow: '0 2px 6px rgba(0,0,0,.35)',
  zIndex: 4,
};

const peekHint: CSSProperties = {
  position: 'absolute',
  left: '50%',
  bottom: -20,
  transform: 'translateX(-50%)',
  fontSize: 11.5,
  whiteSpace: 'nowrap',
  background: 'rgba(0,0,0,.65)',
  borderRadius: 999,
  padding: '1px 9px',
  color: '#fff',
  fontFamily: DISPLAY,
};
