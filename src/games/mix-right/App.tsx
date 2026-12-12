import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { useLatest } from '../_shared/hooks';
import { loadRecent, rememberRecent } from '../_shared/recent';
import type { GameAppProps } from '../_shared/react';
import { GEO, PaintSim } from './sim';
import {
  EMPTY,
  PAINT_IDS,
  POUR_ML_PER_S,
  TAP_ML,
  gradeFor,
  hex,
  makeTargets,
  matchPercent,
  mixColor,
  paintColor,
  pointsFor,
  starsFor,
  totalMl,
  type Amounts,
  type Grade,
  type PaintId,
  type Rgb,
  type Target,
} from './logic';

const T = {
  th: {
    color: (i: number, n: number) => `สีที่ ${i}/${n}`,
    target: 'เป้าหมาย',
    yours: 'ของคุณ',
    mix: 'ผสมเลย!',
    reset: 'เทใหม่',
    empty: 'แตะหรือกดค้างที่กระป๋องสีเพื่อเท',
    oneShot: 'ผสมได้ครั้งเดียว กะสัดส่วนให้ดี',
    mixing: 'หมุน ๆ ๆ …',
    match: 'ความเหมือน',
    next: 'แตะเพื่อไปสีต่อไป',
    done: 'แตะเพื่อดูคะแนน',
    timeUp: '⏰ หมดเวลา ผสมให้เลย!',
    paints: { red: 'แดง', yellow: 'เหลือง', blue: 'น้ำเงิน', white: 'ขาว', black: 'ดำ' } as Record<
      PaintId,
      string
    >,
    grade: {
      perfect: 'เป๊ะเว่อร์!',
      great: 'เกือบเป๊ะ!',
      good: 'ใกล้มากแล้ว',
      close: 'พอใช้ได้',
      off: 'ยังห่างอยู่',
    } as Record<Grade, string>,
  },
  en: {
    color: (i: number, n: number) => `Colour ${i}/${n}`,
    target: 'Target',
    yours: 'Yours',
    mix: 'Mix it!',
    reset: 'Empty',
    empty: 'Tap or hold a paint can to pour',
    oneShot: 'You only mix once, judge the ratio',
    mixing: 'Swirl swirl…',
    match: 'match',
    next: 'Tap for the next colour',
    done: 'Tap to see your score',
    timeUp: "⏰ Time's up, mixing now!",
    paints: { red: 'Red', yellow: 'Yellow', blue: 'Blue', white: 'White', black: 'Black' } as Record<
      PaintId,
      string
    >,
    grade: {
      perfect: 'Spot on!',
      great: 'So close!',
      good: 'Nearly there',
      close: 'Not bad',
      off: 'Still far off',
    } as Record<Grade, string>,
  },
} as const;

const GRADE_EMOJI: Record<Grade, string> = { perfect: '🎯', great: '✨', good: '👍', close: '🤏', off: '😅' };

const MIX_MS = 2600;
const COUNT_MS = 900;
const RESULT_MS = 3400;
/** Hold a can this long before it starts pouring continuously. */
const HOLD_DELAY_MS = 180;
const INK = '#2d2640';

/** Screen x of each nozzle on the dispenser rail (stage units). */
const nozzleX = (i: number) => 52 + i * 34;

