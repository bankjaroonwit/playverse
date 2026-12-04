import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import { isRed, type Card } from '../_shared/cards';
import { CardFace } from '../_shared/CardFace';
import type { GameAppProps } from '../_shared/react';
import {
  DISPLAY,
  GREEN,
  INK,
  Note,
  PINK,
  PlayerTag,
  ScoreStrip,
  SOFT,
  Title,
  btn,
  center,
} from '../_shared/ui';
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
import { TEXT, type PokText } from './text';

/** Hand key of the app when it deals (never a player id). */
const APP = '__app_dealer';
const BACK = '🎴';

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

  const seat = dealerSeat(round, n, rotate);
  const dealer: SessionPlayer | null = seat === null ? null : ctx.players[seat]!;
  const dealerId = dealer?.id ?? APP;
  /** Players against the dealer, starting from the dealer's left. */
  const punters =
    seat === null ? ctx.players : Array.from({ length: n - 1 }, (_, k) => ctx.players[(seat + 1 + k) % n]!);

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

  // Pass the phone: to the dealer to peek, to each player, then back to the dealer.
  useEffect(() => {
    if (!stage) return;
    let target: SessionPlayer | null = null;
    let then: Stage | null = null;
    if (stage.kind === 'dealerHandoff') {
      target = dealer;
      then = { kind: 'dealerPeek' };
    } else if (stage.kind === 'playerHandoff') {
      target = punters[stage.i]!;
      then = { kind: 'player', i: stage.i, done: false };
    } else if (stage.kind === 'dealerTurnHandoff') {
      target = dealer;
      then = { kind: 'dealerTurn', done: false };
    }
    if (!then || !target) return;
    const go = then;
    let alive = true;
    void ctx.turns.handoff(target.id, { message: t.secret }).then(() => {
      if (alive) setStage(go);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
  }, [stage]);

  // The app as dealer takes a moment, then draws or stays.
  useEffect(() => {
    if (stage?.kind !== 'appDealer') return;
    return ctx.timer.after(1200, () => {
      const drew = botDealerDraws(handsRef.current[APP]!, ctx.rng);
      if (drew) drawFor(APP);
      showdown(false, drew);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per dealer turn
  }, [stage]);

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

  const header = (
    <div style={{ fontSize: 13, color: SOFT }}>
      {t.round(round + 1, total)} · {t.dealerIs(dealer?.name ?? t.appDealer)}
    </div>
  );

  switch (stage.kind) {
    case 'dealerHandoff':
    case 'playerHandoff':
    case 'dealerTurnHandoff':
      return <div style={center} />;

    case 'dealerPeek': {
      const cards = hands[dealerId]!;
      const hand = evaluate(cards);
      const pok = hand.kind === 'pok';
      return (
        <div style={center}>
          {header}
          <div style={{ fontSize: 14, color: PINK }}>🤫 {t.dealerCards}</div>
          <BigHand cards={cards} />
          <HandBadge hand={hand} t={t} />
          {pok ? (
            <>
              <Note color={PINK}>{t.dealerPok}</Note>
              <button type="button" onClick={() => running && showdown(true, null)} style={btn(PINK, '#fff')}>
                {t.revealPok}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => running && setStage({ kind: 'playerHandoff', i: 0 })}
              style={btn()}
            >
              {t.hideAndPass}
            </button>
          )}
        </div>
      );
    }

    case 'player': {
      const p = punters[stage.i]!;
      const cards = hands[p.id]!;
      const hand = evaluate(cards);
      const last = stage.i + 1 >= punters.length;
      const pass = () => {
        if (!running) return;
        if (last) afterPlayers();
        else setStage({ kind: 'playerHandoff', i: stage.i + 1 });
      };
      const choose = canDraw(cards) && !stage.done;
      return (
        <div style={center}>
          {header}
          <PlayerTag player={p} big />
          <div style={{ fontSize: 14, color: PINK }}>🤫 {t.yourCards}</div>
          <BigHand cards={cards} />
          <HandBadge hand={hand} t={t} />
          {hand.kind === 'pok' && <Note color={PINK}>{t.pokNoDraw}</Note>}
          {choose ? (
            <div
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: 'min(92%, 340px)' }}
            >
              <button
                type="button"
                onClick={() => {
                  if (!running) return;
                  drawFor(p.id);
                  setStage({ ...stage, done: true });
                }}
                style={{ ...btn(PINK, '#fff'), fontSize: 24 }}
              >
                {t.draw}
              </button>
              <button
                type="button"
                onClick={() => running && setStage({ ...stage, done: true })}
                style={{ ...btn(), fontSize: 24 }}
              >
                {t.stay}
              </button>
            </div>
          ) : (
            <button type="button" onClick={pass} style={btn(INK, '#fff')}>
              {solo ? t.reveal : last && !dealer ? t.hide : t.hideAndPass}
            </button>
          )}
        </div>
      );
    }

    case 'dealerTurn': {
      const cards = hands[dealerId]!;
      const hand = evaluate(cards);
      const choose = canDraw(cards) && !stage.done;
      return (
        <div style={center}>
          {header}
          <div style={{ fontSize: 14, color: PINK }}>🤫 {t.dealerCards}</div>
          <BigHand cards={cards} />
          <HandBadge hand={hand} t={t} />
          <div style={{ fontSize: 13, color: SOFT }}>{t.others}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {punters.map((p) => (
              <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 14 }}>
                <Avatar id={p.avatarId} color={p.color.hex} size={22} />
                {p.name} · {t.holding(hands[p.id]!.length)}
              </span>
            ))}
          </div>
          {choose ? (
            <div
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: 'min(92%, 340px)' }}
            >
              <button
                type="button"
                onClick={() => {
                  if (!running) return;
                  drawFor(dealerId);
                  setStage({ ...stage, done: true });
                }}
                style={{ ...btn(PINK, '#fff'), fontSize: 24 }}
              >
                {t.draw}
              </button>
              <button
                type="button"
                onClick={() => running && setStage({ ...stage, done: true })}
                style={{ ...btn(), fontSize: 24 }}
              >
                {t.stay}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => running && showdown(false, cards.length === 3)}
              style={btn(PINK, '#fff')}
            >
              {t.reveal}
            </button>
          )}
        </div>
      );
    }

    case 'appDealer':
      return (
        <div style={center}>
          {header}
          <div style={{ display: 'flex', gap: 8 }}>
            <CardFace size={90} back={BACK} />
            <CardFace size={90} back={BACK} />
          </div>
          <Title size={22}>🤖 {t.dealerThinking}</Title>
        </div>
      );

    case 'showdown': {
      const dHand = evaluate(hands[dealerId]!);
      const dealerNet = stage.payouts[dealerId] ?? 0;
      return (
        <div
          style={{
            ...center,
            justifyContent: 'flex-start',
            overflow: 'auto',
            gap: 10,
            padding: '16px 12px 12px',
          }}
        >
          {header}
          {stage.dealerPok && <div style={{ fontFamily: DISPLAY, color: PINK }}>{t.dealerPok}</div>}
          <Row
            label={
              dealer ? (
                <PlayerTag player={dealer} size={26} />
              ) : (
                <span style={{ fontFamily: DISPLAY }}>🤖 {t.appDealer}</span>
              )
            }
            cards={hands[dealerId]!}
            hand={dHand}
            t={t}
            right={
              dealer ? (
                <Money v={dealerNet} t={t} />
              ) : stage.dealerDrew !== null ? (
                <span style={{ fontSize: 12, color: SOFT }}>
                  {stage.dealerDrew ? t.dealerDrew : t.dealerStayed}
                </span>
              ) : null
            }
            dealerRow
          />
          <div style={{ fontSize: 13, color: SOFT }}>{t.vsDealer}</div>
          <div style={{ display: 'grid', gap: 6, width: 'min(96%, 400px)' }}>
            {punters.map((p) => (
              <Row
                key={p.id}
                label={<PlayerTag player={p} size={26} />}
                cards={hands[p.id]!}
                hand={evaluate(hands[p.id]!)}
                t={t}
                right={<Money v={stage.payouts[p.id] ?? 0} t={t} />}
              />
            ))}
          </div>
          {!solo && <ScoreStrip players={ctx.players} totals={totals} highlight={dealer?.id} />}
          {solo && (
            <Title size={20}>
              {ctx.players[0]!.name}: {totals[ctx.players[0]!.id] ?? 0}
            </Title>
          )}
          <button type="button" onClick={() => running && nextRound()} style={btn(PINK, '#fff')}>
            {round + 1 >= total ? t.finish : t.next}
          </button>
        </div>
      );
    }
  }
}

