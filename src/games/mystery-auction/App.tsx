import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { resultFromScores } from '@/core/score';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import {
  INCOME,
  ITEMS,
  START_COINS,
  TRICK_BONUS,
  boxValue,
  finalItems,
  makeBox,
  priceAt,
  settle,
  startPrice,
  type Box,
  type Item,
  type Mods,
} from './logic';
import { TEXT } from './text';

const COUNT_MS = 800;
const HAMMER_MS = 1300;
const ITEM_MS = 1000;
const SUMMARY_MS = 3800;
const CONFETTI = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

type Stage =
  | { kind: 'handoff'; seat: number }
  | { kind: 'peek'; seat: number; open: boolean }
  | { kind: 'talk'; from: number }
  | { kind: 'count'; n: number }
  | { kind: 'live'; from: number; start: number }
  | { kind: 'sold'; buyer: string | null; price: number; shown: number }
  | { kind: 'final' };

interface Fx {
  id: number;
  kind: 'confetti' | 'ring' | 'flash' | 'coins' | 'smoke';
  color: string;
}

type Coins = Record<string, number>;

export function MysteryAuction({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const players = ctx.players;
  const total = Number(ctx.settings.boxes ?? '5');
  const talkMs = Number(ctx.settings.talk ?? '40') * 1000;
  const mods: Mods = {
    swap: ctx.modifiers.includes('swap'),
    blind: ctx.modifiers.includes('blind'),
    wild: ctx.modifiers.includes('wild'),
    gold: ctx.modifiers.includes('gold'),
  };
  const started = life.phase !== 'ready';

  const [boxes] = useState<Box[]>(() =>
    Array.from({ length: total }, () => makeBox(ctx.rng, players.length, mods)),
  );
  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<Stage>({ kind: 'handoff', seat: 0 });
  const [coins, setCoins] = useState<Coins>(() =>
    Object.fromEntries(players.map((p) => [p.id, START_COINS])),
  );
  /** Each player's change from the last sale, for the +N / −N beside their coins. */
  const [change, setChange] = useState<Coins>({});
  const [now, setNow] = useState(0);
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState(0);
  const fxSeq = useRef(0);
  const sold = useRef(false);
  const lastTick = useRef(0);
  const box = boxes[round]!;
  const items = finalItems(box);
  const name = (i: Item) => (ctx.locale === 'th' ? i.th : i.en);

  const burst = (kind: Fx['kind'], color: string, ms = 1500) => {
    const id = ++fxSeq.current;
    setFx((f) => [...f, { id, kind, color }]);
    ctx.timer.after(ms, () => setFx((f) => f.filter((x) => x.id !== id)));
  };

  // Pass the phone round for the secret peeks.
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(players[stage.seat]!.id, { message: t.secret }).then(() => {
      if (alive) setStage({ kind: 'peek', seat: stage.seat, open: false });
    });
    return () => {
      alive = false;
    };
  }, [stage, started, ctx, players, t.secret]);

  const startCount = () => {
    sold.current = false;
    ctx.audio.play('countdown');
    setStage({ kind: 'count', n: 3 });
  };

  // Talking time on the game clock, with ticks for the last five seconds.
  useEffect(() => {
    if (stage.kind !== 'talk') return;
    lastTick.current = 0;
    const off = ctx.onFrame(() => {
      const at = ctx.timer.now();
      setNow(at);
      const left = Math.ceil((stage.from + talkMs - at) / 1000);
      if (left <= 5 && left > 0 && left !== lastTick.current) {
        lastTick.current = left;
        ctx.audio.play('tick');
      }
    });
    const cancel = ctx.timer.after(Math.max(0, stage.from + talkMs - ctx.timer.now()), startCount);
    return () => {
      off();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clock per talk
  }, [stage]);

  useEffect(() => {
    if (stage.kind !== 'count') return;
    return ctx.timer.after(COUNT_MS, () => {
      if (stage.n > 1) {
        ctx.audio.play('tick');
        ctx.haptics.vibrate('light');
        return setStage({ kind: 'count', n: stage.n - 1 });
      }
      const from = ctx.timer.now();
      ctx.audio.play('go');
      ctx.haptics.vibrate('medium');
      setNow(from);
      setStage({ kind: 'live', from, start: startPrice(Object.values(coins), box.gold) });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one step per number
  }, [stage]);

  /** The hammer falls. The first tap wins; later ones find it already sold. */
  const sell = (buyer: string | null, price: number) => {
    if (sold.current) return;
    sold.current = true;
    ctx.audio.play(buyer ? 'bang' : 'dryfire');
    ctx.haptics.vibrate(buyer ? 'heavy' : 'light');
    if (buyer) {
      burst('ring', players.find((p) => p.id === buyer)!.color.hex, 900);
      setShake((n) => n + 1);
    }
    setStage({ kind: 'sold', buyer, price, shown: 0 });
  };

  // The price falls every frame until somebody buys or it hits zero.
  useEffect(() => {
    if (stage.kind !== 'live') return;
    let step = Math.ceil(stage.start / 10);
    return ctx.onFrame(() => {
      const at = ctx.timer.now();
      setNow(at);
      const p = priceAt(stage.start, at - stage.from, box.curve);
      if (Math.ceil(p / 10) < step) {
        step = Math.ceil(p / 10);
        ctx.audio.play('tick');
      }
      if (p <= 0) sell(null, 0);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clock per auction
  }, [stage]);

  // The reveal: items pop out one by one, then the money moves.
  useEffect(() => {
    if (stage.kind !== 'sold' || stage.shown >= items.length) return;
    return ctx.timer.after(stage.shown === 0 ? HAMMER_MS : ITEM_MS, () => {
      const shown = stage.shown + 1;
      const item = items[stage.shown]!;
      ctx.audio.play(item.value > 0 ? 'score' : 'miss');
      ctx.haptics.vibrate(item.value > 0 ? 'light' : 'medium');
      if (item.id === 'bomb') {
        burst('flash', '#ff7b00', 600);
        ctx.audio.play('bang');
        setShake((n) => n + 1);
      }
      setStage({ ...stage, shown });
      if (shown < items.length) return;
      const value = boxValue(box);
      const after = settle(coins, stage.buyer, stage.price, value);
      setCoins(after);
      setChange(Object.fromEntries(players.map((p) => [p.id, after[p.id]! - coins[p.id]!])));
      const profit = value - stage.price;
      if (stage.buyer === null) return;
      if (profit > 0) {
        const color = players.find((p) => p.id === stage.buyer)!.color.hex;
        burst('confetti', color, 2200);
        burst('coins', '#ffd60a', 1800);
        ctx.audio.play('win');
        ctx.haptics.vibrate('success');
      } else if (profit < 0) {
        burst('flash', '#e5383b', 600);
        burst('smoke', '#6b7280', 1600);
        setShake((n) => n + 1);
        ctx.haptics.vibrate('error');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one step per item
  }, [stage]);

  useEffect(() => {
    if (stage.kind !== 'final') return;
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    return ctx.timer.after(SUMMARY_MS, () =>
      ctx.finish(resultFromScores(coins, { scoreUnit: 'points', stats: { boxes: total } })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once at the end
  }, [stage]);

  const openBox = (seat: number) => {
    const i = box.sees[seat];
    ctx.audio.play(i === null || i === undefined ? 'dryfire' : 'cock');
    ctx.haptics.vibrate('medium');
    setStage({ kind: 'peek', seat, open: true });
  };

  const closeBox = (seat: number) => {
    ctx.audio.play('click');
    if (seat + 1 < players.length) return setStage({ kind: 'handoff', seat: seat + 1 });
    const from = ctx.timer.now();
    setNow(from);
    setStage({ kind: 'talk', from });
  };

  const next = () => {
    if (round + 1 >= total) {
      burst('confetti', '#ffd60a', 3000);
      return setStage({ kind: 'final' });
    }
    ctx.audio.play('tap');
    setRound(round + 1);
    setChange({});
    setCoins((c) => Object.fromEntries(Object.entries(c).map(([id, n]) => [id, n + INCOME])));
    setStage({ kind: 'handoff', seat: 0 });
  };

  // ---------------------------------------------------------------------------

  const purse = (
    <div className="ma-purse">
      {players.map((p) => {
        const d = change[p.id] ?? 0;
        return (
          <span key={p.id} className="ma-chip" style={{ borderColor: p.color.hex }}>
            <Avatar id={p.avatarId} color={p.color.hex} size={20} />
            <span className="ma-name">{p.name}</span>
            <b key={coins[p.id]}>🪙{coins[p.id]}</b>
            {d !== 0 && (
              <em key={`${round}${d}`} className={d > 0 ? 'up' : 'down'}>
                {d > 0 ? `+${d}` : d}
              </em>
            )}
          </span>
        );
      })}
    </div>
  );
  const goldTag = box.gold && <div className="ma-gold-tag">{t.gold}</div>;

  let body: ReactNode = null;
  if (!started) {
    body = (
      <>
        <div className="ma-box idle">📦</div>
        <div className="ma-rules">
          {t.howTo.map((line, i) => (
            <div key={line} style={{ animationDelay: `${i * 90}ms` }}>
              {line}
            </div>
          ))}
        </div>
      </>
    );
  } else if (stage.kind === 'peek') {
    const p = players[stage.seat]!;
    const seen = box.sees[stage.seat] ?? null;
    const item = seen === null ? null : box.items[seen]!;
    body = (
      <>
        <div className="ma-tag" style={{ color: p.color.hex }}>
          ● {p.name} · {t.box(round + 1, total)}
        </div>
        {goldTag}
        {(!stage.open || item) && <div className="ma-title">{stage.open ? t.youSaw : t.peekTitle}</div>}
        {stage.open ? (
          <div className={`ma-card big${item ? (item.value > 0 ? ' good' : ' bad') : ''}`}>
            {item ? (
              <>
                <span className="ma-emoji">{item.emoji}</span>
                <b>{name(item)}</b>
                <strong>{signed(item.value)}</strong>
              </>
            ) : (
              <>
                <span className="ma-emoji">🙈</span>
                <b>{t.blind}</b>
                <small>{t.blindSub}</small>
              </>
            )}
          </div>
        ) : (
          <button type="button" className="ma-boxbtn" onClick={() => openBox(stage.seat)}>
            <span className={`ma-box wiggle${box.gold ? ' gold' : ''}`}>📦</span>
            {t.tapPeek}
          </button>
        )}
        {stage.open && (
          <button type="button" className="ma-btn pink" onClick={() => closeBox(stage.seat)}>
            {t.gotIt}
          </button>
        )}
      </>
    );
  } else if (stage.kind === 'talk') {
    const left = Math.max(0, stage.from + talkMs - now);
    const secs = Math.ceil(left / 1000);
    body = (
      <>
        {purse}
        <div className="ma-tag">
          {t.box(round + 1, total)} · {t.inside(items.length)}
        </div>
        {goldTag}
        <div className="ma-title">🗣️ {t.talk}</div>
        <div className="ma-sub">{t.talkSub}</div>
        <div className={`ma-clock${secs <= 5 ? ' hurry' : ''}`}>
          <i style={{ width: `${(left / talkMs) * 100}%` }} />
          <b>{secs}</b>
        </div>
        {box.swap && <div className="ma-warn">{t.swapWarn}</div>}
        <div className="ma-list">
          <small>{t.list}</small>
          <div>
            {ITEMS.map((i) => (
              <span key={i.id} className={i.value > 0 ? 'good' : 'bad'}>
                {i.emoji} {signed(i.value)}
              </span>
            ))}
          </div>
        </div>
        <button type="button" className="ma-btn pink" onClick={startCount}>
          {t.startNow}
        </button>
      </>
    );
  } else if (stage.kind === 'count' || stage.kind === 'live') {
    const live = stage.kind === 'live';
    const price = live ? priceAt(stage.start, now - stage.from, box.curve) : 0;
    const share = live ? price / stage.start : 1;
    body = (
      <>
        <div className="ma-tag">{t.box(round + 1, total)}</div>
        {goldTag}
        {box.swap && <div className="ma-warn">{t.swapped}</div>}
        <div className={`ma-box ${live ? 'tremble' : 'wiggle'}${box.gold ? ' gold' : ''}`}>📦</div>
        {live ? (
          <div className="ma-price" style={{ '--heat': 1 - share } as CSSProperties}>
            🪙 {price}
          </div>
        ) : (
          <div key={stage.n} className="ma-count">
            {stage.n}
          </div>
        )}
        <div className="ma-bar">
          <i style={{ width: `${share * 100}%` }} />
        </div>
        {!live && <div className="ma-sub">{t.getReady}</div>}
        <div className="ma-bids">
          {players.map((p) => {
            const can = live && coins[p.id]! >= price;
            return (
              <button
                key={p.id}
                type="button"
                disabled={!can}
                className={`ma-bid${can ? ' can' : ''}`}
                style={{ '--c': p.color.hex } as CSSProperties}
                onPointerDown={() => can && sell(p.id, price)}
              >
                <Avatar id={p.avatarId} color={p.color.hex} size={34} />
                <span className="ma-name">{p.name}</span>
                <b>{live && !can ? t.tooDear : t.buy}</b>
                <small>🪙 {coins[p.id]}</small>
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (stage.kind === 'sold') {
    const buyer = players.find((p) => p.id === stage.buyer);
    const done = stage.shown >= items.length;
    const value = boxValue(box, stage.shown);
    const profit = value - stage.price;
    body = (
      <>
        {purse}
        {goldTag}
        {!done && <div className="ma-hammer">🔨</div>}
        <div className="ma-title" style={{ color: buyer?.color.hex }}>
          {buyer ? t.sold(buyer.name, stage.price) : t.unsold}
        </div>
        <div className="ma-items">
          {items.map((item, i) => {
            if (i >= stage.shown)
              return (
                <div key={i} className="ma-card hidden">
                  ?
                </div>
              );
            const swapped = box.swap?.index === i;
            const witnesses = players.filter((_, seat) => box.sees[seat] === i);
            return (
              <div key={`o${i}`} className={`ma-card ${item.value > 0 ? 'good' : 'bad'}`}>
                <span className="ma-emoji">{item.emoji}</span>
                <b>{name(item)}</b>
                <strong>{signed(item.value)}</strong>
                {swapped && (
                  <small>
                    🔀 <s>{box.items[i]!.emoji}</s>
                  </small>
                )}
                <small>
                  {witnesses.length ? `👀 ${witnesses.map((p) => p.name).join(', ')}` : t.nobodySaw}
                </small>
              </div>
            );
          })}
        </div>
        <div className="ma-worth">
          {t.worth} <b key={value}>{signed(value)}</b>
          {box.gold && ' (×2)'}
        </div>
        {done && (
          <>
            <div className={`ma-verdict ${buyer ? (profit > 0 ? 'good' : profit < 0 ? 'bad' : '') : ''}`}>
              {buyer
                ? profit > 0
                  ? t.profit(profit)
                  : profit < 0
                    ? t.loss(profit)
                    : t.even
                : value > 0
                  ? t.missedGood(value)
                  : t.missedBad}
            </div>
            {buyer && profit < 0 && <div className="ma-sub">😈 {t.bonus(TRICK_BONUS)}</div>}
            <button type="button" className="ma-btn pink" onClick={next}>
              {round + 1 >= total ? t.finish : t.next}
            </button>
          </>
        )}
      </>
    );
  } else if (stage.kind === 'final') {
    const rows = [...players].sort((a, b) => coins[b.id]! - coins[a.id]!);
    body = (
      <>
        <div className="ma-title big">👑 {t.final}</div>
        {rows.map((p, i) => {
          const place = rows.findIndex((x) => coins[x.id] === coins[p.id]);
          return (
            <div
              key={p.id}
              className="ma-row"
              style={{ borderColor: p.color.hex, animationDelay: `${(rows.length - 1 - i) * 260}ms` }}
            >
              <span>
                {['🥇', '🥈', '🥉'][place] ?? `${place + 1}.`} {p.name}
              </span>
              <b>🪙 {coins[p.id]}</b>
            </div>
          );
        })}
      </>
    );
  }

  return (
    <div className="ma-root" data-full-motion>
      <style>{CSS}</style>
      <div className="ma-rays" />
      <div className={`ma-stage${shake ? (shake % 2 ? ' ma-shake' : ' ma-shake2') : ''}`}>{body}</div>
      {fx.map((f) => (
        <Burst key={f.id} fx={f} />
      ))}
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Burst({ fx }: { fx: Fx }) {
  if (fx.kind === 'ring') return <div className="ma-ring" style={{ borderColor: fx.color }} />;
  if (fx.kind === 'flash') return <div className="ma-flash" style={{ background: fx.color }} />;
  const n = fx.kind === 'confetti' ? 44 : fx.kind === 'coins' ? 16 : 10;
  return (
    <div className={`ma-burst ${fx.kind}`}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const d = 28 + (i % 5) * 9;
        return (
          <i
            key={i}
            style={
              {
                '--dx': `${Math.cos(a) * d}vmin`,
                '--dy': `${Math.sin(a) * d - (fx.kind === 'smoke' ? 25 : 0)}vmin`,
                background:
                  fx.kind === 'coins'
                    ? undefined
                    : fx.kind === 'smoke' || i % 4 === 0
                      ? fx.color
                      : CONFETTI[i % 5],
                animationDelay: `${(i % 4) * 40}ms`,
              } as CSSProperties
            }
          >
            {fx.kind === 'coins' ? '🪙' : null}
          </i>
        );
      })}
    </div>
  );
}

const CSS = `
.ma-root { position: absolute; inset: 0; overflow: hidden; container-type: size; font-family: Kanit, sans-serif; color: #fff; user-select: none;
  background: radial-gradient(ellipse at 50% 30%, #7c2d12 0%, #3b1010 55%, #150505 100%); }
.ma-rays { position: absolute; left: 50%; top: 32%; width: 220vmax; height: 220vmax; margin: -110vmax; pointer-events: none; opacity: .12;
  background: repeating-conic-gradient(#ffd60a 0 8deg, transparent 8deg 20deg); animation: ma-spin 60s linear infinite; }
.ma-stage { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 10px; padding: 12px; overflow-x: hidden; overflow-y: auto; text-align: center; }
.ma-stage > * { flex-shrink: 0; }
.ma-purse { display: flex; flex-wrap: wrap; gap: 5px; justify-content: center; font-size: 13px; }
.ma-chip { position: relative; display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px 2px 3px; border-radius: 999px; border: 2px solid; background: rgba(0,0,0,.4); }
.ma-chip b { color: #fde047; animation: ma-bump .4s ease-out both; }
.ma-chip em { font-style: normal; font-weight: 700; animation: ma-pop .4s cubic-bezier(.3,1.8,.5,1) both; }
.ma-chip em.up { color: #4ade80; } .ma-chip em.down { color: #fca5a5; }
.ma-name { max-width: 90px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ma-tag { font-family: Mitr, Kanit, sans-serif; font-size: 15px; padding: 2px 14px; border-radius: 999px; background: rgba(0,0,0,.45); }
.ma-gold-tag { font-family: Mitr, Kanit, sans-serif; font-size: 15px; padding: 3px 14px; border-radius: 999px; color: #451a03; background: linear-gradient(100deg, #fde047, #f59e0b, #fff7c2, #f59e0b); background-size: 300% 100%; animation: ma-shimmer 2s linear infinite; }
.ma-title { font-family: Mitr, Kanit, sans-serif; font-size: clamp(22px, 7vmin, 30px); line-height: 1.2; text-shadow: 0 2px 8px #000; animation: ma-pop .4s cubic-bezier(.3,1.6,.5,1) both; }
.ma-title.big { font-size: clamp(26px, 8vmin, 38px); color: #fde047; }
.ma-sub { color: #fed7aa; font-size: 16px; }
.ma-warn { color: #fde047; font-size: 15px; animation: ma-blink 1s ease-in-out infinite; }
.ma-rules { display: grid; gap: 8px; text-align: left; font-size: 17px; max-width: 360px; }
.ma-rules div { padding: 7px 12px; border-radius: 14px; background: rgba(0,0,0,.35); animation: ma-slide .4s ease-out both; }
.ma-box { display: inline-block; font-size: clamp(84px, 30vmin, 140px); line-height: 1.1; filter: drop-shadow(0 10px 14px rgba(0,0,0,.6)); }
.ma-box.gold { filter: sepia(1) saturate(4) hue-rotate(-5deg) brightness(1.2) drop-shadow(0 0 18px #fde047); }
.ma-box.idle { animation: ma-bob 1s ease-in-out infinite alternate; }
.ma-box.wiggle { animation: ma-wiggle 1.4s ease-in-out infinite; }
.ma-box.tremble { animation: ma-tremble .14s linear infinite; font-size: clamp(64px, 22vmin, 110px); }
.ma-boxbtn { display: flex; flex-direction: column; align-items: center; gap: 10px; border: 0; background: none; color: #fff; font-family: Mitr, Kanit, sans-serif; font-size: 20px; cursor: pointer; touch-action: manipulation; }
.ma-card { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-width: 0; padding: 8px 6px; border-radius: 18px; border: 3px solid #fff; background: rgba(0,0,0,.45); animation: ma-flip .5s cubic-bezier(.3,1.5,.5,1) both; }
.ma-card b { font-family: Mitr, Kanit, sans-serif; font-size: 16px; line-height: 1.15; }
.ma-card strong { font-family: Mitr, Kanit, sans-serif; font-size: 22px; line-height: 1.1; }
.ma-card small { font-size: 12.5px; color: #fed7aa; overflow-wrap: anywhere; }
.ma-card.good { border-color: #4ade80; background: rgba(20,83,45,.75); box-shadow: 0 0 18px rgba(74,222,128,.45); } .ma-card.good strong { color: #86efac; }
.ma-card.bad { border-color: #f87171; background: rgba(127,29,29,.75); box-shadow: 0 0 18px rgba(248,113,113,.4); } .ma-card.bad strong { color: #fca5a5; }
.ma-card.hidden { font-family: Mitr, Kanit, sans-serif; font-size: 34px; color: rgba(255,255,255,.4); border-style: dashed; border-color: rgba(255,255,255,.35); animation: none; }
.ma-card.big { width: min(72vw, 250px); padding: 20px 14px; } .ma-card.big .ma-emoji { font-size: 84px; } .ma-card.big b { font-size: 24px; } .ma-card.big strong { font-size: 40px; } .ma-card.big small { font-size: 15px; }
.ma-emoji { font-size: 40px; line-height: 1.15; }
.ma-items { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: minmax(116px, auto); gap: 8px; width: min(100%, 340px); }
.ma-items > :last-child:nth-child(odd) { grid-column: 1 / -1; justify-self: center; width: calc(50% - 4px); }
.ma-clock { position: relative; width: min(100%, 320px); height: 34px; border-radius: 17px; overflow: hidden; background: rgba(0,0,0,.45); border: 2px solid rgba(255,255,255,.5); }
.ma-clock i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #f59e0b, #fde047); }
.ma-clock b { position: relative; font-family: Mitr, Kanit, sans-serif; font-size: 20px; line-height: 30px; text-shadow: 0 1px 3px #000, 0 0 6px #000; }
.ma-clock.hurry { animation: ma-pulse .5s ease-in-out infinite; } .ma-clock.hurry i { background: #ef4444; }
.ma-list { max-width: 340px; padding: 8px; border-radius: 16px; background: rgba(0,0,0,.35); }
.ma-list div { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; margin-top: 4px; }
.ma-list span { font-size: 14px; padding: 1px 8px; border-radius: 999px; } .ma-list .good { background: rgba(22,163,74,.55); } .ma-list .bad { background: rgba(185,28,28,.6); }
.ma-count { font-family: Mitr, Kanit, sans-serif; font-size: 72px; font-weight: 800; line-height: 1; color: #fde047; animation: ma-slam .4s cubic-bezier(.2,1.8,.4,1) both; }
.ma-price { font-family: Mitr, Kanit, sans-serif; font-size: 64px; font-weight: 800; line-height: 1.12; font-variant-numeric: tabular-nums; color: #fde047; text-shadow: 0 4px 0 #451a03, 0 0 calc(var(--heat) * 36px) #ff7b00; transform: scale(calc(1 + var(--heat) * .15)); }
.ma-bar { width: min(100%, 320px); height: 12px; border-radius: 6px; overflow: hidden; background: rgba(0,0,0,.5); } .ma-bar i { display: block; height: 100%; background: linear-gradient(90deg, #ef4444, #fde047); }
.ma-bids { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; width: min(100%, 360px); }
.ma-bids > :last-child:nth-child(odd) { grid-column: 1 / -1; }
.ma-bid { position: relative; display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 10px; min-height: 84px; padding: 6px 10px; border-radius: 20px; border: 4px solid var(--c); background: color-mix(in srgb, var(--c) 45%, #1a0505); color: #fff; text-align: left; opacity: .45; cursor: pointer; touch-action: none; font-family: Mitr, Kanit, sans-serif; }
.ma-bid > :first-child { grid-row: 1 / 4; } .ma-bid .ma-name { font-size: 15px; } .ma-bid b { font-size: 22px; line-height: 1.1; } .ma-bid small { font-size: 13px; color: #fde047; }
.ma-bid:not(.can) b { font-size: 15px; }
.ma-bid.can { opacity: 1; background: var(--c); box-shadow: 0 5px 0 rgba(0,0,0,.5), 0 0 16px var(--c); text-shadow: 0 1px 3px rgba(0,0,0,.7); animation: ma-ready .35s cubic-bezier(.3,1.8,.5,1) both; }
.ma-hammer { font-size: 54px; line-height: 1; transform-origin: 80% 90%; animation: ma-hammer .55s cubic-bezier(.5,0,.8,.5) both; }
.ma-worth { font-family: Mitr, Kanit, sans-serif; font-size: 19px; } .ma-worth b { display: inline-block; font-size: 28px; color: #fde047; animation: ma-bump .4s ease-out both; }
.ma-verdict { font-family: Mitr, Kanit, sans-serif; font-size: clamp(22px, 7vmin, 32px); animation: ma-slam .45s cubic-bezier(.2,1.8,.4,1) both; }
.ma-verdict.good { color: #4ade80; text-shadow: 0 0 18px rgba(74,222,128,.7); } .ma-verdict.bad { color: #fca5a5; text-shadow: 0 0 18px rgba(248,113,113,.8); }
.ma-btn { font-family: Mitr, Kanit, sans-serif; font-size: 20px; padding: 10px 24px; border-radius: 18px; border: 3px solid #fff; color: #fff; background: #ff4d8d; box-shadow: 0 5px 0 rgba(0,0,0,.5); cursor: pointer; touch-action: manipulation; animation: ma-pop .4s cubic-bezier(.3,1.6,.5,1) both; }
.ma-btn:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(0,0,0,.5); }
.ma-row { display: flex; justify-content: space-between; gap: 14px; width: min(100%, 330px); padding: 8px 16px; border-radius: 16px; border: 3px solid; background: rgba(0,0,0,.45); font-family: Mitr, Kanit, sans-serif; font-size: 20px; animation: ma-pop .45s cubic-bezier(.3,1.7,.5,1) both; } .ma-row b { color: #fde047; }
.ma-ring { position: absolute; left: 50%; top: 40%; width: 50vmin; height: 50vmin; margin: -25vmin; border-radius: 50%; border: 8px solid; pointer-events: none; animation: ma-ring .8s ease-out both; }
.ma-flash { position: absolute; inset: 0; pointer-events: none; animation: ma-fade .6s ease-out both; }
.ma-burst { position: absolute; left: 50%; top: 45%; pointer-events: none; }
.ma-burst i { position: absolute; width: 10px; height: 10px; margin: -5px; border-radius: 2px; font-style: normal; animation: ma-fly 1.4s cubic-bezier(.2,.8,.3,1) both; }
.ma-burst.coins i { font-size: 28px; } .ma-burst.smoke i { width: 70px; height: 70px; margin: -35px; border-radius: 50%; filter: blur(12px); opacity: .7; }
.ma-shake { animation: ma-shake .45s linear; } .ma-shake2 { animation: ma-shake2 .45s linear; }
/* Short screens: every bid button must stay in view, or the race to tap isn't fair. */
@container (max-height: 680px) {
  .ma-stage { gap: 6px; padding: 8px 12px; }
  .ma-box.tremble, .ma-box.wiggle { font-size: 54px; }
  .ma-boxbtn .ma-box.wiggle { font-size: 100px; }
  .ma-count, .ma-price { font-size: 44px; }
  .ma-bids { gap: 7px; }
  .ma-bid { min-height: 0; padding: 3px 10px; border-radius: 16px; }
  .ma-bid .ma-name { font-size: 14px; line-height: 1.3; } .ma-bid b { font-size: 19px; } .ma-bid small { line-height: 1.3; }
  .ma-gold-tag, .ma-warn { font-size: 13px; }
  .ma-items { grid-auto-rows: minmax(84px, auto); gap: 6px; }
  .ma-items .ma-card { padding: 4px; } .ma-items .ma-emoji { font-size: 27px; } .ma-items strong { font-size: 18px; } .ma-items b { font-size: 14px; }
  .ma-purse { font-size: 12px; gap: 3px; }
  .ma-hammer { font-size: 34px; }
  .ma-title { font-size: 21px; } .ma-verdict { font-size: 22px; }
  .ma-btn { font-size: 18px; padding: 7px 22px; }
}
@container (max-height: 500px) {
  .ma-box.tremble, .ma-box.wiggle { font-size: 34px; }
  .ma-count, .ma-price { font-size: 32px; }
}
@keyframes ma-spin { to { transform: rotate(360deg) } }
@keyframes ma-shimmer { to { background-position: -300% 0 } }
@keyframes ma-pop { 0% { transform: scale(0); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes ma-slide { 0% { transform: translateX(-24px); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes ma-bump { 0% { transform: scale(1.5) } 100% { transform: none } }
@keyframes ma-blink { 50% { opacity: .5 } }
@keyframes ma-pulse { 50% { transform: scale(1.05) } }
@keyframes ma-bob { to { transform: translateY(-12px) rotate(5deg) } }
@keyframes ma-wiggle { 0%, 60%, 100% { transform: none } 70% { transform: rotate(-9deg) scale(1.05) } 80% { transform: rotate(8deg) scale(1.05) } 90% { transform: rotate(-5deg) } }
@keyframes ma-tremble { 0%, 100% { transform: translate(-2px, 1px) rotate(-1deg) } 50% { transform: translate(2px, -1px) rotate(1deg) } }
@keyframes ma-flip { 0% { transform: rotateY(90deg) scale(.6) } 100% { transform: none } }
@keyframes ma-slam { 0% { transform: scale(2.6); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes ma-ready { 0% { transform: scale(.85) } 100% { transform: none } }
@keyframes ma-hammer { 0% { transform: rotate(70deg) scale(1.4) } 60% { transform: rotate(-35deg) scale(1.2) } 100% { transform: none } }
@keyframes ma-ring { 0% { transform: scale(.2); opacity: 1 } 100% { transform: scale(2); opacity: 0 } }
@keyframes ma-fade { 0% { opacity: .55 } 100% { opacity: 0 } }
@keyframes ma-fly { 0% { transform: none; opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) rotate(400deg) scale(.6); opacity: 0 } }
@keyframes ma-shake { 0%,100% { transform: none } 20% { transform: translateX(-10px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(3px) } }
@keyframes ma-shake2 { 0%,100% { transform: none } 20% { transform: translateX(-10px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(3px) } }
`;
