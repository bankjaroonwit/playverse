import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import type { Card } from '../_shared/cards';
import {
  Felt,
  SeatBadge,
  TABLE_CSS,
  THEMES,
  panelStyle,
  tableButton,
  tableGeometry,
  useBoxSize,
} from '../_shared/cardTable';
import { CardFace } from '../_shared/CardFace';
import type { GameAppProps } from '../_shared/react';
import { CARD_CSS, FlipCard } from '../_shared/tableCards';
import { DISPLAY, GREEN, INK, Note, PINK, SUN, Title, center } from '../_shared/ui';
import {
  RESHUFFLE_AT,
  SIDES,
  STAKE,
  buildResult,
  dealCoup,
  isNatural,
  newShoe,
  outcome,
  payout,
  roadStats,
  total,
  type Coup,
  type Side,
} from './logic';
import { TEXT, type BacText } from './text';

const THEME = THEMES.baccarat;
const BLUE = '#3a86ff';
const RED = '#e5383b';
const SIDE_COLOR: Record<Side, string> = { player: BLUE, banker: RED, tie: GREEN };
/** Bead plate: six rows, filled top to bottom, newest columns on the right. */
const BEAD_ROWS = 6;
const BEAD_COLS = 8;
/** "No more bets" curtain before the deal (ms). */
const CURTAIN_MS = 1100;

type Stage =
  | { kind: 'bet' }
  | { kind: 'closing'; coup: Coup }
  | { kind: 'dealing'; coup: Coup; shown: number }
  | { kind: 'result'; coup: Coup; result: Side; gains: Record<string, number> };