function BigHand({ cards }: { cards: readonly Card[] }) {
  const size = cards.length > 2 ? 96 : 118;
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {cards.map((c, i) => (
        <div key={`${c.rank}${c.suit}`} className={i === 2 ? 'animate-pop-in' : undefined}>
          <CardFace card={c} size={size} />
        </div>
      ))}
    </div>
  );
}

function HandBadge({ hand, t }: { hand: Hand; t: PokText }) {
  const special = hand.kind !== 'points';
  return (
    <div
      style={{
        fontFamily: DISPLAY,
        fontSize: 24,
        padding: '4px 16px',
        borderRadius: 999,
        background: special ? PINK : '#fff',
        color: special ? '#fff' : INK,
        border: `3px solid ${INK}`,
      }}
    >
      {t.handName(hand)}
      {hand.deng > 1 && <span style={{ fontSize: 16 }}> · {t.deng(hand.deng)}</span>}
    </div>
  );
}

function MiniCard({ card }: { card: Card }) {
  return (
    <span
      style={{
        display: 'inline-block',
        minWidth: 30,
        padding: '2px 3px',
        borderRadius: 6,
        border: `2px solid ${INK}`,
        background: '#fff',
        color: isRed(card) ? '#e5383b' : INK,
        fontFamily: DISPLAY,
        fontSize: 14,
        lineHeight: 1.2,
        textAlign: 'center',
      }}
    >
      {card.rank}
      {card.suit}
    </span>
  );
}