const CSS = `
@keyframes mr-fade-in { 0%, 35% { opacity: 0 } 100% { opacity: 1 } }
@keyframes mr-pop { 0% { transform: translateY(24px) scale(.7); opacity: 0 } 65% { transform: translateY(-4px) scale(1.06); opacity: 1 } 100% { transform: none } }
@keyframes mr-star { 0% { transform: scale(0) rotate(-90deg) } 70% { transform: scale(1.35) rotate(10deg) } 100% { transform: scale(1) rotate(0) } }
@keyframes mr-cx { from { transform: translateX(0) } to { transform: translateX(var(--dx)) } }
@keyframes mr-cy {
  0% { transform: translateY(0); animation-timing-function: cubic-bezier(.33,.66,.66,1) }
  28% { transform: translateY(var(--up)); animation-timing-function: cubic-bezier(.33,0,.66,.33) }
  85% { opacity: 1 }
  100% { transform: translateY(var(--fall)); opacity: 0 }
}
@keyframes mr-flutter { 0% { transform: rotateX(0) rotateZ(0) } 50% { transform: rotateX(180deg) rotateZ(90deg) } 100% { transform: rotateX(360deg) rotateZ(180deg) } }
@keyframes mr-float { 0%, 100% { transform: translateY(0) rotate(0) } 50% { transform: translateY(-10px) rotate(6deg) } }
@keyframes mr-shine { 0% { transform: translateX(-120%) } 100% { transform: translateX(220%) } }
@keyframes mr-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.04) } }
.mr-can { transition: transform .22s cubic-bezier(.3,1.6,.5,1); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.mr-can:active, .mr-can[data-pouring="true"] { transform: translateY(2px) rotate(-12deg) scale(.95); transition-duration: .1s; }
.mr-btn { transition: transform .1s ease, box-shadow .1s ease; -webkit-tap-highlight-color: transparent; }
.mr-btn:active:not(:disabled) { transform: translateY(3px); box-shadow: none !important; }
`;

const RECENT_KEY = 'mix-right.names';
const RECENT_CAP = 80;

/** Everyone in a game chases the same colours: the set is made once per game. */
const TARGETS = new WeakMap<object, Target[]>();
function targetsFor(ctx: PlayProps['ctx'], count: number): Target[] {
  let t = TARGETS.get(ctx);
  if (!t) {
    // Colour names from recent games are avoided so the same ones don't keep coming back.
    t = makeTargets(ctx.rng, count, loadRecent(RECENT_KEY));
    rememberRecent(
      RECENT_KEY,
      t.map((x) => x.name.th),
      RECENT_CAP,
    );
    TARGETS.set(ctx, t);
  }
  return t;
}

interface Confetti {
  dx: number;
  up: number;
  fall: number;
  spin: number;
  color: string;
  delay: number;
  w: number;
  dur: number;
}

type Phase = 'pour' | 'mixing' | 'result';

