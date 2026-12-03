import { useEffect, useRef, useState } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PINK, SOFT } from '../_shared/ui';
import {
  CHAOS,
  CHAOS_MS,
  MAX_BOOST,
  START,
  TAXMAN_TAPS,
  UPGRADES,
  canBuy,
  chaosGap,
  cost,
  perSecond,
  perTap,
  rainCoin,
  tax,
  type Chaos,
  type Levels,
  type Upgrade,
} from './logic';

const T = {
  th: {
    wallet: 'กระเป๋า',
    earned: 'หาได้ทั้งหมด',
    tap: 'กด!',
    up: {
      finger: ['💪 นิ้วเหล็ก', '+1 ต่อการกด'],
      robot: ['🤖 หุ่นกด', '+1.5 ต่อวินาที'],
      boost: ['✨ ตัวคูณ', 'ทุกอย่าง ×1.5'],
    } as Record<Upgrade, [string, string]>,
    max: 'เต็มแล้ว',
    chaos: {
      runaway: '🏃 ปุ่มหนี! ไล่กดให้ทัน',
      rain: '🌧️ ฝนเหรียญ! แตะเหรียญที่ร่วง',
      taxman: `🧾 สรรพากรมา! แตะไล่ ${TAXMAN_TAPS} ครั้ง`,
      fever: '🔥 ฟีเวอร์! ได้ ×3',
    } as Record<Chaos, string>,
    taxed: (n: number) => `โดนเก็บภาษี −${n}`,
    saved: 'ไล่สรรพากรสำเร็จ!',
    perSec: (n: string) => `${n}/วิ`,
  },
  en: {
    wallet: 'Wallet',
    earned: 'Total earned',
    tap: 'TAP!',
    up: {
      finger: ['💪 Iron finger', '+1 per tap'],
      robot: ['🤖 Tap-bot', '+1.5 per second'],
      boost: ['✨ Multiplier', 'Everything ×1.5'],
    } as Record<Upgrade, [string, string]>,
    max: 'MAX',
    chaos: {
      runaway: '🏃 Runaway button! Chase it',
      rain: '🌧️ Coin rain! Tap the falling coins',
      taxman: `🧾 The taxman! Tap him ${TAXMAN_TAPS} times`,
      fever: '🔥 Fever! ×3',
    } as Record<Chaos, string>,
    taxed: (n: number) => `Taxed −${n}`,
    saved: 'Taxman chased off!',
    perSec: (n: string) => `${n}/s`,
  },
} as const;

interface Coin {
  id: number;
  x: number;
  y: number;
  v: number;
}

