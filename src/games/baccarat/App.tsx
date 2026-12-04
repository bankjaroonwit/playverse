import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import type { Card } from '../_shared/cards';
import { CardFace } from '../_shared/CardFace';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, Note, PINK, SOFT, Title, btn, center, shell } from '../_shared/ui';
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
  total,
  type Coup,
  type Side,
} from './logic';
import { TEXT, type BacText } from './text';

const BLUE = '#3a86ff';
const RED = '#e5383b';
const SIDE_COLOR: Record<Side, string> = { player: BLUE, banker: RED, tie: GREEN };
const ROAD_LEN = 18;

type Stage =
  | { kind: 'bet' }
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
    setStage({ kind: 'dealing', coup: dealCoup(() => s.pop()!), shown: 0 });
  };

  // Turn the cards over one by one, then settle.
  useEffect(() => {
    if (stage.kind !== 'dealing') return;
    const { coup, shown } = stage;
    if (shown < coup.order.length) {
      return ctx.timer.after(shown === 0 ? 250 : shown >= 4 ? 900 : 550, () => {
        ctx.audio.play('tap');
        setStage({ kind: 'dealing', coup, shown: shown + 1 });
      });
    }
    return ctx.timer.after(700, () => {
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
      setRoad((r) => [...r, result].slice(-ROAD_LEN));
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

  // Cards visible so far in each hand.
  const coup = stage.kind === 'bet' ? null : stage.coup;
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

  return (
    <div style={{ ...shell, overflow: 'auto', alignItems: 'center', gap: 10 }}>
      <div style={{ fontSize: 13, color: SOFT, textAlign: 'center' }}>
        {t.round(round + 1, rounds)} · {t.stake(STAKE)} · {t.dealer}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: 'min(100%, 400px)' }}>
        <HandPanel side="player" cards={visible('player')} t={t} win={result === 'player'} />
        <HandPanel side="banker" cards={visible('banker')} t={t} win={result === 'banker'} />
      </div>

      <div style={{ minHeight: 30, textAlign: 'center' }}>
        {result ? (
          <div
            className="animate-pop-in"
            style={{ fontFamily: DISPLAY, fontSize: 24, color: SIDE_COLOR[result], lineHeight: 1.2 }}
          >
            {result === 'tie' ? t.tieWins : t.wins(t.side[result])}
            {natural && <span style={{ fontSize: 15, color: SOFT }}> · {t.natural}</span>}
          </div>
        ) : shuffled ? (
          <Note>🔀 {t.shuffled}</Note>
        ) : null}
      </div>

      <Road road={road} t={t} />

      <div style={{ display: 'grid', gap: 6, width: 'min(100%, 400px)' }}>
        {stage.kind === 'bet' && (
          <div style={{ fontSize: 13, color: SOFT, textAlign: 'center' }}>{t.pickSide}</div>
        )}
        {ctx.players.map((p) => {
          const mine = picks[p.id];
          const gain = stage.kind === 'result' ? stage.gains[p.id]! : null;
          return (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                background: '#fff',
                border: `2px solid ${INK}`,
                borderRadius: 14,
                padding: '6px 6px',
              }}
            >
              <Avatar id={p.avatarId} color={p.color.hex} size={28} />
              <span style={{ flex: 1, minWidth: 0, textAlign: 'left', lineHeight: 1.1 }}>
                <span
                  style={{
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {p.name}
                </span>
                <b style={{ fontFamily: DISPLAY, fontSize: 13, color: SOFT }}>{totals[p.id] ?? 0}</b>
              </span>
              {stage.kind === 'bet' ? (
                SIDES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={mine === s}
                    onClick={() => pick(p.id, s)}
                    style={{
                      fontFamily: DISPLAY,
                      fontSize: solo ? 16 : 13,
                      flex: `0 0 ${solo ? 70 : 58}px`,
                      padding: solo ? '10px 0' : '7px 0',
                      borderRadius: 12,
                      border: `2px solid ${SIDE_COLOR[s]}`,
                      background: mine === s ? SIDE_COLOR[s] : '#fff',
                      color: mine === s ? '#fff' : SIDE_COLOR[s],
                      touchAction: 'manipulation',
                      cursor: 'pointer',
                    }}
                  >
                    {t.side[s]}
                  </button>
                ))
              ) : (
                <>
                  <span
                    style={{
                      fontFamily: DISPLAY,
                      fontSize: 13,
                      color: '#fff',
                      background: SIDE_COLOR[mine!],
                      borderRadius: 999,
                      padding: '2px 10px',
                    }}
                  >
                    {t.side[mine!]}
                  </span>
                  <b
                    style={{
                      fontFamily: DISPLAY,
                      width: 76,
                      textAlign: 'right',
                      color: gain === null ? SOFT : gain > 0 ? GREEN : gain < 0 ? PINK : SOFT,
                      fontSize: gain === 0 ? 13 : 18,
                    }}
                  >
                    {gain === null ? '…' : gain > 0 ? `+${gain}` : gain < 0 ? gain : t.pushed}
                  </b>
                </>
              )}
            </div>
          );
        })}
      </div>

      {stage.kind === 'bet' && (
        <button
          type="button"
          onClick={deal}
          disabled={missing > 0}
          style={{ ...btn(missing > 0 ? '#eee' : PINK, missing > 0 ? SOFT : '#fff'), flex: 'none' }}
        >
          {missing > 0 ? t.waiting(missing) : t.deal}
        </button>
      )}
      {stage.kind === 'result' && (
        <button type="button" onClick={nextRound} style={{ ...btn(PINK, '#fff'), flex: 'none' }}>
          {round + 1 >= rounds ? t.finish : t.next}
        </button>
      )}
    </div>
  );
}