const fmtMl = (ml: number) => (ml === 0 ? '0' : ml.toFixed(ml < 10 ? 1 : 0));
const shade = ([r, g, b]: Rgb, k: number) =>
  hex([r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v * k)))) as Rgb);

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const count = Number(ctx.settings.colors ?? '3');
  const limitMs = Number(ctx.settings.time ?? '0') * 1000;
  const shaky = ctx.modifiers.includes('shaky');
  const shuffle = ctx.modifiers.includes('shuffle');
  const [targets] = useState(() => targetsFor(ctx, count));

  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('pour');
  const [amounts, setAmounts] = useState<Amounts>({ ...EMPTY });
  const [order, setOrder] = useState<PaintId[]>(() =>
    shuffle ? ctx.rng.shuffle(PAINT_IDS) : [...PAINT_IDS],
  );
  const [result, setResult] = useState<{
    pct: number;
    points: number;
    mix: Rgb | null;
    timeUp: boolean;
  } | null>(null);
  const [total, setTotal] = useState(0);
  const [best, setBest] = useState(0);
  const [pouring, setPouring] = useState<PaintId | null>(null);
  const [shownPct, setShownPct] = useState(0);
  const [confetti, setConfetti] = useState<Confetti[]>([]);
  // The game clock pauses with the game, so this also works out the time left after a pause.
  const [roundStart, setRoundStart] = useState(() => ctx.timer.now());
  const [, setTick] = useState(0);
  const hold = useRef<{ id: PaintId; since: number; flow: number } | null>(null);
  const [sim] = useState(() => new PaintSim());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bucketRef = useRef<SVGGElement>(null);

  const target = targets[idx]!;
  const mixed = mixColor(amounts);
  const last = idx === targets.length - 1;
  const poured = totalMl(amounts) > 0;

  /** Extra flow per pour with the "shaky hands" modifier. */
  const flowFactor = () => (shaky ? ctx.rng.range(0.5, 1.8) : 1);

  const startPour = (id: PaintId) => {
    if (!running || phase !== 'pour') return;
    const flow = flowFactor();
    // Paint lands under its nozzle, somewhere along the depth of the bucket.
    const sx = nozzleX(order.indexOf(id));
    sim.startPour(sx, sx - GEO.CX + ctx.rng.range(-4, 4), ctx.rng.range(-GEO.PR * 0.5, GEO.PR * 0.5), id);
    const ml = TAP_ML * flow;
    sim.addPaint(ml);
    sim.tapKick();
    setAmounts((a) => ({ ...a, [id]: a[id] + ml }));
    hold.current = { id, since: ctx.timer.now(), flow };
    setPouring(id);
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
  };
  const stopPour = () => {
    hold.current = null;
    sim.stopPour();
    setPouring(null);
  };

  const emptyBucket = () => {
    if (!running || phase !== 'pour') return;
    sim.clear();
    setAmounts({ ...EMPTY });
  };

  const doMix = (timeUp: boolean) => {
    if (phase !== 'pour') return;
    stopPour();
    const pct = matchPercent(target.rgb, mixed);
    const points = pointsFor(pct);
    const g = gradeFor(pct);
    setResult({ pct, points, mix: mixed, timeUp });
    setTotal(total + points);
    setBest(Math.max(best, pct));
    setShownPct(0);
    if (mixed) sim.startMix(mixed, MIX_MS);
    const colors = [
      hex(target.rgb),
      ...(mixed ? [hex(mixed)] : []),
      '#ffd23f',
      '#ff6fa5',
      '#7c5cff',
      '#3ddc97',
    ];
    setConfetti(
      g === 'perfect' || g === 'great'
        ? Array.from({ length: g === 'perfect' ? 44 : 26 }, () => ({
            dx: ctx.rng.range(-170, 170),
            up: ctx.rng.range(120, 260),
            fall: ctx.rng.range(260, 420),
            spin: ctx.rng.range(2, 6),
            color: ctx.rng.pick(colors),
            delay: ctx.rng.range(0, 140),
            w: ctx.rng.range(6, 11),
            dur: ctx.rng.range(1500, 2300),
          }))
        : [],
    );
    setPhase('mixing');
    ctx.audio.play('go');
    ctx.haptics.vibrate('light');
  };
  const mixRef = useLatest(doMix);

  // Physics + drawing, every frame while the game runs (it freezes with the game when paused).
  useEffect(() => {
    if (!running) return;
    return ctx.onFrame((dt) => {
      const h = hold.current;
      if (h && ctx.timer.now() - h.since >= HOLD_DELAY_MS) {
        const add = (POUR_ML_PER_S * h.flow * dt) / 1000;
        sim.addPaint(add);
        setAmounts((a) => ({ ...a, [h.id]: a[h.id] + add }));
      }
      sim.step(dt);
      const canvas = canvasRef.current;
      const g = canvas?.getContext('2d');
      if (canvas && g) {
        const w = canvas.clientWidth;
        const hgt = canvas.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hgt * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(hgt * dpr);
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        const k = (w / 240) * dpr;
        g.setTransform(k, 0, 0, k, 0, 0);
        sim.render(g);
      }
      bucketRef.current?.setAttribute(
        'transform',
        `rotate(${sim.wobble.toFixed(2)} ${GEO.CX} ${GEO.PIVOT_Y})`,
      );
    });
  }, [running, ctx, sim]);

  // Per-colour time limit (optional): runs out → the bucket gets mixed as it is.
  useEffect(() => {
    if (!running || phase !== 'pour' || limitMs <= 0) return;
    const off = ctx.onFrame(() => setTick((n) => n + 1));
    const cancel = ctx.timer.after(Math.max(0, limitMs - (ctx.timer.now() - roundStart)), () =>
      mixRef.current(true),
    );
    return () => {
      off();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the phase or pause state changes
  }, [running, phase, idx]);

  // The match percent counts up when the result appears.
  useEffect(() => {
    if (!running || phase !== 'result' || !result) return;
    const start = ctx.timer.now();
    return ctx.onFrame(() => {
      const f = Math.min(1, (ctx.timer.now() - start) / COUNT_MS);
      setShownPct(result.pct * (1 - Math.pow(1 - f, 3)));
    });
  }, [running, phase, result, ctx]);

  const advance = () => {
    if (phase !== 'result') return;
    if (last) {
      onEnd(total, { bestMatch: Math.floor(best), colours: targets.length });
      return;
    }
    sim.clear();
    setIdx(idx + 1);
    setAmounts({ ...EMPTY });
    setResult(null);
    setConfetti([]);
    setRoundStart(ctx.timer.now());
    if (shuffle) setOrder(ctx.rng.shuffle(PAINT_IDS));
    setPhase('pour');
  };
  const advanceRef = useLatest(advance);

  // mixing → result → next colour (or the end of the run).
  useEffect(() => {
    if (!running) return;
    if (phase === 'mixing')
      return ctx.timer.after(MIX_MS + 150, () => {
        setPhase('result');
        onScore(total); // revealed with the result, not while the bucket is still spinning
        const g = gradeFor(result?.pct ?? 0);
        ctx.audio.play(g === 'perfect' || g === 'great' ? 'win' : g === 'off' ? 'miss' : 'score');
        if (g === 'perfect') ctx.haptics.vibrate('medium');
      });
    if (phase === 'result') return ctx.timer.after(RESULT_MS, () => advanceRef.current());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the phase clock only follows phase and pause
  }, [running, phase]);

  const leftMs =
    limitMs > 0 && phase === 'pour' ? Math.max(0, limitMs - (ctx.timer.now() - roundStart)) : limitMs;
  const showMix = phase !== 'pour';
  const grade = result ? gradeFor(result.pct) : null;
  const pouringIndex = pouring ? order.indexOf(pouring) : -1;
  const canPour = phase === 'pour';
  const canMix = phase === 'pour' && poured;
  const { CX, SY, FLAT } = GEO;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        padding: '50px 12px 12px',
        boxSizing: 'border-box',
        background:
          'radial-gradient(90% 50% at 50% 0%, #fff6e6 0%, transparent 70%), linear-gradient(180deg, #f6efff 0%, #fdf2f7 55%, #f1e4d3 100%)',
        color: INK,
        fontFamily: 'Kanit, sans-serif',
        overflow: 'hidden',
      }}
    >
      <style>{CSS}</style>
      <Decor />

      <TargetCard
        t={t}
        locale={ctx.locale}
        target={target}
        idx={idx}
        total={targets.length}
        mix={showMix && result ? result.mix : undefined}
        revealDelay={phase === 'mixing' ? MIX_MS - 300 : 0}
        leftMs={limitMs > 0 && phase === 'pour' ? leftMs : null}
        limitMs={limitMs}
      />

      {/* Stage: dispenser + bucket (SVG) with the paint physics drawn on a canvas on top */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          position: 'relative',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <div
          style={{
            position: 'relative',
            height: '100%',
            maxHeight: 360,
            maxWidth: '100%',
            aspectRatio: '240 / 250',
          }}
        >
          <svg
            viewBox="0 0 240 250"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="mr-steel" x1="0" x2="1">
                <stop offset="0" stopColor="#8c919e" />
                <stop offset=".18" stopColor="#e9ecf2" />
                <stop offset=".35" stopColor="#b5bac6" />
                <stop offset=".62" stopColor="#f6f7fa" />
                <stop offset=".85" stopColor="#a4a9b5" />
                <stop offset="1" stopColor="#7d8290" />
              </linearGradient>
              <linearGradient id="mr-rail" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f3f4f8" />
                <stop offset=".5" stopColor="#c8ccd6" />
                <stop offset="1" stopColor="#9095a2" />
              </linearGradient>
              <radialGradient id="mr-inner" cx="50%" cy="20%" r="80%">
                <stop offset="0" stopColor="#e4e6ec" />
                <stop offset="1" stopColor="#9a9fac" />
              </radialGradient>
            </defs>

            {/* Dispenser rail with one nozzle per can */}
            <rect
              x="22"
              y="14"
              width="196"
              height="24"
              rx="12"
              fill="url(#mr-rail)"
              stroke={INK}
              strokeWidth="2.5"
            />
            <rect x="34" y="18" width="172" height="5" rx="2.5" fill="#fff" opacity=".7" />
            {order.map((id, i) => {
              const x = nozzleX(i);
              const c = hex(paintColor(id));
              const active = pouringIndex === i;
              return (
                <g
                  key={id}
                  style={{ transition: 'transform .12s', transform: active ? 'translateY(2px)' : undefined }}
                >
                  <rect
                    x={x - 6}
                    y="36"
                    width="12"
                    height="11"
                    fill="url(#mr-steel)"
                    stroke={INK}
                    strokeWidth="2"
                  />
                  <path
                    d={`M${x - 8} 46 h16 l-3 7 h-10 z`}
                    fill={c}
                    stroke={INK}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx={x} cy="26" r="5" fill={c} stroke={INK} strokeWidth="1.8" />
                </g>
              );
            })}

            {/* Bucket (rocked by the physics every frame) */}
            <g ref={bucketRef}>
              <ellipse cx={CX} cy="240" rx="88" ry="9" fill="#5a3e2b" opacity=".18" />
              <path
                d={`M${CX - 100} ${SY} L${CX - 86} 226 Q${CX} 252 ${CX + 86} 226 L${CX + 100} ${SY} Z`}
                fill="url(#mr-steel)"
                stroke={INK}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path
                d={`M${CX - 93} 190 Q${CX} 214 ${CX + 93} 190`}
                fill="none"
                stroke="#7d8290"
                strokeWidth="1.5"
                opacity=".7"
              />
              <path
                d={`M${CX - 60} 168 L${CX - 54} 226`}
                stroke="#fff"
                strokeWidth="6"
                opacity=".55"
                strokeLinecap="round"
              />
              <ellipse
                cx={CX}
                cy={SY}
                rx="100"
                ry={100 * FLAT}
                fill="url(#mr-steel)"
                stroke={INK}
                strokeWidth="2.5"
              />
              <ellipse
                cx={CX}
                cy={SY}
                rx="90"
                ry={90 * FLAT}
                fill="url(#mr-inner)"
                stroke="#6f7482"
                strokeWidth="1.5"
              />
              {!poured && phase === 'pour' && (
                <text
                  x={CX}
                  y={SY + 4}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#596070"
                  fontFamily="Kanit, sans-serif"
                >
                  {t.empty}
                </text>
              )}
            </g>
          </svg>
          <canvas
            ref={canvasRef}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          />
        </div>

        {phase === 'mixing' && (
          <div
            style={{
              position: 'absolute',
              bottom: 2,
              fontFamily: 'Mitr, Kanit, sans-serif',
              fontSize: 18,
              animation: 'mr-pulse .5s ease-in-out infinite',
            }}
          >
            🌀 {t.mixing}
          </div>
        )}

        {/* Result */}
        {phase === 'result' && result && grade && (
          <div
            onClick={advance}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                position: 'relative',
                background: '#fff',
                border: `3px solid ${INK}`,
                borderRadius: 24,
                boxShadow: `0 6px 0 ${INK}`,
                padding: '12px 26px 10px',
                textAlign: 'center',
                animation: 'mr-pop .5s cubic-bezier(.3,1.5,.5,1) both',
                minWidth: 190,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'flex-end',
                  gap: 4,
                  height: 34,
                }}
              >
                {[0, 1, 2].map((s) => (
                  <Star key={s} lit={s < starsFor(result.pct)} delayMs={COUNT_MS + s * 180} />
                ))}
              </div>
              {result.timeUp && <div style={{ fontSize: 13, color: '#e63946' }}>{t.timeUp}</div>}
              <div style={{ fontSize: 12, opacity: 0.55, marginTop: 2 }}>{t.match}</div>
              <div
                style={{
                  fontFamily: 'Mitr, Kanit, sans-serif',
                  fontSize: 'clamp(44px, 14vw, 64px)',
                  lineHeight: 1,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {shownPct.toFixed(1)}
                <span style={{ fontSize: '0.5em' }}>%</span>
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 6,
                  padding: '3px 12px',
                  borderRadius: 999,
                  background: grade === 'off' ? '#ffe3e8' : grade === 'close' ? '#fff1d6' : '#dcfbe9',
                  fontFamily: 'Mitr, Kanit, sans-serif',
                  fontSize: 17,
                }}
              >
                {GRADE_EMOJI[grade]} {t.grade[grade]}
                <b style={{ color: '#1f9d55' }}>+{result.points}</b>
              </div>
              <div style={{ fontSize: 12, opacity: 0.5, marginTop: 6 }}>{last ? t.done : t.next} ›</div>
            </div>
            {/* Confetti: thrown up, slowed by air, then falling and fluttering */}
            {confetti.map((c, i) => (
              <span
                key={i}
                style={
                  {
                    position: 'absolute',
                    left: '50%',
                    top: '42%',
                    pointerEvents: 'none',
                    '--dx': `${c.dx}px`,
                    animation: `mr-cx ${c.dur}ms cubic-bezier(.1,.7,.3,1) ${c.delay}ms both`,
                  } as CSSProperties
                }
              >
                <span
                  style={
                    {
                      display: 'block',
                      '--up': `${-c.up}px`,
                      '--fall': `${c.fall}px`,
                      animation: `mr-cy ${c.dur}ms linear ${c.delay}ms both`,
                    } as CSSProperties
                  }
                >
                  <span
                    style={{
                      display: 'block',
                      width: c.w,
                      height: c.w * 0.55,
                      borderRadius: 2,
                      background: c.color,
                      animation: `mr-flutter ${1000 / c.spin}ms linear infinite`,
                    }}
                  />
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Paint cans */}
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: 6,
          opacity: canPour ? 1 : 0.45,
          transition: 'opacity .2s',
        }}
      >
        {order.map((id) => (
          <PaintCan
            key={id}
            label={t.paints[id]}
            color={paintColor(id)}
            ml={amounts[id]}
            pouring={pouring === id}
            disabled={!canPour}
            onDown={() => startPour(id)}
            onUp={stopPour}
          />
        ))}
      </div>

      {/* Actions */}
      <div style={{ width: '100%', maxWidth: 440, display: 'flex', gap: 8 }}>
        <button
          className="mr-btn"
          onClick={emptyBucket}
          disabled={!canPour || !poured}
          style={{
            flex: 1,
            padding: '12px 8px',
            borderRadius: 18,
            border: `2.5px solid ${INK}`,
            background: '#fff',
            boxShadow: `0 4px 0 ${INK}`,
            color: INK,
            fontFamily: 'Mitr, Kanit, sans-serif',
            fontSize: 16,
            opacity: !canPour || !poured ? 0.4 : 1,
            cursor: 'pointer',
          }}
        >
          🗑️ {t.reset}
        </button>
        <button
          className="mr-btn"
          onClick={() => running && doMix(false)}
          disabled={!canMix}
          style={{
            flex: 2.2,
            position: 'relative',
            overflow: 'hidden',
            padding: '12px 8px',
            borderRadius: 18,
            border: `2.5px solid ${INK}`,
            background: 'linear-gradient(135deg, #ff6fa5 0%, #ff9a5c 45%, #7c5cff 100%)',
            boxShadow: `0 5px 0 ${INK}`,
            color: '#fff',
            fontFamily: 'Mitr, Kanit, sans-serif',
            fontSize: 20,
            textShadow: `0 2px 0 ${INK}55`,
            opacity: canMix ? 1 : 0.45,
            cursor: 'pointer',
          }}
        >
          {canMix && (
            <span
              style={{
                position: 'absolute',
                inset: 0,
                width: '40%',
                background: 'linear-gradient(100deg, transparent, #ffffff66, transparent)',
                animation: 'mr-shine 2.2s ease-in-out infinite',
              }}
            />
          )}
          <span style={{ position: 'relative' }}>🌀 {t.mix}</span>
        </button>
      </div>
      <div style={{ fontSize: 12, opacity: 0.55, marginTop: -2 }}>{t.oneShot}</div>
    </div>
  );
}

