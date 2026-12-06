import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, Note, PINK, SUN, Title, btn, center } from '../_shared/ui';
import {
  act,
  bestHand,
  blindsFor,
  botAction,
  buildResult,
  nextDealer,
  options,
  payout,
  pot,
  showdown,
  startHand,
  type Action,
  type HandResult,
  type Table,
} from './logic';
import { CARD_CSS, FlipCard } from '../_shared/tableCards';
import { TEXT } from './text';

interface SeatInfo {
  id: string;
  name: string;
  bot: boolean;
  avatarId: string;
  color: string;
}

type Stage = 'table' | 'handoff' | 'showdown';

const BOT_MS = 750;

export function Poker({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const humans = ctx.players;
  const solo = humans.length === 1;
  const totalHands = Number(ctx.settings.hands ?? '15');
  const startChips = Number(ctx.settings.chips ?? '1000');
  const botCount = Math.max(solo ? 1 : 0, Math.min(8 - humans.length, Number(ctx.settings.bots ?? '3')));
  const oneUp = ctx.modifiers.includes('oneUp');
  const blindEvery = ctx.modifiers.includes('turbo') ? 3 : 6;
  const baseBB = Math.max(10, Math.round(startChips / 50 / 10) * 10);
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [seats] = useState<SeatInfo[]>(() => [
    ...humans.map((p) => ({ id: p.id, name: p.name, bot: false, avatarId: p.avatarId, color: p.color.hex })),
    ...Array.from({ length: botCount }, (_, k) => ({
      id: `bot${k}`,
      name: t.bot(k + 1),
      bot: true,
      avatarId: 'robot',
      color: ['#9b5de5', '#00bbf9', '#f15bb5', '#fee440', '#00f5d4', '#ff924c', '#8ac926'][k % 7]!,
    })),
  ]);

  const [chips, setChipsRaw] = useState<number[]>(() => seats.map(() => startChips));
  const chipsRef = useRef(chips);
  const setChips = (c: number[]) => {
    chipsRef.current = c;
    setChipsRaw(c);
  };
  const [handNo, setHandNo] = useState(0);
  const [table, setTableRaw] = useState<Table | null>(null);
  const tableRef = useLatest(table);
  const setTable = (x: Table) => setTableRaw(x);
  const [stage, setStage] = useState<Stage>('table');
  const [result, setResult] = useState<HandResult | null>(null);
  const [peek, setPeek] = useState(false);
  const holder = useRef<string | null>(humans[0]?.id ?? null);
  /** Who holds the phone, as state for rendering (the ref is for callbacks). */
  const [holderId, setHolderId] = useState<string | null>(humans[0]?.id ?? null);
  const dealer = useRef(0);
  const epoch = useRef(0);
  const begun = useRef(false);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 375, h: 680 });
  useEffect(() => {
    if (!box) return;
    const measure = () => {
      const r = box.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [box]);

  /** Move on after a table change: showdown, a bot's turn, or a (handed-over) human turn. */
  const route = (x: Table) => {
    if (x.street === 'showdown') {
      const r = showdown(x);
      const after = payout(x, r);
      after.forEach((c, i) => {
        const s = seats[i]!;
        const delta = c - chipsRef.current[i]!;
        if (!s.bot && delta) ctx.reportScore(s.id, delta);
      });
      setChips(after);
      setResult(r);
      setStage('showdown');
      const humanWon = Object.keys(r.won).some((i) => !seats[Number(i)]!.bot);
      ctx.audio.play(humanWon ? 'win' : 'score');
      return;
    }
    const s = seats[x.toAct]!;
    if (!s.bot && !solo && holder.current !== s.id) setStage('handoff');
    else setStage('table');
  };

  const deal = (h: number) => {
    const [sb, bb] = blindsFor(h, baseBB, blindEvery);
    const x = startHand(
      seats.map((s, i) => ({ id: s.id, name: s.name, bot: s.bot, chips: chipsRef.current[i]! })),
      dealer.current,
      sb,
      bb,
      ctx.rng,
    );
    epoch.current += 1;
    setHandNo(h);
    setResult(null);
    setPeek(false);
    setTable(x);
    ctx.audio.play('tap');
    route(x);
  };

  useEffect(() => {
    if (!started || begun.current) return;
    begun.current = true;
    queueMicrotask(() => deal(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deal once when the game starts
  }, [started]);

  /** Point the platform's turn tracker (HUD) at a human seat. */
  const hudTurn = (id: string) => {
    const idx = humans.findIndex((p) => p.id === id);
    if (idx < 0) return;
    ctx.turns.reset();
    for (let k = 0; k < idx; k++) ctx.turns.next();
  };

  // Hand-over: the table dims behind a card naming the next player (no full-screen cut).
  const [leaving, setLeaving] = useState(false);
  const takePhone = () => {
    const x = tableRef.current;
    if (stage !== 'handoff' || !x || leaving || !running) return;
    const id = seats[x.toAct]!.id;
    ctx.audio.play('handoff');
    setLeaving(true);
    ctx.timer.after(240, () => {
      holder.current = id;
      setHolderId(id);
      hudTurn(id);
      setPeek(false);
      setLeaving(false);
      setStage('table');
    });
  };
  useEffect(() => {
    if (started && humans[0]) queueMicrotask(() => hudTurn(humans[0]!.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once at the start
  }, [started]);

  // Bots think, then act.
  const botTurn = !!table && stage === 'table' && table.street !== 'showdown' && seats[table.toAct]!.bot;
  useEffect(() => {
    if (!botTurn || !running) return;
    const e = epoch.current;
    return ctx.timer.after(BOT_MS, () => {
      const x = tableRef.current;
      if (!x || e !== epoch.current || x.street === 'showdown') return;
      const a = botAction(x, ctx.rng);
      ctx.audio.play(a.type === 'fold' ? 'miss' : a.type === 'check' ? 'click' : 'tap');
      const next = act(x, a);
      setTable(next);
      route(next);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one think per bot turn
  }, [botTurn, running, table]);

  const humanAct = (a: Action) => {
    const x = tableRef.current;
    if (!x || stage !== 'table' || !running || seats[x.toAct]!.bot) return;
    ctx.audio.play(a.type === 'fold' ? 'miss' : a.type === 'raise' || a.type === 'allin' ? 'go' : 'tap');
    setPeek(false);
    const next = act(x, a);
    setTable(next);
    route(next);
  };

  const raiseFromButton = (e: { currentTarget: HTMLElement }) =>
    humanAct({ type: 'raise', to: Number(e.currentTarget.dataset.to) });

  const nextHand = () => {
    if (stage !== 'showdown' || !running) return;
    const c = chipsRef.current;
    const alive = c.filter((v) => v > 0).length;
    const humansLeft = seats.some((s, i) => !s.bot && c[i]! > 0);
    if (handNo + 1 >= totalHands || alive <= 1 || !humansLeft) {
      ctx.finish(
        buildResult(
          Object.fromEntries(
            seats.map((s, i) => [s.id, c[i]!] as const).filter(([id]) => !id.startsWith('bot')),
          ),
          handNo + 1,
        ),
      );
      return;
    }
    dealer.current = nextDealer(c, dealer.current);
    deal(handNo + 1);
  };

  if (!started || !table) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🃏</div>
        <Title size={24}>{t.howTo}</Title>
        <Note>{t.howToSub}</Note>
      </div>
    );
  }

  const n = seats.length;
  const acting = table.toAct >= 0 ? seats[table.toAct]! : null;
  const myTurn = stage === 'table' && !!acting && !acting.bot && table.street !== 'showdown';
  const opts = myTurn ? options(table) : null;
  const total = pot(table);
  const showAll = stage === 'showdown' && !!result && !result.uncontested;

  // The person holding the phone sits at the bottom; the table turns as the phone is passed.
  const holderIdx = Math.max(
    0,
    seats.findIndex((s) => s.id === holderId),
  );
  const viewer = holderIdx;
  const viewerSeat = table.seats[viewer]!;
  const canPeek = stage === 'table' && !seats[viewer]!.bot && viewerSeat.inHand && !viewerSeat.folded;

  // ---- geometry (px) ----
  const { w: W, h: H } = size;
  const landscape = W > H * 1.05;
  const panelW = landscape ? Math.min(190, W * 0.26) : W;
  const panelH = landscape ? H : Math.min(150, H * 0.24);
  const areaW = landscape ? W - panelW - 8 : W;
  const areaH = landscape ? H : H - panelH - 6;
  const cx = areaW / 2;
  const cy = areaH * (landscape ? 0.46 : 0.45);
  const rx = areaW * (landscape ? 0.36 : 0.38);
  const ry = areaH * (landscape ? 0.3 : 0.28);
  const bw = Math.max(30, Math.min(areaW * (landscape ? 0.085 : 0.145), areaH * (landscape ? 0.15 : 0.09)));
  const av = Math.max(30, Math.min(56, bw * 0.95));
  const mini = bw * 0.62;
  const seatPos = (i: number): [number, number] => {
    const k = (i - viewer + n) % n;
    const ang = Math.PI / 2 + (k * 2 * Math.PI) / n;
    const x = cx + Math.cos(ang) * rx * 1.12;
    const y = cy + Math.sin(ang) * ry * 1.22;
    // Keep the avatar, the cards above it and the name plate below it on screen.
    const top = av * 0.5 + mini * 1.15 + 4;
    const bottom = areaH - av * 0.5 - 30;
    return [Math.min(areaW - av * 1.1, Math.max(av * 1.1, x)), Math.min(bottom, Math.max(top, y))];
  };
  const toward = (p: [number, number], k: number): [number, number] => [
    p[0] + (cx - p[0]) * k,
    p[1] + (cy - p[1]) * k,
  ];
  const deckFrom = (slot: number): [number, number] => [-(slot - 2) * (bw + 6), -ry * 0.9];

  const winners = new Set(result ? Object.keys(result.won).map(Number) : []);
  const winCategory =
    result && !result.uncontested && result.pots[0]
      ? t.category[result.ranks[result.pots[0].winners[0]!]!.category]
      : '';

  const seatView = (i: number) => {
    const info = seats[i]!;
    const s = table.seats[i]!;
    const [x, y] = seatPos(i);
    const active = i === table.toAct && stage !== 'showdown';
    const out = !s.inHand || s.folded;
    const last = table.last[i];
    const isViewer = i === viewer;
    const cardsUp = showAll && !s.folded && s.inHand;
    return (
      <div
        key={info.id}
        className="pk-seat"
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: out ? 0.55 : 1,
          zIndex: isViewer ? 3 : 2,
        }}
      >
        {/* Hole cards above the avatar (not for the viewer, whose cards are big below). */}
        {s.inHand && !s.folded && !isViewer && (
          <div style={{ display: 'flex', marginBottom: -av * 0.25, zIndex: 1 }}>
            <div style={{ transform: 'rotate(-8deg) translateX(4px)' }}>
              <FlipCard card={s.cards[0]!} w={mini} faceUp={cardsUp || oneUp} />
            </div>
            <div style={{ transform: 'rotate(8deg) translateX(-4px)' }}>
              <FlipCard card={s.cards[1]!} w={mini} faceUp={cardsUp} delay={120} />
            </div>
          </div>
        )}
        <div
          className={active ? 'pk-ring' : undefined}
          style={{
            width: av,
            height: av,
            borderRadius: '50%',
            padding: 3,
            background: winners.has(i)
              ? 'linear-gradient(135deg, #ffe680, #ffb300)'
              : active
                ? SUN
                : '#2a2a3a',
            boxShadow: '0 4px 10px rgba(0,0,0,.45)',
            position: 'relative',
            zIndex: 2,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              overflow: 'hidden',
              background: '#3b3b52',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Avatar id={info.avatarId} color={info.color} size={av - 8} />
          </div>
          {i === table.dealer && (
            <div style={{ ...dealerDisc, width: av * 0.36, height: av * 0.36, fontSize: av * 0.2 }}>D</div>
          )}
          {last && !winners.has(i) && stage !== 'showdown' && (
            <div key={`${handNo}-${table.street}-${t.action(last)}`} className="pk-bubble" style={bubble}>
              {t.action(last)}
            </div>
          )}
        </div>
        <div style={plate}>
          <div
            style={{
              fontSize: Math.max(11, av * 0.24),
              whiteSpace: 'nowrap',
              maxWidth: av * 2.4,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {info.name}
          </div>
          <div style={{ fontSize: Math.max(11, av * 0.26), color: '#7cc8ff', fontFamily: DISPLAY }}>
            {s.inHand || chips[i]! > 0 ? `${stage === 'showdown' ? chips[i] : s.chips}` : t.out}
          </div>
        </div>
        {winners.has(i) && (
          <div className="pk-win" style={{ ...winBanner, fontSize: av * 0.55 }}>
            {t.win}
            <div style={{ fontSize: av * 0.24, color: '#fff' }}>+{result!.won[i]}</div>
          </div>
        )}
        {s.folded && s.inHand && <div style={{ ...statusTag, background: '#555' }}>{t.folded}</div>}
        {s.allIn && !s.folded && <div style={{ ...statusTag, background: '#e5383b' }}>{t.allInTag}</div>}
      </div>
    );
  };

  const betView = (i: number) => {
    const s = table.seats[i]!;
    if (!s.bet) return null;
    const [x, y] = toward(seatPos(i), 0.42);
    return (
      <div
        key={`bet${i}`}
        className="pk-chipin"
        style={{ ...betChip, left: x, top: y, transition: 'left 560ms ease, top 560ms ease' }}
      >
        <span style={chipIcon} />
        {s.bet}
      </div>
    );
  };

  const presets = (() => {
    if (!opts || !opts.canRaise) return [];
    return [
      { label: t.minRaise(opts.minRaiseTo), to: opts.minRaiseTo },
      { label: t.halfPot, to: table.currentBet + Math.round(total / 2) },
      { label: t.fullPot, to: table.currentBet + total },
    ]
      .map((p) => ({
        ...p,
        // Round to the small blind so the buttons show tidy numbers.
        to: Math.min(opts.maxRaiseTo, Math.max(opts.minRaiseTo, Math.round(p.to / table.sb) * table.sb)),
      }))
      .filter((p, k, arr) => p.to < opts.maxRaiseTo && arr.findIndex((q) => q.to === p.to) === k);
  })();

  const peekHand = canPeek && peek ? bestHand([...viewerSeat.cards, ...table.board]) : null;
  const viewerUp = showAll && !viewerSeat.folded && viewerSeat.inHand;

  // ---- the viewer's own big cards ----
  const [vx, vy] = seatPos(viewer);
  const big = bw * (landscape ? 1.05 : 1.1);
  const myCards = viewerSeat.inHand && (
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
        left: vx + av * 0.55,
        top: vy - big * 0.75,
        display: 'flex',
        gap: 4,
        touchAction: 'none',
        cursor: canPeek ? 'pointer' : 'default',
        opacity: viewerSeat.folded ? 0.45 : 1,
        zIndex: 4,
      }}
    >
      <div style={{ transform: 'rotate(-6deg)' }}>
        <FlipCard key={`${handNo}a`} card={viewerSeat.cards[0]!} w={big} faceUp={peek || viewerUp || oneUp} />
      </div>
      <div style={{ transform: 'rotate(6deg)' }}>
        <FlipCard key={`${handNo}b`} card={viewerSeat.cards[1]!} w={big} faceUp={peek || viewerUp} />
      </div>
      {canPeek && !peek && !viewerUp && <div style={peekHint}>{t.holdToPeek}</div>}
      {peekHand && <div style={peekHint}>{t.bestNow(t.category[peekHand.category])}</div>}
    </div>
  );

  // ---- action panel ----
  const panelBody = (() => {
    if (stage === 'showdown' && result) {
      const lines = result.pots.map((p, k) => {
        const names = p.winners.map((w) => seats[w]!.name).join(', ');
        const cat = result.uncontested ? '' : ` · ${t.category[result.ranks[p.winners[0]!]!.category]}`;
        const label = result.pots.length > 1 ? `${k === 0 ? t.mainPot : t.sidePot} ` : '';
        return result.uncontested ? t.everyoneFolded(names) : `${label}${t.wins(names, p.amount)}${cat}`;
      });
      return (
        <>
          {lines.map((l, k) => (
            <div key={k} style={{ fontFamily: DISPLAY, fontSize: 14, textAlign: 'center' }}>
              🏆 {l}
            </div>
          ))}
          <button
            type="button"
            onClick={nextHand}
            style={{ ...btn(PINK, '#fff'), fontSize: 17, padding: '9px 18px' }}
          >
            {handNo + 1 >= totalHands ? t.results : t.nextHand}
          </button>
        </>
      );
    }
    if (!myTurn || !opts) {
      return (
        <div style={{ fontFamily: DISPLAY, fontSize: 15, color: '#e6e6f0', textAlign: 'center' }}>
          {acting ? (acting.bot ? t.thinking(acting.name) : t.yourTurn(acting.name)) : ''}
        </div>
      );
    }
    const callLabel = opts.canCheck
      ? t.check
      : opts.toCall >= viewerSeat.chips
        ? t.allIn
        : t.call(opts.toCall);
    const main = [
      <button
        key="f"
        type="button"
        onClick={() => humanAct({ type: 'fold' })}
        style={actBtn('#3a3a4f', '#fff')}
      >
        {t.fold}
      </button>,
      <button
        key="c"
        type="button"
        onClick={() => humanAct(opts.canCheck ? { type: 'check' } : { type: 'call' })}
        style={actBtn(GREEN, '#fff')}
      >
        {callLabel}
      </button>,
    ];
    const raises = opts.canRaise
      ? [
          ...presets.map((p) => (
            <button
              key={p.label}
              type="button"
              data-to={p.to}
              onClick={raiseFromButton}
              style={{ ...actBtn(SUN, INK), fontSize: 13 }}
            >
              {t.raise} {p.to}
              <div style={{ fontSize: 10 }}>{p.label}</div>
            </button>
          )),
          <button
            key="a"
            type="button"
            onClick={() => humanAct({ type: 'allin' })}
            style={{ ...actBtn(PINK, '#fff'), fontSize: 13 }}
          >
            {t.allIn}
            <div style={{ fontSize: 10 }}>{opts.maxRaiseTo}</div>
          </button>,
        ]
      : [];
    return landscape ? (
      <div style={{ display: 'grid', gap: 6, width: '100%' }}>
        {main}
        {raises}
      </div>
    ) : (
      <div style={{ display: 'grid', gap: 6, width: '100%' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>{main}</div>
        {raises.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${raises.length}, 1fr)`, gap: 5 }}>
            {raises}
          </div>
        )}
      </div>
    );
  })();

  return (
    <div
      ref={setBox}
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background: 'radial-gradient(ellipse at 50% 40%, #2b2b3c 0%, #15151f 75%)',
        fontFamily: 'Kanit, sans-serif',
        color: '#fff',
        userSelect: 'none',
      }}
    >
      <style>{CSS + CARD_CSS}</style>
      {/* Table */}
      <div
        style={{
          position: 'absolute',
          left: cx - rx - 18,
          top: cy - ry - 18,
          width: (rx + 18) * 2,
          height: (ry + 18) * 2,
          borderRadius: '50%',
          background: 'linear-gradient(180deg, #3a2a20, #1f1611)',
          boxShadow: '0 18px 40px rgba(0,0,0,.6), inset 0 2px 0 rgba(255,255,255,.12)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: cx - rx,
          top: cy - ry,
          width: rx * 2,
          height: ry * 2,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at 50% 45%, #2fa66a 0%, #1a7a4a 60%, #11583a 100%)',
          boxShadow: 'inset 0 0 0 3px rgba(255,255,255,.08), inset 0 10px 30px rgba(0,0,0,.35)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: cx - rx * 0.86,
          top: cy - ry * 0.82,
          width: rx * 1.72,
          height: ry * 1.64,
          borderRadius: '50%',
          border: '2px solid rgba(255,255,255,.12)',
        }}
      />

      {/* Info strip */}
      <div
        style={{ position: 'absolute', left: 10, top: 8, fontSize: 11.5, color: '#b9b9cc', lineHeight: 1.35 }}
      >
        <div>{t.hand(handNo + 1, totalHands)}</div>
        <div>{t.blinds(table.sb, table.bb)}</div>
      </div>

      {/* Pot and board */}
      <div
        style={{ position: 'absolute', left: cx, top: cy - bw * 1.05, transform: 'translate(-50%, -100%)' }}
      >
        <div style={potPill}>
          {t.pot}: {total.toLocaleString()}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: cx,
          top: cy,
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          gap: 6,
        }}
      >
        {Array.from({ length: 5 }, (_, k) => {
          const c = table.board[k];
          const dealt = k < 3 ? 0 : k === 3 ? 3 : 4;
          return c ? (
            <FlipCard
              key={`${handNo}-${k}`}
              card={c}
              w={bw}
              faceUp
              delay={(k - dealt) * 160}
              from={deckFrom(k)}
            />
          ) : (
            <div key={k} style={{ ...emptySlot, width: bw, height: bw * 1.4 }} />
          );
        })}
      </div>
      {winCategory && (
        <div className="pk-win" style={{ ...handLabel, left: cx, top: cy + bw * 0.95 }}>
          {winCategory}
        </div>
      )}

      {table.seats.map((_, i) => betView(i))}
      {seats.map((_, i) => seatView(i))}
      {myCards}

      {/* Action panel */}
      <div
        style={{
          position: 'absolute',
          ...(landscape
            ? { right: 6, top: 6, bottom: 6, width: panelW }
            : { left: 6, right: 6, bottom: 6, height: panelH }),
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 6,
          padding: 8,
          boxSizing: 'border-box',
          background: 'rgba(10,10,18,.72)',
          border: '1px solid rgba(255,255,255,.08)',
          borderRadius: 18,
          zIndex: 5,
        }}
      >
        {panelBody}
      </div>

      {stage === 'handoff' && acting && (
        <div className={leaving ? 'pk-veil pk-veil-out' : 'pk-veil'} style={veil} onClick={takePhone}>
          <div className={leaving ? 'pk-pass pk-pass-out' : 'pk-pass'} style={passCard}>
            <div style={{ fontSize: 13, color: '#b9b9cc' }}>{t.passTo}</div>
            <div className="pk-ring" style={{ ...passAvatar, background: acting.color }}>
              <Avatar id={acting.avatarId} color={acting.color} size={72} />
            </div>
            <div style={{ fontFamily: DISPLAY, fontSize: 26 }}>{acting.name}</div>
            <div style={{ fontSize: 13, color: '#b9b9cc', maxWidth: 240 }}>{t.secret}</div>
            <button
              type="button"
              onClick={takePhone}
              style={{ ...btn(SUN, INK), fontSize: 17, padding: '10px 26px' }}
            >
              {t.ready}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function actBtn(bg: string, color: string): CSSProperties {
  return {
    ...btn(bg, color),
    fontSize: 15,
    padding: '9px 4px',
    boxShadow: `0 3px 0 ${INK}`,
    borderWidth: 2,
    borderRadius: 14,
  };
}

const veil: CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: 20,
  display: 'grid',
  placeItems: 'center',
  background: 'rgba(8, 8, 14, .62)',
  backdropFilter: 'blur(7px)',
  WebkitBackdropFilter: 'blur(7px)',
};

const passCard: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 10,
  padding: '20px 26px 18px',
  borderRadius: 24,
  background: 'linear-gradient(180deg, rgba(44,44,62,.96), rgba(22,22,32,.96))',
  border: '1px solid rgba(255,255,255,.12)',
  boxShadow: '0 20px 50px rgba(0,0,0,.55)',
  textAlign: 'center',
  color: '#fff',
};

const passAvatar: CSSProperties = {
  width: 84,
  height: 84,
  borderRadius: '50%',
  display: 'grid',
  placeItems: 'center',
  border: '3px solid #ffd23f',
};

const plate: CSSProperties = {
  marginTop: -6,
  padding: '3px 10px 2px',
  borderRadius: 10,
  background: 'linear-gradient(180deg, #2c2c3e, #191926)',
  border: '1px solid rgba(255,255,255,.12)',
  textAlign: 'center',
  lineHeight: 1.15,
  boxShadow: '0 3px 8px rgba(0,0,0,.45)',
  position: 'relative',
  zIndex: 3,
};

const dealerDisc: CSSProperties = {
  position: 'absolute',
  right: -6,
  bottom: -2,
  borderRadius: '50%',
  background: 'radial-gradient(circle at 35% 30%, #fff, #ddd)',
  color: INK,
  border: `2px solid ${INK}`,
  display: 'grid',
  placeItems: 'center',
  fontFamily: DISPLAY,
  boxShadow: '0 2px 4px rgba(0,0,0,.4)',
};

const bubble: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: -14,
  transform: 'translateX(-50%)',
  background: '#fff',
  color: INK,
  fontSize: 11,
  fontFamily: DISPLAY,
  padding: '1px 8px',
  borderRadius: 999,
  whiteSpace: 'nowrap',
  boxShadow: '0 2px 6px rgba(0,0,0,.35)',
};

const statusTag: CSSProperties = {
  marginTop: 2,
  fontSize: 10,
  padding: '0 7px',
  borderRadius: 999,
  color: '#fff',
};

const winBanner: CSSProperties = {
  position: 'absolute',
  top: '18%',
  left: '50%',
  transform: 'translateX(-50%)',
  fontFamily: DISPLAY,
  fontWeight: 700,
  color: '#ffd23f',
  textShadow: '0 0 12px rgba(255, 190, 0, .9), 0 3px 0 #a3570a, 0 0 2px #000',
  letterSpacing: 1,
  textAlign: 'center',
  lineHeight: 1,
  pointerEvents: 'none',
  zIndex: 6,
  whiteSpace: 'nowrap',
};

const potPill: CSSProperties = {
  background: 'rgba(0,0,0,.45)',
  color: '#ffe08a',
  border: '1px solid rgba(255,224,138,.4)',
  borderRadius: 999,
  padding: '3px 14px',
  fontFamily: DISPLAY,
  fontSize: 14,
  whiteSpace: 'nowrap',
};

const handLabel: CSSProperties = {
  position: 'absolute',
  transform: 'translate(-50%, 0)',
  background: 'rgba(0,0,0,.55)',
  color: '#ffd23f',
  borderRadius: 999,
  padding: '2px 14px',
  fontFamily: DISPLAY,
  fontSize: 14,
  whiteSpace: 'nowrap',
  zIndex: 2,
};

const betChip: CSSProperties = {
  position: 'absolute',
  transform: 'translate(-50%, -50%)',
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  background: 'rgba(0,0,0,.45)',
  borderRadius: 999,
  padding: '1px 8px 1px 2px',
  fontFamily: DISPLAY,
  fontSize: 12,
  color: '#fff',
  zIndex: 1,
};

const chipIcon: CSSProperties = {
  width: 14,
  height: 14,
  borderRadius: '50%',
  background: 'repeating-conic-gradient(#e5383b 0 30deg, #fff 30deg 60deg)',
  border: '2px solid #e5383b',
  boxSizing: 'border-box',
};

const peekHint: CSSProperties = {
  position: 'absolute',
  left: '50%',
  bottom: -18,
  transform: 'translateX(-50%)',
  fontSize: 11,
  whiteSpace: 'nowrap',
  background: 'rgba(0,0,0,.6)',
  borderRadius: 999,
  padding: '1px 8px',
  color: '#fff',
};

const emptySlot: CSSProperties = {
  borderRadius: 6,
  border: '2px dashed rgba(255,255,255,.18)',
  boxSizing: 'border-box',
};

const CSS = `
@keyframes pk-ring { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, .9), 0 4px 10px rgba(0,0,0,.45) } 50% { box-shadow: 0 0 0 7px rgba(255, 201, 60, 0), 0 4px 10px rgba(0,0,0,.45) } }
.pk-ring { animation: pk-ring 1.1s ease-in-out infinite }
@keyframes pk-bubble { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.7) } 15% { opacity: 1; transform: translate(-50%, 0) scale(1) } 80% { opacity: 1 } 100% { opacity: 0 } }
.pk-bubble { animation: pk-bubble 2.4s ease-out both }
@keyframes pk-win { 0% { transform: translate(-50%, 10px) scale(.3); opacity: 0 } 60% { transform: translate(-50%, 0) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, 0) scale(1) } }
.pk-win { animation: pk-win 620ms cubic-bezier(.3,1.6,.5,1) 700ms both }
@keyframes pk-chipin { from { opacity: 0; transform: translate(-50%, -50%) scale(.4) } to { opacity: 1; transform: translate(-50%, -50%) } }
.pk-chipin { animation: pk-chipin 220ms ease-out both }
@keyframes pk-veil-in { from { opacity: 0 } to { opacity: 1 } }
.pk-veil { animation: pk-veil-in 320ms ease-out both }
.pk-veil-out { animation: pk-veil-in 240ms ease-in reverse both }
@keyframes pk-pass-in { from { opacity: 0; transform: translateY(18px) scale(.94) } to { opacity: 1; transform: none } }
.pk-pass { animation: pk-pass-in 380ms cubic-bezier(.2,.9,.3,1.1) 80ms both }
.pk-pass-out { animation: pk-pass-in 220ms ease-in reverse both }
.pk-seat { transition: left 560ms cubic-bezier(.4,.1,.2,1), top 560ms cubic-bezier(.4,.1,.2,1), opacity 300ms }
`;