function HandPanel({
  side,
  cards,
  t,
  win,
}: {
  side: 'player' | 'banker';
  cards: Card[];
  t: BacText;
  win: boolean;
}) {
  const color = SIDE_COLOR[side];
  return (
    <div
      style={{
        border: `3px solid ${color}`,
        borderRadius: 18,
        background: win ? `${color}22` : '#fff',
        padding: '6px 4px 8px',
        display: 'grid',
        justifyItems: 'center',
        gap: 4,
        transition: 'background 200ms',
      }}
    >
      <div style={{ fontFamily: DISPLAY, color, fontSize: 16 }}>
        {t.side[side]} {win ? '🏆' : ''}
      </div>
      <div style={{ display: 'flex', gap: 3, minHeight: 72, alignItems: 'center' }}>
        {cards.length === 0 ? (
          <>
            <Slot />
            <Slot />
          </>
        ) : (
          cards.map((c, i) => (
            // The third card lies sideways, as on a real table.
            <div
              key={i}
              className="animate-pop-in"
              style={i === 2 ? { transform: 'rotate(90deg)', margin: '0 8px' } : undefined}
            >
              <CardFace card={c} size={46} />
            </div>
          ))
        )}
      </div>
      <div style={{ fontFamily: DISPLAY, fontSize: 30, lineHeight: 1, color: cards.length ? INK : '#ccc' }}>
        {cards.length ? total(cards) : '–'}
      </div>
    </div>
  );
}

function Slot() {
  return <div style={{ width: 46, height: 64, borderRadius: 6, border: '2px dashed #d6d1e6' }} />;
}

function Road({ road, t }: { road: Side[]; t: BacText }) {
  if (road.length === 0) return null;
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}
    >
      <span style={{ fontSize: 12, color: SOFT }}>{t.road}</span>
      {road.map((r, i) => (
        <span
          key={i}
          style={{
            width: 20,
            height: 20,
            borderRadius: 999,
            background: SIDE_COLOR[r],
            color: '#fff',
            fontSize: 11,
            fontFamily: DISPLAY,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {t.short[r]}
        </span>
      ))}
    </div>
  );
}