/** A result star: lit ones pop in one after another once the percent has counted up. */
function Star({ lit, delayMs }: { lit: boolean; delayMs: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={lit ? 32 : 28}
      height={lit ? 32 : 28}
      style={{
        display: 'block',
        overflow: 'visible',
        animation: lit ? `mr-star .55s cubic-bezier(.3,1.6,.5,1) ${delayMs}ms backwards` : undefined,
      }}
    >
      <path
        d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7-6.3-3.4-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z"
        fill={lit ? '#ffc83d' : '#efeaf6'}
        stroke={lit ? INK : '#c4bcd3'}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {lit && <path d="M8.6 8.4 L11 6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />}
    </svg>
  );
}

function TargetCard({
  t,
  locale,
  target,
  idx,
  total,
  mix,
  revealDelay,
  leftMs,
  limitMs,
}: {
  t: (typeof T)[keyof typeof T];
  locale: 'th' | 'en';
  target: Target;
  idx: number;
  total: number;
  mix: Rgb | null | undefined;
  revealDelay: number;
  leftMs: number | null;
  limitMs: number;
}) {
  return (
    <div
      key={idx}
      style={{
        width: '100%',
        maxWidth: 420,
        borderRadius: 22,
        overflow: 'hidden',
        background: '#fff',
        border: `3px solid ${INK}`,
        boxShadow: `0 5px 0 ${INK}`,
        animation: 'mr-pop .45s cubic-bezier(.3,1.4,.5,1) both',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <div
        style={{
          display: 'flex',
          height: 'clamp(64px, 13vh, 112px)',
          margin: 6,
          borderRadius: 16,
          overflow: 'hidden',
        }}
      >
        <div style={{ flex: 1, background: hex(target.rgb), position: 'relative' }}>
          <span style={tagStyle}>{t.target}</span>
        </div>
        {mix !== undefined && (
          <div
            style={{
              flex: 1,
              background: mix ? hex(mix) : '#e7e3ee',
              position: 'relative',
              borderLeft: '3px solid #fff',
              animation: `mr-fade-in .6s ease both`,
              animationDelay: `${revealDelay}ms`,
            }}
          >
            <span style={tagStyle}>{t.yours}</span>
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '0 14px 8px',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontFamily: 'Mitr, Kanit, sans-serif',
              fontSize: 'clamp(18px, 5.5vw, 24px)',
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {target.name[locale]}
          </div>
          <div style={{ fontSize: 12, opacity: 0.6 }}>
            {t.color(idx + 1, total)} · {hex(target.rgb).toUpperCase()}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {leftMs !== null && (
            <span
              style={{
                fontFamily: 'Mitr, Kanit, sans-serif',
                fontSize: 18,
                color: leftMs < 5000 ? '#e63946' : INK,
              }}
            >
              ⏱ {Math.ceil(leftMs / 1000)}
            </span>
          )}
          <div style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: total }, (_, i) => (
              <span
                key={i}
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  border: `2px solid ${INK}`,
                  background: i < idx ? INK : i === idx ? '#ff6fa5' : '#fff',
                }}
              />
            ))}
          </div>
        </div>
      </div>
      {leftMs !== null && (
        <div style={{ height: 5, background: '#eee' }}>
          <div
            style={{
              height: '100%',
              width: `${(leftMs / limitMs) * 100}%`,
              background: leftMs < 5000 ? '#e63946' : '#7c5cff',
            }}
          />
        </div>
      )}
    </div>
  );
}