function Money({ v, t }: { v: number; t: PokText }) {
  return (
    <b style={{ fontFamily: DISPLAY, color: v > 0 ? GREEN : v < 0 ? PINK : SOFT, whiteSpace: 'nowrap' }}>
      {v > 0 ? t.win(v) : v < 0 ? t.lose(v) : t.tie}
    </b>
  );
}

function Row({
  label,
  cards,
  hand,
  t,
  right,
  dealerRow = false,
}: {
  label: ReactNode;
  cards: readonly Card[];
  hand: Hand;
  t: PokText;
  right: ReactNode;
  dealerRow?: boolean;
}) {
  return (
    <div
      className="animate-pop-in"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        background: dealerRow ? '#fff6d6' : '#fff',
        border: `2px solid ${INK}`,
        borderRadius: 14,
        padding: '6px 10px',
        width: dealerRow ? 'min(96%, 400px)' : undefined,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left', display: 'grid', gap: 4 }}>
        {label}
        <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
          {cards.map((c) => (
            <MiniCard key={`${c.rank}${c.suit}`} card={c} />
          ))}
          <span style={{ fontSize: 13, color: hand.kind === 'points' ? SOFT : PINK, fontFamily: DISPLAY }}>
            {t.handName(hand)}
            {hand.deng > 1 ? ` · ${t.deng(hand.deng)}` : ''}
          </span>
        </span>
      </div>
      {right}
    </div>
  );
}
