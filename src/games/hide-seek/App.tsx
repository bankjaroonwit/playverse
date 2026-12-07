import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PINK, SUN, Title, btn, center } from '../_shared/ui';
import { HandoffVeil, TABLE_CSS, useBoxSize } from '../_shared/cardTable';
import { ItemShape, SceneSvg } from './scene';
import {
  ANGLES,
  ITEMS,
  ITEM_H,
  MIN_VISIBLE,
  MISS_PENALTY_MS,
  THEMES,
  WORLD_H,
  WORLD_W,
  buildResult,
  clampPlacement,
  generateScene,
  hiderColors,
  isHit,
  itemCenter,
  startPlacement,
  turnPlayers,
  turnPoints,
  visibleFraction,
  type ItemKind,
  type Placement,
  type Prop,
  type Theme,
} from './logic';
import { TEXT } from './text';

/**
 * Hide and Seek: pass the phone to the hider, who drags the item somewhere in a fresh
 * scene; pass it to the seeker, who has a few seconds to tap it. Then a zoomed-in reveal.
 */

type Stage = 'hidePass' | 'hide' | 'seekPass' | 'seek' | 'reveal';

interface Turn {
  theme: Theme;
  props: Prop[];
  item: ItemKind;
  place: Placement;
  /** Colours the hider may choose (none of the decoys wear them). */
  colors: string[];
}

interface Outcome {
  found: boolean;
  seeker: number;
  hider: number;
}