function PaintCan({
  label,
  color,
  ml,
  pouring,
  disabled,
  onDown,
  onUp,
}: {
  label: string;
  color: Rgb;
  ml: number;
  pouring: boolean;
  disabled: boolean;
  onDown(): void;
  onUp(): void;
}) {
  const c = hex(color);
  const dark = shade(color, 0.75);
  return (
    <button
      className="mr-can"
      data-pouring={pouring}
      disabled={disabled}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onDown();
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        padding: '6px 0 6px',
        border: 'none',
        background: 'transparent',
        color: INK,
        fontFamily: 'Kanit, sans-serif',
        cursor: 'pointer',
      }}
    >
      <svg viewBox="0 0 60 62" style={{ width: 'min(100%, 60px)', overflow: 'visible' }}>
        <ellipse cx="30" cy="59" rx="22" ry="3" fill="#000" opacity=".12" />
        {/* can body */}
        <path
          d="M8 16 V52 Q30 60 52 52 V16 Z"
          fill="#eef0f4"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M8 30 V40 Q30 47 52 40 V30 Q30 37 8 30 Z" fill={c} />
        <path d="M14 22 V50" stroke="#fff" strokeWidth="3" opacity=".7" strokeLinecap="round" />
        {/* lid with paint and a drip */}
        <ellipse cx="30" cy="16" rx="22" ry="7" fill="#c9cdd6" stroke={INK} strokeWidth="2.5" />
        <ellipse cx="30" cy="16" rx="17" ry="5" fill={c} stroke={dark} strokeWidth="1.5" />
        <path
          d={`M40 19 Q42 19 42 22 V27 Q42 30 39.5 30 Q37 30 37 27 V21 Z`}
          fill={c}
          stroke={dark}
          strokeWidth="1"
        />
        <ellipse cx="25" cy="14.5" rx="6" ry="1.8" fill="#fff" opacity=".45" />
        {pouring && (
          <circle cx="30" cy="4" r="3" fill={c} style={{ animation: 'mr-float .3s ease-in-out infinite' }} />
        )}
      </svg>
      <span style={{ fontSize: 13, lineHeight: 1.1 }}>{label}</span>
      <span
        style={{
          fontSize: 11,
          lineHeight: 1,
          padding: '2px 6px',
          borderRadius: 999,
          background: ml > 0 ? '#fff' : 'transparent',
          border: ml > 0 ? `1.5px solid ${INK}33` : '1.5px solid transparent',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {fmtMl(ml)} ml
      </span>
    </button>
  );
}