export function Baccarat({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rounds = Number(ctx.settings.rounds ?? '10');
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const solo = ctx.players.length === 1;

  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<Stage>({ kind: 'bet' });
  const [picks, setPicks] = useState<Record<string, Side | null>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, null])),
  );
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const [road, setRoad] = useState<Side[]>([]);
  const [shuffled, setShuffled] = useState(false);
  const shoe = useRef<Card[] | null>(null);
  const [setBox, size] = useBoxSize();

  const missing = ctx.players.filter((p) => !picks[p.id]).length;

  const pick = (id: string, side: Side) => {
    if (!running || stage.kind !== 'bet') return;
    ctx.audio.play('tap');
    setPicks((p) => ({ ...p, [id]: side }));
  };

  const deal = () => {
    if (!running || stage.kind !== 'bet' || missing > 0) return;
    if (!shoe.current) shoe.current = newShoe(ctx.rng);
    const s = shoe.current;
    ctx.audio.play('go');
    setShuffled(false);
    setStage({ kind: 'closing', coup: dealCoup(() => s.pop()!) });
  };

  // "No more bets", then turn the cards over one by one, then settle.
  useEffect(() => {
    if (stage.kind === 'closing') {
      const coup = stage.coup;
      return ctx.timer.after(CURTAIN_MS, () => setStage({ kind: 'dealing', coup, shown: 0 }));
    }
    if (stage.kind !== 'dealing') return;
    const { coup, shown } = stage;
    if (shown < coup.order.length) {
      return ctx.timer.after(shown === 0 ? 200 : shown >= 4 ? 950 : 600, () => {
        ctx.audio.play('tap');
        setStage({ kind: 'dealing', coup, shown: shown + 1 });
      });
    }
    return ctx.timer.after(900, () => {
      const result = outcome(coup);
      const gains: Record<string, number> = {};
      const next = { ...totalsRef.current };
      for (const p of ctx.players) {
        const g = payout(picks[p.id]!, result);
        gains[p.id] = g;
        next[p.id] = (next[p.id] ?? 0) + g;
        if (g) ctx.reportScore(p.id, g);
      }
      totalsRef.current = next;
      setTotals(next);
      setRoad((r) => [...r, result]);
      ctx.audio.play(Object.values(gains).some((g) => g > 0) ? 'score' : 'miss');
      setStage({ kind: 'result', coup, result, gains });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one step per card
  }, [stage]);

  const nextRound = () => {
    if (!running || stage.kind !== 'result') return;
    if (round + 1 >= rounds) {
      ctx.finish(buildResult(totalsRef.current));
      return;
    }
    if (shoe.current && shoe.current.length < RESHUFFLE_AT) {
      shoe.current = newShoe(ctx.rng);
      setShuffled(true);
    }
    setRound(round + 1);
    setStage({ kind: 'bet' });
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ display: 'flex', gap: 8 }}>
          <CardFace size={80} card={{ rank: 'K', suit: '♠' }} />
          <CardFace size={80} card={{ rank: '9', suit: '♥' }} />
        </div>
        <Title size={22}>{t.howTo}</Title>
        <Note>{t.pays}</Note>
      </div>
    );
  }

  // ---- geometry ----
  const rows = solo ? 1 : ctx.players.length;
  const g = tableGeometry(size.w, size.h, {
    portrait: Math.min(size.h * 0.42, solo ? 130 : 64 + rows * 42),
    landscape: 230,
  });
  const { cx, cy, rx, ry } = g;
  const cw = g.card * 0.8;

  // Cards visible so far in each hand.
  const coup = stage.kind === 'dealing' || stage.kind === 'result' ? stage.coup : null;
  const shownCount = stage.kind === 'dealing' ? stage.shown : (coup?.order.length ?? 0);
  const visible = (hand: 'player' | 'banker'): Card[] => {
    if (!coup) return [];
    let k = 0;
    return coup.order.slice(0, shownCount).flatMap((h) => {
      if (h !== hand) return [];
      return [coup[hand][k++]!];
    });
  };
  const result = stage.kind === 'result' ? stage.result : null;
  const natural = stage.kind === 'result' && (isNatural(stage.coup.player) || isNatural(stage.coup.banker));

  // Dealer up top; players along the near side of the table.
  const dealerPos: [number, number] = [cx, Math.max(g.avatar * 0.9, cy - ry * 1.22)];
  const seatPos = (k: number): [number, number] => {
    const n = ctx.players.length;
    const deg = 150 - ((k + 0.5) * 120) / n;
    const a = (deg * Math.PI) / 180;
    return [
      cx + Math.cos(a) * rx * 1.08,
      Math.min(g.areaH - g.avatar * 0.5 - 26, cy + Math.sin(a) * ry * 1.22),
    ];
  };

  const handArea = (side: 'player' | 'banker') => {
    const cards = visible(side);
    const x = cx + (side === 'player' ? -1 : 1) * rx * 0.5;
    const y = cy - ry * 0.28;
    const win = result === side || result === 'tie';
    return (
      <div
        key={side}
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <div
          style={{
            ...handLabel,
            color: SIDE_COLOR[side],
            boxShadow: win && result ? `0 0 14px ${SIDE_COLOR[side]}` : undefined,
          }}
        >
          {t.side[side]}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', minHeight: cw * 1.4, gap: 3 }}>
          {cards.length === 0
            ? [0, 1].map((k) => <div key={k} style={{ ...slot, width: cw, height: cw * 1.4 }} />)
            : cards.map((c, k) => (
                // The third card lies sideways, as on a real table.
                <div
                  key={`${round}-${side}-${k}`}
                  style={k === 2 ? { transform: 'rotate(90deg)', margin: `0 ${cw * 0.22}px` } : undefined}
                >
                  <FlipCard card={c} w={cw} faceUp back={THEME.back} from={[cx - x, dealerPos[1] - y]} />
                </div>
              ))}
        </div>
        <div className={cards.length ? 'ct-pop' : undefined} key={cards.length} style={totalBubble}>
          {cards.length ? total(cards) : '–'}
        </div>
      </div>
    );
  };

  /** The three printed betting boxes, with each player's chip on their pick. */
  const zones = (
    <div
      style={{
        position: 'absolute',
        left: cx,
        top: cy + ry * 0.58,
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        gap: 6,
        width: rx * 1.45,
      }}
    >
      {(['player', 'tie', 'banker'] as Side[]).map((s) => {
        const on = ctx.players.filter((p) => picks[p.id] === s);
        const won = result === s || (result === 'tie' && s === 'tie');
        const lit = won || (stage.kind === 'bet' && on.length > 0);
        return (
          <button
            key={s}
            type="button"
            disabled={stage.kind !== 'bet' || !solo}
            onClick={() => solo && pick(ctx.players[0]!.id, s)}
            className={won ? 'bc-win' : undefined}
            style={{
              flex: s === 'tie' ? 0.8 : 1,
              minHeight: g.card * 0.95,
              borderRadius: 14,
              border: `2px solid ${SIDE_COLOR[s]}`,
              background: lit ? `${SIDE_COLOR[s]}55` : 'rgba(0,0,0,.18)',
              color: '#fff',
              fontFamily: DISPLAY,
              fontSize: Math.max(11, g.card * 0.24),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              padding: 3,
              cursor: solo && stage.kind === 'bet' ? 'pointer' : 'default',
              transition: 'background 200ms',
            }}
          >
            <span style={{ color: '#fff' }}>{t.side[s]}</span>
            <span style={{ fontSize: Math.max(9, g.card * 0.17), color: 'rgba(255,255,255,.75)' }}>
              {t.odds[s]}
            </span>
            <span style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1 }}>
              {on.map((p) => (
                <span
                  key={p.id}
                  className="ct-pop"
                  style={{
                    ...chip,
                    borderColor: p.color.hex,
                    position: 'relative',
                    left: 0,
                    transform: 'none',
                  }}
                >
                  <Avatar id={p.avatarId} color={p.color.hex} size={14} />
                </span>
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );

  // ---- panel ----
  const panel = (() => {
    if (stage.kind === 'closing' || stage.kind === 'dealing')
      return <div style={{ fontFamily: DISPLAY, fontSize: 16, color: '#dfe8ff' }}>{t.dealing}</div>;
    if (stage.kind === 'result')
      return (
        <>
          <div
            className="bc-bead"
            style={{ fontFamily: DISPLAY, fontSize: 24, color: SIDE_COLOR[stage.result] }}
          >
            {stage.result === 'tie' ? t.tieWins : t.wins(t.side[stage.result])}
            {natural && <span style={{ fontSize: 13, color: '#dfe8ff' }}> · {t.natural}</span>}
          </div>
          <button
            type="button"
            onClick={nextRound}
            style={{ ...tableButton(PINK, '#fff'), fontSize: 17, padding: '9px 22px' }}
          >
            {round + 1 >= rounds ? t.finish : t.next}
          </button>
        </>
      );
    // Betting.
    const dealBtn = (
      <button
        type="button"
        onClick={deal}
        disabled={missing > 0}
        style={{
          ...tableButton(missing > 0 ? '#3a3a4f' : SUN, missing > 0 ? '#aaa' : INK),
          fontSize: 17,
          padding: '9px 22px',
        }}
      >
        {missing > 0 ? t.waiting(missing) : t.deal}
      </button>
    );
    if (solo) {
      const id = ctx.players[0]!.id;
      return (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr 1fr', gap: 6, width: '100%' }}>
            {(['player', 'tie', 'banker'] as Side[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={picks[id] === s}
                onClick={() => pick(id, s)}
                style={{
                  ...tableButton(picks[id] === s ? SIDE_COLOR[s] : '#2a2a3c', '#fff'),
                  borderColor: SIDE_COLOR[s],
                }}
              >
                {t.side[s]}
              </button>
            ))}
          </div>
          {dealBtn}
        </>
      );
    }
    return (
      <>
        <div style={{ display: 'grid', gap: 4, width: '100%', overflowY: 'auto' }}>
          {ctx.players.map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Avatar id={p.avatarId} color={p.color.hex} size={24} />
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 13,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {p.name}
              </span>
              {SIDES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={picks[p.id] === s}
                  onClick={() => pick(p.id, s)}
                  style={{
                    fontFamily: DISPLAY,
                    fontSize: 12,
                    width: 64,
                    padding: '6px 0',
                    borderRadius: 10,
                    border: `2px solid ${SIDE_COLOR[s]}`,
                    background: picks[p.id] === s ? SIDE_COLOR[s] : 'transparent',
                    color: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  {t.side[s]}
                </button>
              ))}
            </div>
          ))}
        </div>
        {dealBtn}
      </>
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
        background: THEME.bg,
        fontFamily: 'Kanit, sans-serif',
        color: '#fff',
        userSelect: 'none',
      }}
    >
      <style>{TABLE_CSS + CARD_CSS + CSS}</style>
      <Felt g={g} theme={THEME} />
      <div
        style={{ position: 'absolute', left: 10, top: 8, fontSize: 11.5, color: '#b8c8e6', lineHeight: 1.35 }}
      >
        <div>{t.round(round + 1, rounds)}</div>
        <div>{t.stake(STAKE)}</div>
        {shuffled && stage.kind === 'bet' && <div>🔀 {t.shuffled}</div>}
      </div>
      <Scoreboard road={road} t={t} style={{ right: g.landscape ? g.panelW + 16 : 8, top: 8 }} />

      {/* The bot dealer at the head of the table. */}
      <div
        style={{
          position: 'absolute',
          left: dealerPos[0],
          top: dealerPos[1],
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          zIndex: 2,
        }}
      >
        <SeatBadge
          name={t.dealerName}
          avatarId="robot"
          color="#d9a441"
          size={g.avatar}
          ring="#d9a441"
          pulse={stage.kind === 'dealing'}
        />
      </div>

      {handArea('player')}
      {handArea('banker')}
      {zones}

      {ctx.players.map((p, k) => {
        const [x, y] = seatPos(k);
        const gain = stage.kind === 'result' ? stage.gains[p.id]! : null;
        return (
          <div
            key={p.id}
            className="ct-seat"
            style={{
              position: 'absolute',
              left: x,
              top: y,
              transform: 'translate(-50%, -50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              zIndex: 3,
            }}
          >
            <SeatBadge
              name={p.name}
              avatarId={p.avatarId}
              color={p.color.hex}
              size={g.avatar * 0.85}
              ring={
                gain !== null && gain > 0
                  ? 'linear-gradient(135deg, #ffe680, #ffb300)'
                  : picks[p.id]
                    ? SIDE_COLOR[picks[p.id]!]
                    : '#2a2a3a'
              }
              sub={`${totals[p.id] ?? 0}`}
            />
            {gain !== null && (
              <div
                className="ct-pop"
                style={{ ...gainTag, color: gain > 0 ? '#7dffb0' : gain < 0 ? '#ff8a9a' : '#ddd' }}
              >
                {gain > 0 ? `+${gain}` : gain < 0 ? `−${Math.abs(gain)}` : t.pushed}
              </div>
            )}
          </div>
        );
      })}

      <div style={panelStyle(g)}>{panel}</div>

      {stage.kind === 'closing' && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: cy - 30,
            width: g.areaW,
            height: 60,
            overflow: 'hidden',
            zIndex: 15,
            pointerEvents: 'none',
          }}
        >
          <div className="bc-curtain" style={curtain}>
            ✋ {t.noMoreBets}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Past results. Folded: the latest beads, the counts and the streak in a small strip.
 * Tap to open the full bead plate with percentages.
 */
function Scoreboard({ road, t, style }: { road: Side[]; t: BacText; style: CSSProperties }) {
  const [open, setOpen] = useState(false);
  const stats = roadStats(road);
  const n = road.length;
  const firstCol = Math.max(0, Math.ceil(n / BEAD_ROWS) - BEAD_COLS);
  const plate = road.slice(firstCol * BEAD_ROWS);
  const pct = (k: number) => (n ? Math.round((k / n) * 100) : 0);
  const counts = (
    <div style={{ display: 'flex', gap: 6, fontFamily: DISPLAY, fontSize: 11, alignItems: 'center' }}>
      {(['player', 'banker', 'tie'] as Side[]).map((s) => (
        <span key={s} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          <span style={{ width: 8, height: 8, borderRadius: 99, background: SIDE_COLOR[s] }} />
          {t.short[s]} {stats.counts[s]}
          {open && <span style={{ color: '#9fb0cc', fontSize: 9.5 }}>{pct(stats.counts[s])}%</span>}
        </span>
      ))}
    </div>
  );
  const streak = stats.streak && stats.streak.length >= 2 && (
    <span style={{ color: stats.streak.side === 'player' ? '#8fbaff' : '#ff9a9a' }}>
      🔥 {t.streak(t.side[stats.streak.side], stats.streak.length)}
    </span>
  );
  return (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      aria-expanded={open}
      style={{
        position: 'absolute',
        zIndex: open ? 12 : 4,
        background: 'rgba(6, 10, 20, .82)',
        border: '1px solid rgba(255,255,255,.14)',
        borderRadius: 12,
        padding: '5px 8px 6px',
        color: '#fff',
        boxShadow: '0 6px 16px rgba(0,0,0,.4)',
        textAlign: 'left',
        fontFamily: 'Kanit, sans-serif',
        cursor: 'pointer',
        ...style,
      }}
    >
      <div style={{ fontSize: 10.5, color: '#b8c8e6', marginBottom: 3 }}>
        📊 {t.road} · {t.games(n)} {open ? '▴' : '▾'}
      </div>
      {open ? (
        <div
          style={{
            display: 'grid',
            gridTemplateRows: `repeat(${BEAD_ROWS}, 14px)`,
            gridAutoFlow: 'column',
            gridAutoColumns: '14px',
            gap: 2,
            padding: 4,
            background: '#f4f1ea',
            borderRadius: 6,
            width: BEAD_COLS * 16 - 2,
            height: BEAD_ROWS * 16 - 2,
            marginBottom: 4,
          }}
        >
          {plate.map((r, i) => (
            <span key={firstCol * BEAD_ROWS + i} style={{ ...beadDot, background: SIDE_COLOR[r] }}>
              {t.short[r]}
            </span>
          ))}
        </div>
      ) : (
        n > 0 && (
          <div style={{ display: 'flex', gap: 2, marginBottom: 3 }}>
            {road.slice(-10).map((r, i, arr) => (
              <span
                key={n - arr.length + i}
                className={i === arr.length - 1 ? 'bc-bead' : undefined}
                style={{ ...beadDot, background: SIDE_COLOR[r] }}
              >
                {t.short[r]}
              </span>
            ))}
          </div>
        )
      )}
      {counts}
      {streak && <div style={{ fontSize: 10.5, marginTop: 2 }}>{streak}</div>}
    </button>
  );
}

const handLabel: CSSProperties = {
  fontFamily: DISPLAY,
  fontSize: 14,
  background: 'rgba(0,0,0,.45)',
  borderRadius: 999,
  padding: '1px 12px',
  transition: 'box-shadow 300ms',
};

const slot: CSSProperties = {
  borderRadius: 6,
  border: '2px dashed rgba(255,255,255,.22)',
  boxSizing: 'border-box',
};

const totalBubble: CSSProperties = {
  minWidth: 34,
  height: 34,
  borderRadius: 999,
  background: '#fff',
  color: INK,
  display: 'grid',
  placeItems: 'center',
  fontFamily: DISPLAY,
  fontSize: 20,
  boxShadow: '0 3px 8px rgba(0,0,0,.4)',
};

const chip: CSSProperties = {
  width: 20,
  height: 20,
  borderRadius: '50%',
  border: '3px solid',
  background: '#fff',
  display: 'grid',
  placeItems: 'center',
  boxSizing: 'border-box',
  overflow: 'hidden',
};

const beadDot: CSSProperties = {
  width: 14,
  height: 14,
  borderRadius: 999,
  color: '#fff',
  fontSize: 8.5,
  fontFamily: DISPLAY,
  display: 'grid',
  placeItems: 'center',
  lineHeight: 1,
};

const gainTag: CSSProperties = {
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

const curtain: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  background:
    'linear-gradient(90deg, transparent, rgba(10,14,28,.92) 15%, rgba(10,14,28,.92) 85%, transparent)',
  color: '#ffd23f',
  fontFamily: DISPLAY,
  fontSize: 26,
  letterSpacing: 1,
};

const CSS = `
@keyframes bc-curtain { 0% { transform: translateX(-100%) } 22% { transform: translateX(0) } 78% { transform: translateX(0) } 100% { transform: translateX(100%) } }
.bc-curtain { animation: bc-curtain ${CURTAIN_MS}ms cubic-bezier(.5,0,.3,1) both }
@keyframes bc-win { 0%, 100% { box-shadow: 0 0 0 0 rgba(255,255,255,.0) } 50% { box-shadow: 0 0 18px 4px rgba(255,255,255,.55) } }
.bc-win { animation: bc-win 1s ease-in-out 3 }
@keyframes bc-bead { from { transform: scale(0) } 70% { transform: scale(1.3) } to { transform: scale(1) } }
.bc-bead { animation: bc-bead 380ms ease-out both }
`;