export function HideSeek({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const rounds = Number(ctx.settings.rounds ?? '1');
  const limitMs = Number(ctx.settings.time ?? '30') * 1000;
  const sceneSetting = String(ctx.settings.scene ?? 'mix');
  const total = n * rounds;
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const makeTurn = (k: number): Turn => {
    const theme: Theme =
      sceneSetting === 'market' || sceneSetting === 'room' ? sceneSetting : THEMES[k % THEMES.length]!;
    const item = ctx.rng.pick(ITEMS);
    const props = generateScene(ctx.rng, theme, item);
    return {
      theme,
      props,
      item,
      place: startPlacement(ctx.rng, props, item),
      colors: hiderColors(props, item),
    };
  };

  const [k, setK] = useState(0);
  const [turn, setTurn] = useState<Turn>(() => makeTurn(0));
  const [stage, setStage] = useState<Stage>('hidePass');
  const [leaving, setLeaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [misses, setMisses] = useState<{ x: number; y: number; id: number }[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const foundCount = useRef(0);
  const ids = useRef(0);
  const [setBox, box] = useBoxSize({ w: 360, h: 480 });
  const [setRoot, root] = useBoxSize({ w: 375, h: 700 });
  const landscape = root.w > root.h * 1.05;

  const { hider, seeker } = turnPlayers(k, n);
  const hiderP = ctx.players[hider]!;
  const seekerP = ctx.players[seeker]!;
  const itemName = t.item[turn.item];

  const hudTurn = (idx: number) => {
    ctx.turns.reset();
    for (let i = 0; i < idx; i++) ctx.turns.next();
  };

  const award = (pts: { seeker: number; hider: number }) => {
    setTotals((cur) => ({
      ...cur,
      [seekerP.id]: (cur[seekerP.id] ?? 0) + pts.seeker,
      [hiderP.id]: (cur[hiderP.id] ?? 0) + pts.hider,
    }));
    if (pts.seeker) ctx.reportScore(seekerP.id, pts.seeker);
    if (pts.hider) ctx.reportScore(hiderP.id, pts.hider);
  };

  // Time runs out while seeking.
  useEffect(() => {
    if (stage !== 'seek') return;
    return ctx.timer.after(Math.max(0, deadline - ctx.timer.now()), () => {
      const pts = turnPoints(false, limitMs, limitMs);
      award(pts);
      setOutcome({ found: false, ...pts });
      setStage('reveal');
      ctx.audio.play('miss');
      ctx.haptics.vibrate('error');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reschedule only when the deadline moves
  }, [stage, deadline]);

  /** Screen point → world point (null when the picture has no size, e.g. in tests). */
  const toWorld = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const s = Math.min(r.width / WORLD_W, r.height / WORLD_H);
    const ox = (r.width - WORLD_W * s) / 2;
    const oy = (r.height - WORLD_H * s) / 2;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  };

  const takePhone = () => {
    if (leaving || !running) return;
    ctx.audio.play('handoff');
    setLeaving(true);
    ctx.timer.after(240, () => {
      setLeaving(false);
      if (stage === 'hidePass') {
        hudTurn(hider);
        setStage('hide');
      } else if (stage === 'seekPass') {
        hudTurn(seeker);
        setMisses([]);
        setDeadline(ctx.timer.now() + limitMs);
        setStage('seek');
        ctx.audio.play('go');
      }
    });
  };

  // ---- hiding ----
  const moveItem = (e: PointerEvent<HTMLDivElement>) => {
    const w = toWorld(e);
    if (!w) return;
    const c = clampPlacement(w.x, w.y + ITEM_H / 2);
    setTurn((cur) => ({ ...cur, place: { ...cur.place, x: c.x, y: c.y } }));
  };
  const shown = visibleFraction(turn.props, turn.place);
  const okToHide = shown >= MIN_VISIBLE;
  const recolor = () =>
    setTurn((cur) => {
      const i = cur.colors.indexOf(cur.place.color);
      return { ...cur, place: { ...cur.place, color: cur.colors[(i + 1) % cur.colors.length]! } };
    });
  const rotate = () =>
    setTurn((cur) => {
      const i = ANGLES.indexOf(cur.place.angle as (typeof ANGLES)[number]);
      return { ...cur, place: { ...cur.place, angle: ANGLES[(i + 1) % ANGLES.length]! } };
    });
  const confirmHide = () => {
    if (!okToHide || stage !== 'hide') return;
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
    setStage('seekPass');
  };

  // ---- seeking ----
  const tapSeek = (e: PointerEvent<HTMLDivElement>) => {
    if (stage !== 'seek' || !running) return;
    const w = toWorld(e);
    if (!w) return;
    const now = ctx.timer.now();
    if (isHit(turn.place, w)) {
      const elapsed = limitMs - (deadline - now);
      const pts = turnPoints(true, elapsed, limitMs);
      foundCount.current += 1;
      award(pts);
      setOutcome({ found: true, ...pts });
      setStage('reveal');
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
    } else {
      setMisses((m) => [...m, { x: w.x, y: w.y, id: ++ids.current }]);
      setDeadline((d) => d - MISS_PENALTY_MS);
      ctx.audio.play('miss');
      ctx.haptics.vibrate('medium');
    }
  };

  const nextTurn = () => {
    if (k + 1 >= total) {
      ctx.finish(buildResult(totals, foundCount.current, total));
      return;
    }
    setK(k + 1);
    setTurn(makeTurn(k + 1));
    setOutcome(null);
    setMisses([]);
    setStage('hidePass');
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 80 }}>🦆</div>
        <Title size={20}>{t.howTo}</Title>
      </div>
    );
  }

  // ---- layout ----
  // Hidden only while the phone changes hands.
  const showItem = stage === 'hide' || stage === 'seek' || stage === 'reveal';
  const sc = Math.min(box.w / WORLD_W, box.h / WORLD_H);
  const c = itemCenter(turn.place);
  const originX = (box.w - WORLD_W * sc) / 2 + c.x * sc;
  const originY = (box.h - WORLD_H * sc) / 2 + c.y * sc;
  const zoom = stage === 'reveal' ? 2.2 : 1;

  const sceneHandlers =
    stage === 'hide'
      ? {
          onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setDragging(true);
            moveItem(e);
          },
          onPointerMove: (e: PointerEvent<HTMLDivElement>) => dragging && moveItem(e),
          onPointerUp: () => setDragging(false),
          onPointerCancel: () => setDragging(false),
        }
      : stage === 'seek'
        ? { onPointerDown: tapSeek }
        : {};

  const veil =
    stage === 'hidePass'
      ? { who: hiderP, title: t.passHide, message: t.hideSecret(seekerP.name), ready: t.readyHide }
      : stage === 'seekPass'
        ? {
            who: seekerP,
            title: t.passSeek,
            message: t.seekMessage(itemName, limitMs / 1000),
            ready: t.readySeek,
          }
        : null;

  return (
    <div
      ref={setRoot}
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        // Portrait: strip, picture, panel stacked. Landscape: picture left, strip and panel right.
        gridTemplate: landscape
          ? `"scene top" auto "scene panel" 1fr / minmax(0, 1fr) min(260px, 38%)`
          : `"top" auto "scene" minmax(0, 1fr) "panel" auto / minmax(0, 1fr)`,
        background: '#151226',
        color: '#fff',
        fontFamily: 'Kanit, sans-serif',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{TABLE_CSS + HS_CSS}</style>

      {/* Top strip */}
      <div
        style={{
          gridArea: 'top',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 10px',
          minHeight: 40,
        }}
      >
        <ItemBadge kind={turn.item} color={turn.place.color} />
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: 16,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {stage === 'seek' ? t.find(itemName) : t.hideTitle(itemName, seekerP.name)}
          </div>
          <div style={{ fontSize: 11.5, color: '#bdb6dd' }}>
            {t.turn(k + 1, total)} · {t.theme[turn.theme]}
          </div>
        </div>
        {stage === 'seek' && <Clock ctx={ctx} deadline={deadline} limitMs={limitMs} t={t} />}
      </div>

      {/* The picture */}
      <div
        ref={setBox}
        {...sceneHandlers}
        style={{
          gridArea: 'scene',
          position: 'relative',
          minHeight: 0,
          overflow: 'hidden',
          touchAction: 'none',
          cursor: stage === 'seek' ? 'crosshair' : stage === 'hide' ? 'grab' : 'default',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transformOrigin: `${originX}px ${originY}px`,
            transform: `scale(${zoom})`,
            transition: 'transform 800ms cubic-bezier(.3,.7,.2,1)',
          }}
        >
          <SceneSvg
            theme={turn.theme}
            props={turn.props}
            item={showItem ? { kind: turn.item, ...turn.place } : null}
          >
            {stage === 'hide' && (
              <circle
                cx={c.x}
                cy={c.y}
                r={20}
                fill="none"
                stroke={okToHide ? '#ffffff' : '#ff4d6d'}
                strokeWidth={2}
                strokeDasharray="4 4"
                className="hs-spin"
                style={{ transformOrigin: `${c.x}px ${c.y}px` }}
              />
            )}
            {stage === 'reveal' && (
              <circle
                cx={c.x}
                cy={c.y}
                r={18}
                fill="none"
                stroke={outcome?.found ? '#2ec27e' : '#ffc93c'}
                strokeWidth={3}
                className="hs-ring"
                style={{ transformOrigin: `${c.x}px ${c.y}px` }}
              />
            )}
            {stage === 'seek' &&
              misses.map((m) => (
                <g key={m.id} transform={`translate(${m.x} ${m.y})`}>
                  <g className="hs-miss">
                    <path
                      d="M-7 -7 L7 7 M7 -7 L-7 7"
                      stroke="#ff4d6d"
                      strokeWidth={4}
                      strokeLinecap="round"
                    />
                    <text
                      y={-12}
                      textAnchor="middle"
                      fontSize={11}
                      fill="#fff"
                      fontFamily="Kanit, sans-serif"
                    >
                      {t.miss}
                    </text>
                  </g>
                </g>
              ))}
          </SceneSvg>
        </div>
      </div>

      {/* Panel */}
      <div style={{ ...panel, gridArea: 'panel', ...(landscape ? { height: 'auto' } : null) }}>
        {stage === 'hide' && (
          <>
            <div style={{ fontSize: 12, color: '#cfc8ee', textAlign: 'center' }}>{t.hideHint}</div>
            <div style={{ fontSize: 13, color: okToHide ? '#9fe8c0' : '#ff8a9a' }}>
              {okToHide ? t.visible(Math.round(shown * 100)) : t.tooHidden}
            </div>
            <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 360 }}>
              <button
                type="button"
                onClick={rotate}
                style={{ ...btn('#fff'), flex: 1, fontSize: 15, padding: '10px 0' }}
              >
                ↻ {t.rotate}
              </button>
              {turn.colors.length > 1 && (
                <button
                  type="button"
                  onClick={recolor}
                  aria-label={t.recolor}
                  style={{
                    ...btn('#fff'),
                    flex: 1,
                    fontSize: 15,
                    padding: '10px 0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background: turn.place.color,
                      border: `2px solid ${INK}`,
                    }}
                  />
                  {t.recolor}
                </button>
              )}
              <button
                type="button"
                onClick={confirmHide}
                disabled={!okToHide}
                style={{
                  ...btn(PINK, '#fff'),
                  flex: 2,
                  fontSize: 17,
                  padding: '10px 0',
                  opacity: okToHide ? 1 : 0.45,
                }}
              >
                {t.hideHere}
              </button>
            </div>
          </>
        )}
        {stage === 'seek' && (
          <div style={{ fontSize: 13, color: '#cfc8ee', textAlign: 'center' }}>{t.decoyHint}</div>
        )}
        {stage === 'reveal' && outcome && (
          <>
            <div
              style={{
                fontFamily: DISPLAY,
                fontSize: 19,
                lineHeight: 1.1,
                color: outcome.found ? '#7dffb0' : SUN,
              }}
            >
              {outcome.found ? t.found(seekerP.name) : t.notFound}
            </div>
            <div style={{ fontSize: 13, color: '#cfc8ee' }}>{t.hiddenBy(hiderP.name)}</div>
            <div style={{ display: 'flex', gap: 14, fontFamily: DISPLAY, fontSize: 16 }}>
              <span>🔍 {t.plus(seekerP.name, outcome.seeker)}</span>
              <span>🫣 {t.plus(hiderP.name, outcome.hider)}</span>
            </div>
            <button
              type="button"
              onClick={nextTurn}
              style={{ ...btn(SUN, INK), width: '100%', maxWidth: 300, fontSize: 17, padding: '10px 0' }}
            >
              {k + 1 >= total ? t.results : `${t.next} ➜`}
            </button>
          </>
        )}
        {(stage === 'hidePass' || stage === 'seekPass') && (
          <div style={{ fontSize: 12, color: '#8f88b5' }}>
            {ctx.players.map((p) => `${p.name} ${totals[p.id] ?? 0}`).join(' · ')}
          </div>
        )}
      </div>

      {veil && (
        <HandoffVeil
          player={{ name: veil.who.name, avatarId: veil.who.avatarId, color: veil.who.color.hex }}
          title={veil.title}
          message={veil.message}
          ready={veil.ready}
          leaving={leaving}
          onReady={takePhone}
        />
      )}
    </div>
  );
}

