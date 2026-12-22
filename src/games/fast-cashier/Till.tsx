import { useEffect, useRef, useState } from 'react';
import type { GameContext, SessionPlayer } from '@/core/game/contract';
import { Burst } from './Burst';
import { CustomerArt } from './Customer';
import { DRAWER, Shift, isNote, moodOf, sum, type Customer, type Ev, type View } from './logic';
import { Money } from './Money';
import type { TEXT } from './text';

const OPEN_MS = 700;
const CAT_MS = 4400;
/** When the cat reaches the tray and swipes. */
const SWIPE_MS = 2000;

interface Fx {
  id: number;
  kind: 'float' | 'stamp' | 'coins' | 'confetti' | 'smoke' | 'flash';
  text?: string;
  color?: string;
}

export function Till({
  ctx,
  t,
  player,
  queue,
  cats,
  seconds,
  hideTotal,
  canReject,
  onOver,
}: {
  ctx: GameContext;
  t: (typeof TEXT)['th'];
  player: SessionPlayer;
  queue: readonly Customer[];
  cats: readonly number[];
  seconds: number;
  hideTotal: boolean;
  canReject: boolean;
  onOver(v: View): void;
}) {
  const shift = useRef<Shift>(null);
  const [v, setV] = useState<View>(() => new Shift(queue, seconds).view());
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState(0);
  const [kick, setKick] = useState(0);
  const [cat, setCat] = useState<{ n: number; shoo: boolean } | null>(null);
  const seq = useRef(0);
  const catRt = useRef({ at: 0, swiped: false, on: false });
  const over = useRef(onOver);
  useEffect(() => {
    over.current = onOver;
  });

  const add = (f: Omit<Fx, 'id'>, ms = 1100) => {
    const id = ++seq.current;
    setFx((l) => [...l, { ...f, id }]);
    ctx.timer.after(ms, () => setFx((l) => l.filter((x) => x.id !== id)));
  };
  const bad = () => {
    setShake((n) => n + 1);
    add({ kind: 'flash' }, 500);
    ctx.audio.play('miss');
    ctx.haptics.vibrate('heavy');
  };

  const handle = (evs: Ev[]) => {
    for (const e of evs) {
      switch (e.type) {
        case 'right':
          add({ kind: 'float', text: `+${e.pts}`, color: '#fde047' });
          if (e.neat) add({ kind: 'float', text: `✨ ${t.neat}`, color: '#a7f3d0' }, 950);
          add({ kind: 'coins' });
          setKick((n) => n + 1);
          ctx.audio.play('score');
          ctx.haptics.vibrate('success');
          break;
        case 'caught':
          add({ kind: 'stamp', text: t.fakeStamp });
          add({ kind: 'float', text: `+${e.pts}`, color: '#fde047' });
          add({ kind: 'confetti' });
          ctx.audio.play('bang');
          ctx.haptics.vibrate('success');
          break;
        case 'wrong':
          // Never the amount: that would give the answer away.
          add({ kind: 'float', text: e.diff > 0 ? t.over : t.short, color: '#fecaca' });
          bad();
          break;
        case 'accused':
          add({ kind: 'float', text: t.accused, color: '#fecaca' });
          bad();
          break;
        case 'fooled':
          add({ kind: 'stamp', text: t.fooled });
          add({ kind: 'float', text: '-100', color: '#fca5a5' });
          add({ kind: 'smoke' });
          bad();
          break;
        case 'left':
          add({ kind: 'float', text: '-30 💢', color: '#fca5a5' });
          add({ kind: 'smoke' });
          bad();
          break;
        case 'extra':
          ctx.audio.play('dryfire');
          ctx.haptics.vibrate('medium');
          break;
        case 'next':
          ctx.audio.play('tap');
          break;
        case 'over':
          ctx.audio.play('bang');
          ctx.haptics.vibrate('heavy');
          setCat(null);
          over.current(shift.current!.view());
          break;
      }
    }
  };
  const act = useRef(handle);
  useEffect(() => {
    act.current = handle;
  });

  // The shift runs on game time, so a pause freezes customers, clock and cat alike.
  useEffect(() => {
    const s = new Shift(queue, seconds);
    shift.current = s;
    let clock = -OPEN_MS;
    let shown = '';
    let catN = 0;
    let lastSec = seconds;
    ctx.audio.play('go');
    return ctx.onFrame((dt) => {
      clock += dt;
      if (clock < 0) return;
      const evs = s.step(dt);
      const c = catRt.current;
      if (catN < cats.length && clock >= cats[catN]!) {
        catN++;
        Object.assign(c, { at: clock, swiped: false, on: true });
        setCat({ n: catN, shoo: false });
        ctx.audio.play('tick');
      }
      if (c.on && !c.swiped && clock - c.at >= SWIPE_MS) {
        c.swiped = true;
        const gone = s.swipe(Math.abs(Math.sin(clock)));
        if (gone !== null) {
          add({ kind: 'float', text: `🐾 -${gone}฿`, color: '#fdba74' });
          ctx.audio.play('dryfire');
          ctx.haptics.vibrate('medium');
          shown = '';
        }
      }
      if (c.on && clock - c.at >= CAT_MS) {
        c.on = false;
        setCat(null);
      }
      if (evs.length) act.current(evs);
      const now = s.view();
      if (now.secs !== lastSec) {
        lastSec = now.secs;
        if (now.secs <= 10 && now.secs > 0) ctx.audio.play('tick');
      }
      const key = `${now.i}|${now.phase}|${Math.round(now.left * 100)}|${now.secs}|${now.price}`;
      if (key !== shown) {
        shown = key;
        setV(now);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one shift per mount
  }, []);

  const sync = () => setV(shift.current!.view());
  const tap = (e: React.PointerEvent, fn: (s: Shift) => void) => {
    e.preventDefault();
    e.stopPropagation();
    if (!shift.current) return;
    fn(shift.current);
    sync();
  };
  const put = (e: React.PointerEvent, m: number) =>
    tap(e, (s) => {
      if (s.put(m)) {
        ctx.audio.play(isNote(m) ? 'click' : 'tap');
        ctx.haptics.vibrate('light');
      } else if (s.view().phase === 'serve') ctx.audio.play('dryfire');
    });
  const shoo = (e: React.PointerEvent) =>
    tap(e, () => {
      if (!catRt.current.on || catRt.current.swiped) return;
      catRt.current.on = false;
      setCat((c) => c && { ...c, shoo: true });
      ctx.audio.play('score');
      ctx.haptics.vibrate('light');
      ctx.timer.after(400, () => setCat((c) => (c?.shoo ? null : c)));
    });

  const c = queue[v.i % queue.length]!;
  const mood = moodOf(v.phase, v.left);
  const serving = v.phase === 'serve';
  const total = sum(v.tray.map((x) => x.v));
  const line = !serving
    ? v.phase === 'happy'
      ? '😊'
      : v.phase === 'angry'
        ? t.walked
        : '😱'
    : v.added && c.extra
      ? `${c.extra.item.icon} ${t.more}`
      : t.lines[c.kind][v.i % 2]!;
  const money = { baht: t.baht, bahtFake: t.bahtFake };

  return (
    <div
      className={`fc-till${v.streak >= 5 ? ' hot' : ''} ${shake ? (shake % 2 ? 'fc-shake' : 'fc-shake2') : ''}`}
    >
      <div className="fc-head">
        <span className="fc-name" style={{ color: player.color.hex }}>
          ● <span>{player.name}</span>
        </span>
        {v.streak > 1 && (
          <span key={v.streak} className="fc-combo">
            🔥 {t.combo(v.streak)}
          </span>
        )}
        <span className={`fc-chip${v.secs <= 10 ? ' hurry' : ''}`}>⏱ {v.secs}</span>
        <span key={`s${v.score}`} className="fc-chip score">
          {v.score.toLocaleString()}
        </span>
      </div>

      <div className="fc-scene">
        <div className="fc-shelves" aria-hidden>
          <div>🧃🍪🥫🍫🧴🍜🧻🥤🍞🧼🍬🥛🧃🍪🥫🍫🧴🍜</div>
          <div>🍜🥤🍞🧼🧸🍬🥛🥫🍪🧃🔋🍫🧴🧻🍜🥤🍞🧼</div>
          <div>🥫🍫🧴🍬🥛🧃🍪🧻🍜🥤🧼🍞🥫🍫🧴🍬🥛🧃</div>
        </div>
        {[2, 1].map((k) => (
          <div key={v.i + k} className={`fc-wait w${k}`}>
            <CustomerArt kind={queue[(v.i + k) % queue.length]!.kind} mood={0} />
          </div>
        ))}
        <div key={`c${v.i}`} className={`fc-cust ${v.phase}${serving && mood === 2 ? ' cross' : ''}`}>
          <CustomerArt kind={c.kind} mood={mood} />
          {mood === 2 && <span className="fc-anger">💢</span>}
        </div>
        <div key={`b${v.i}`} className={`fc-bill${v.added ? ' jump' : ''}`}>
          <div className="fc-line">{line}</div>
          <div className="fc-items">
            {c.items.map((x) => (
              <span key={x.en} title={ctx.locale === 'th' ? x.th : x.en}>
                {x.icon}
              </span>
            ))}
            {v.added && c.extra && <span className="new">{c.extra.item.icon}</span>}
          </div>
          <div className="fc-sum">
            <span>{t.price}</span>
            <b key={v.price} className={v.added ? 'flip' : undefined}>
              {v.price}
            </b>
          </div>
          <div className="fc-sum paid">
            <span>{t.paid}</span>
            <b>{sum(c.paid)}</b>
          </div>
          <div className="fc-paid">
            {c.paid.map((m, k) => (
              <Money key={k} v={m} size="paid" tell={k === 0 ? c.fake : null} {...money} />
            ))}
          </div>
        </div>
      </div>

      <div className="fc-patience">
        <div
          style={{
            transform: `scaleX(${v.left})`,
            background: v.left > 0.55 ? '#4ade80' : v.left > 0.28 ? '#fbbf24' : '#f87171',
          }}
        />
      </div>

      <div className="fc-counter">
        <div className="fc-tray">
          <div className="fc-tray-head">
            <span>{t.tray}</span>
            {v.tray.length > 0 && (
              <button type="button" className="fc-clear" onPointerDown={(e) => tap(e, (s) => s.clear())}>
                {t.clear}
              </button>
            )}
            <b>{hideTotal ? '?' : total} ฿</b>
          </div>
          <div className={`fc-pieces${v.tray.length > 7 ? ' tight' : ''}`}>
            {!v.tray.length && <em>{t.trayHint}</em>}
            {v.tray.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-label={`-${x.v}`}
                className="fc-piece"
                onPointerDown={(e) =>
                  tap(e, (s) => {
                    if (s.take(x.id)) ctx.audio.play('tap');
                  })
                }
              >
                <Money v={x.v} size="tray" {...money} />
              </button>
            ))}
          </div>
        </div>
        <div className="fc-actions">
          {canReject && (
            <button
              type="button"
              className="fc-reject"
              disabled={!serving}
              onPointerDown={(e) => tap(e, (s) => handle(s.reject()))}
            >
              🚫 {t.fake}
            </button>
          )}
          <button
            type="button"
            className={`fc-give${v.tray.length && serving ? ' live' : ''}`}
            disabled={!serving || !v.tray.length}
            onPointerDown={(e) => tap(e, (s) => handle(s.serve()))}
          >
            {t.give}
          </button>
        </div>
        <div key={`k${kick}`} className={`fc-drawer${kick ? ' kick' : ''}`}>
          {DRAWER.map((m) => {
            const none = c.missing.includes(m);
            return (
              <button
                key={m}
                type="button"
                className={`fc-slot${none ? ' none' : ''}`}
                aria-label={`+${m}`}
                disabled={none}
                onPointerDown={(e) => put(e, m)}
              >
                <Money v={m} size="till" {...money} />
                {none && <span className="fc-none">{t.out}</span>}
              </button>
            );
          })}
        </div>
        {cat && (
          <button
            key={`cat${cat.n}`}
            type="button"
            className={`fc-cat${cat.shoo ? ' shoo' : ''}`}
            aria-label={t.shoo}
            onPointerDown={shoo}
          >
            <span>🐈</span>
            {!cat.shoo && <small>{t.shoo}</small>}
          </button>
        )}
      </div>

      {fx.map((f, i) =>
        f.kind === 'float' ? (
          <div key={f.id} className="fc-float" style={{ color: f.color, marginTop: (i % 3) * 46 }}>
            {f.text}
          </div>
        ) : f.kind === 'stamp' ? (
          <div key={f.id} className="fc-stamp">
            {f.text}
          </div>
        ) : f.kind === 'flash' ? (
          <div key={f.id} className="fc-flash" />
        ) : (
          <Burst key={f.id} n={f.kind === 'confetti' ? 30 : 16} kind={f.kind} />
        ),
      )}
      <div className={`fc-shutter${v.phase === 'over' ? ' down' : ''}`}>
        <span>{v.phase === 'over' ? t.closed : '🏪'}</span>
      </div>
    </div>
  );
}