interface View {
  wallet: number;
  earned: number;
  levels: Levels;
  chaos: Chaos | null;
  button: { x: number; y: number };
  coins: Coin[];
  taxmanHits: number;
  note: string;
  pressed: number;
}

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const mods = {
    chaos2: ctx.modifiers.includes('chaos'),
    greedyTax: ctx.modifiers.includes('greedyTax'),
    noShop: ctx.modifiers.includes('noShop'),
  };
  const limit = Number(ctx.settings.time ?? '45') * 1000;
  const g = useRef({
    wallet: 0,
    earned: 0,
    levels: { ...START },
    chaos: null as Chaos | null,
    chaosUntil: 0,
    nextChaos: chaosGap(ctx.rng, mods.chaos2),
    button: { x: 0.5, y: 0.5 },
    coins: [] as Coin[],
    coinId: 1,
    nextCoin: 0,
    taxmanHits: 0,
    note: '',
    noteUntil: 0,
    elapsed: 0,
    over: false,
    pressed: 0,
  });
  const snapshot = (): View => {
    const s = g.current;
    return {
      wallet: s.wallet,
      earned: s.earned,
      levels: { ...s.levels },
      chaos: s.chaos,
      button: { ...s.button },
      coins: s.coins.map((c) => ({ ...c })),
      taxmanHits: s.taxmanHits,
      note: s.note,
      pressed: s.pressed,
    };
  };
  const [view, setView] = useState<View>(() => ({
    wallet: 0,
    earned: 0,
    levels: { ...START },
    chaos: null,
    button: { x: 0.5, y: 0.5 },
    coins: [],
    taxmanHits: 0,
    note: '',
    pressed: 0,
  }));
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);
  const runningRef = useLatest(running);
  const shopOn = !mods.noShop;

  const earn = (n: number) => {
    const s = g.current;
    s.wallet += n;
    s.earned += n;
    scoreRef.current(Math.floor(s.earned));
  };
  const note = (text: string) => {
    g.current.note = text;
    g.current.noteUntil = g.current.elapsed + 1400;
  };

  useEffect(() => {
    const off = ctx.onFrame((dt) => {
      const s = g.current;
      if (s.over) return;
      s.elapsed += dt;
      const sec = dt / 1000;
      const fever = s.chaos === 'fever';
      // No-shop runs get a free finger level every 10 s so the numbers still climb.
      if (mods.noShop) s.levels.finger = Math.floor(s.elapsed / 10_000);
      earn(perSecond(s.levels, fever) * sec);

      if (s.chaos && s.elapsed >= s.chaosUntil) {
        if (s.chaos === 'taxman' && s.taxmanHits < TAXMAN_TAPS) {
          const lost = tax(s.wallet, mods.greedyTax);
          s.wallet -= lost;
          note(t.taxed(lost));
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
        }
        s.chaos = null;
        s.coins = [];
        s.button = { x: 0.5, y: 0.5 };
      }
      if (!s.chaos && s.elapsed >= s.nextChaos) {
        s.chaos = ctx.rng.pick(CHAOS);
        s.chaosUntil = s.elapsed + CHAOS_MS;
        s.nextChaos = s.chaosUntil + chaosGap(ctx.rng, mods.chaos2);
        s.taxmanHits = 0;
        ctx.audio.play('countdown');
        ctx.haptics.vibrate('medium');
      }
      if (s.chaos === 'runaway' && s.elapsed >= s.nextCoin) {
        s.button = { x: ctx.rng.range(0.2, 0.8), y: ctx.rng.range(0.25, 0.75) };
        s.nextCoin = s.elapsed + 700;
      }
      if (s.chaos === 'rain') {
        if (s.elapsed >= s.nextCoin) {
          s.coins.push({
            id: s.coinId++,
            x: ctx.rng.range(0.08, 0.92),
            y: -0.05,
            v: ctx.rng.range(0.25, 0.45),
          });
          s.nextCoin = s.elapsed + 260;
        }
        for (const c of s.coins) c.y += c.v * sec;
        s.coins = s.coins.filter((c) => c.y < 1.05);
      }
      if (s.note && s.elapsed >= s.noteUntil) s.note = '';
      const left = limit - s.elapsed;
      ctx.hud.setTimer(Math.max(0, left));
      if (left <= 0) {
        s.over = true;
        ctx.hud.setTimer(null);
        endRef.current(Math.floor(s.earned), {
          upgrades: s.levels.finger + s.levels.robot + s.levels.boost,
        });
      }
      setView(snapshot());
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, []);

  const press = () => {
    const s = g.current;
    if (!runningRef.current || s.over) return;
    earn(perTap(s.levels, s.chaos === 'fever'));
    s.pressed += 1;
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
    if (s.chaos === 'runaway') s.button = { x: ctx.rng.range(0.2, 0.8), y: ctx.rng.range(0.25, 0.75) };
  };

  const buy = (u: Upgrade) => {
    const s = g.current;
    if (!runningRef.current || s.over || !canBuy(u, s.levels, s.wallet)) return;
    s.wallet -= cost(u, s.levels[u]);
    s.levels[u] += 1;
    ctx.audio.play('score');
    ctx.haptics.vibrate('success');
    setView(snapshot());
  };

  const grabCoin = (id: number) => {
    const s = g.current;
    if (!runningRef.current) return;
    const before = s.coins.length;
    s.coins = s.coins.filter((c) => c.id !== id);
    if (s.coins.length < before) {
      earn(rainCoin(s.levels));
      ctx.audio.play('score');
    }
  };

  const hitTaxman = () => {
    const s = g.current;
    if (!runningRef.current || s.chaos !== 'taxman' || s.taxmanHits >= TAXMAN_TAPS) return;
    s.taxmanHits += 1;
    ctx.audio.play('tap');
    if (s.taxmanHits >= TAXMAN_TAPS) {
      note(t.saved);
      ctx.audio.play('win');
      s.chaosUntil = s.elapsed;
    }
  };

  const v = view;
  const fever = v.chaos === 'fever';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        padding: '46px 12px 12px',
        boxSizing: 'border-box',
        gap: 8,
        background: fever
          ? 'radial-gradient(circle, #ffe08a, #ff9a5a)'
          : 'radial-gradient(circle, #fff6e9, #ffd9c2)',
        fontFamily: 'Kanit, sans-serif',
        color: INK,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ fontSize: 12, color: SOFT }}>{t.wallet}</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 30, lineHeight: 1 }}>🪙 {Math.floor(v.wallet)}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 13, color: SOFT }}>
          {t.earned} <b style={{ fontFamily: DISPLAY, color: INK }}>{Math.floor(v.earned)}</b>
          <div>{t.perSec(perSecond(v.levels, fever).toFixed(1))}</div>
        </div>
      </div>
      <div
        style={{
          minHeight: 28,
          textAlign: 'center',
          fontFamily: DISPLAY,
          fontSize: 18,
          color: v.note ? PINK : INK,
        }}
      >
        {v.note || (v.chaos ? t.chaos[v.chaos] : '')}
      </div>

      {/* Arena */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            press();
          }}
          aria-label={t.tap}
          style={{
            position: 'absolute',
            left: `${v.button.x * 100}%`,
            top: `${v.button.y * 100}%`,
            transform: `translate(-50%, -50%) scale(${v.pressed % 2 ? 0.94 : 1})`,
            transition: 'left 160ms, top 160ms, transform 60ms',
            width: 'min(52vw, 210px)',
            aspectRatio: '1',
            borderRadius: '50%',
            border: `5px solid ${INK}`,
            background: 'radial-gradient(circle at 35% 30%, #ff8aa8, #e6194b 60%, #a3002e)',
            boxShadow: `0 8px 0 ${INK}`,
            color: '#fff',
            fontFamily: DISPLAY,
            fontSize: 'min(10vw, 40px)',
            touchAction: 'manipulation',
          }}
        >
          {t.tap}
          <div style={{ fontSize: 'min(4vw, 16px)' }}>
            +{perTap(v.levels, fever).toFixed(perTap(v.levels, fever) % 1 ? 1 : 0)}
          </div>
        </button>

        {v.coins.map((c) => (
          <button
            key={c.id}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              grabCoin(c.id);
            }}
            style={{
              position: 'absolute',
              left: `${c.x * 100}%`,
              top: `${c.y * 100}%`,
              transform: 'translate(-50%, -50%)',
              fontSize: 34,
              background: 'none',
              border: 'none',
              padding: 6,
              touchAction: 'manipulation',
            }}
          >
            🪙
          </button>
        ))}

        {v.chaos === 'taxman' && v.taxmanHits < TAXMAN_TAPS && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              hitTaxman();
            }}
            className="animate-pop-in"
            style={{
              position: 'absolute',
              right: 6,
              top: 8,
              fontSize: 54,
              background: '#fff',
              border: `3px solid ${INK}`,
              borderRadius: 20,
              padding: '4px 10px',
              boxShadow: `0 4px 0 ${INK}`,
              transform: `rotate(${v.taxmanHits % 2 ? -8 : 8}deg)`,
            }}
          >
            🧾
            <div style={{ fontSize: 14, fontFamily: DISPLAY }}>
              {v.taxmanHits}/{TAXMAN_TAPS}
            </div>
          </button>
        )}
      </div>

      {shopOn && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {UPGRADES.map((u) => {
            const lvl = v.levels[u];
            const maxed = u === 'boost' && lvl >= MAX_BOOST;
            const ok = canBuy(u, v.levels, v.wallet);
            return (
              <button
                key={u}
                type="button"
                onClick={() => buy(u)}
                disabled={!ok}
                style={{
                  borderRadius: 16,
                  border: `3px solid ${INK}`,
                  background: ok ? '#fff' : '#ece7f5',
                  boxShadow: ok ? `0 4px 0 ${INK}` : 'none',
                  padding: '6px 4px',
                  fontFamily: 'Kanit, sans-serif',
                  color: ok ? INK : SOFT,
                  lineHeight: 1.2,
                }}
              >
                <div style={{ fontFamily: DISPLAY, fontSize: 14 }}>{t.up[u][0]}</div>
                <div style={{ fontSize: 11 }}>{t.up[u][1]}</div>
                <div style={{ fontSize: 13, marginTop: 2 }}>
                  Lv {lvl} · {maxed ? t.max : `🪙 ${cost(u, lvl)}`}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '🔴',
  howTo: {
    th: 'กดปุ่มแดงรัว ๆ เก็บเหรียญ ซื้ออัปเกรดให้ได้เหรียญไวขึ้น คะแนนคือเหรียญที่หาได้ทั้งหมด (ซื้อของไม่เสียคะแนน) ระวังความวุ่นวาย: ปุ่มหนี ฝนเหรียญ สรรพากร ฟีเวอร์!',
    en: 'Smash the red button for coins and buy upgrades to earn faster. Score = every coin earned (spending is free). Chaos: runaway button, coin rain, the taxman, fever!',
  },
  unit: 'points',
  Play,
});

export function Clickageddon(props: GameAppProps) {
  return <Runner {...props} />;
}