function ItemBadge({ kind, color }: { kind: ItemKind; color: string }) {
  return (
    <div
      style={{
        width: 38,
        height: 38,
        flex: 'none',
        borderRadius: 12,
        background: '#fff6e9',
        border: `2px solid ${SUN}`,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <svg viewBox="-16 -27 32 32" width={30} height={30}>
        <ItemShape kind={kind} color={color} />
      </svg>
    </div>
  );
}

/** Seconds left, redrawn every frame (game time, so pausing freezes it). */
function Clock({
  ctx,
  deadline,
  limitMs,
  t,
}: {
  ctx: GameAppProps['ctx'];
  deadline: number;
  limitMs: number;
  t: (typeof TEXT)['th'];
}) {
  const [now, setNow] = useState(() => ctx.timer.now());
  useEffect(() => ctx.onFrame(() => setNow(ctx.timer.now())), [ctx]);
  const left = Math.max(0, deadline - now);
  const frac = Math.min(1, left / limitMs);
  const urgent = left < 5000;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flex: 'none' }}>
      <div
        className={urgent ? 'hs-urgent' : undefined}
        style={{ fontFamily: DISPLAY, fontSize: 20, color: urgent ? '#ff8a9a' : '#fff' }}
      >
        {t.seconds(Math.ceil(left / 1000))}
      </div>
      <div
        style={{
          width: 80,
          height: 6,
          borderRadius: 3,
          background: 'rgba(255,255,255,.15)',
          overflow: 'hidden',
        }}
      >
        <div style={{ width: `${frac * 100}%`, height: '100%', background: urgent ? PINK : '#2ec27e' }} />
      </div>
    </div>
  );
}

const panel: CSSProperties = {
  flex: 'none',
  // Fixed height so the picture keeps its size (and the item its spot) between screens.
  height: 148,
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  padding: '8px 12px 12px',
  background: 'rgba(0,0,0,.35)',
  borderTop: '1px solid rgba(255,255,255,.08)',
};

const HS_CSS = `
@keyframes hs-spin { to { transform: rotate(360deg) } }
.hs-spin { animation: hs-spin 6s linear infinite }
@keyframes hs-ring { 0% { transform: scale(2.6); opacity: 0 } 40% { opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
.hs-ring { animation: hs-ring 900ms cubic-bezier(.3,.7,.2,1) 300ms both }
@keyframes hs-miss { 0% { opacity: 0; transform: scale(.4) } 20% { opacity: 1; transform: scale(1.1) } 70% { opacity: 1 } 100% { opacity: 0 } }
.hs-miss { animation: hs-miss 1.4s ease-out both; transform-box: fill-box; transform-origin: center }
@keyframes hs-urgent { 50% { transform: scale(1.15) } }
.hs-urgent { animation: hs-urgent .5s ease-in-out infinite }
`;