/** Soft paint splats floating in the background. */
function Decor() {
  const splats = [
    { x: '6%', y: '28%', s: 46, c: '#ffd23f', d: 0 },
    { x: '84%', y: '22%', s: 38, c: '#7c5cff', d: 1.2 },
    { x: '88%', y: '58%', s: 30, c: '#ff6fa5', d: 0.6 },
    { x: '3%', y: '62%', s: 34, c: '#3ddc97', d: 1.8 },
  ];
  return (
    <>
      {splats.map((p, i) => (
        <svg
          key={i}
          viewBox="0 0 40 40"
          style={{
            position: 'absolute',
            left: p.x,
            top: p.y,
            width: p.s,
            opacity: 0.22,
            animation: `mr-float 4.5s ease-in-out ${p.d}s infinite`,
            pointerEvents: 'none',
          }}
        >
          <path
            d="M20 4 C27 4 26 11 32 12 C38 13 37 21 33 24 C29 27 34 34 27 36 C21 38 19 32 13 34 C6 36 3 28 6 23 C9 18 3 14 8 9 C12 5 15 4 20 4 Z"
            fill={p.c}
          />
        </svg>
      ))}
    </>
  );
}

const tagStyle = {
  position: 'absolute',
  left: 8,
  bottom: 6,
  fontSize: 11,
  padding: '1px 8px',
  borderRadius: 999,
  background: '#ffffffd9',
  color: INK,
} as const;

const Runner = makeAttemptsApp({
  icon: '🎨',
  howTo: {
    th: 'ดูสีเป้าหมาย แล้วแตะหรือกดค้างที่กระป๋องสีเพื่อเทลงถัง (แดง เหลือง น้ำเงิน ขาว ดำ) ในถังสียังไม่ผสมกัน ต้องกะสัดส่วนเอง กด "ผสมเลย" ได้ครั้งเดียว ยิ่งเหมือนเป้าหมายยิ่งได้คะแนน เกิน 92% ได้โบนัส',
    en: 'Study the target, then tap or hold the paint cans to pour (red, yellow, blue, white, black). The paint stays unmixed in the bucket, so judge the ratio — you only get to press Mix once. The closer the match, the more points; 92% or better earns a bonus.',
  },
  unit: 'points',
  Play,
});

export function MixRight(props: GameAppProps) {
  return <Runner {...props} />;
}
