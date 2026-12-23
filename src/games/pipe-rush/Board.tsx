import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameContext, SessionPlayer } from '@/core/game/contract';
import { useLatest } from '../_shared/hooks';
import {
  FIRST_PTS,
  Flow,
  WARN_MS,
  type Ev,
  type EventKind,
  type Fill,
  type Side,
  type Stage,
  type Tile,
  type View,
} from './logic';
import { WARN_ICON, type Text } from './text';

/** SVG units: a tile is 100 wide; the tap and the tub sit above and below the grid. */
const TAP_H = 74;
const TUB_H = 104;
/** Two boards share the screen in a race: smaller tap and tub leave bigger tiles to touch. */
const SMALL = 0.62;
const EDGE: Record<Side, [number, number]> = { 0: [50, 0], 1: [100, 50], 2: [50, 100], 3: [0, 50] };
const PAPER = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

type FxKind = 'ring' | 'drops' | 'spray' | 'float' | 'star' | 'dust' | 'splash' | 'confetti';
interface Fx {
  id: number;
  kind: FxKind;
  x: number;
  y: number;
  text?: string;
}

const pathOf = (from: Side, to: Side) => {
  const [ax, ay] = EDGE[from];
  const [bx, by] = EDGE[to];
  return (from + 2) % 4 === to ? `M${ax} ${ay} L${bx} ${by}` : `M${ax} ${ay} Q50 50 ${bx} ${by}`;
};
const SHAPE = {
  straight: [pathOf(0, 2)],
  elbow: [pathOf(0, 1)],
  cross: [pathOf(1, 3), pathOf(0, 2)],
  rock: [],
};

const TileArt = memo(function TileArt({
  i,
  tile,
  rot,
  x,
  y,
  lit,
  wet,
  label,
  onTap,
}: {
  i: number;
  tile: Tile;
  rot: number;
  x: number;
  y: number;
  lit: boolean;
  wet: boolean;
  label: string;
  onTap(i: number): void;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        className={`pr-tile ${tile.kind}${tile.stuck ? ' stuck' : ''}${lit ? ' lit' : ''}${wet ? ' wet' : ''}`}
        style={{ animationDelay: `${(x + y) * 0.45}ms` }}
        role="button"
        aria-label={label}
        onPointerDown={(e) => {
          e.preventDefault();
          onTap(i);
        }}
      >
        <rect className="pr-bg" x="3" y="3" width="94" height="94" rx="16" />
        {tile.kind === 'rock' ? (
          <>
            <path className="pr-rock" d="M16 80 L22 42 L44 20 L72 26 L86 54 L82 80 Z" />
            <path className="pr-rock-hi" d="M30 46 L46 30 L62 34 M58 62 l14 -8" />
          </>
        ) : (
          <g className="pr-turn" style={{ transform: `rotate(${rot * 90}deg)` }}>
            {SHAPE[tile.kind].map((d) => (
              <g key={d}>
                <path d={d} className="pr-out" />
                <path d={d} className="pr-metal" />
                <path d={d} className="pr-glass" />
              </g>
            ))}
            {/* Collars at the openings */}
            {(tile.kind === 'elbow' ? [0, 1] : tile.kind === 'straight' ? [0, 2] : [0, 1, 2, 3]).map((s) => (
              <rect
                key={s}
                className="pr-collar"
                x="24"
                y="1"
                width="52"
                height="13"
                rx="4"
                transform={`rotate(${s * 90} 50 50)`}
              />
            ))}
          </g>
        )}
        {tile.stuck && (
          <g className="pr-bolt">
            <circle cx="82" cy="18" r="11" />
            <path d="M76 18 h12 M82 12 v12" />
          </g>
        )}
        {tile.star && !wet && (
          <text className="pr-star" x="50" y="64" textAnchor="middle">
            ⭐
          </text>
        )}
      </g>
    </g>
  );
});

const Water = memo(function Water({ f, x, y, prog }: { f: Fill; x: number; y: number; prog: number }) {
  const d = pathOf(f.from, f.to);
  return (
    <g transform={`translate(${x} ${y})`} className="pr-water">
      <path d={d} pathLength={1} className="pr-w1" style={{ strokeDashoffset: 1 - prog }} />
      {prog >= 1 && <path d={d} className="pr-w2" />}
    </g>
  );
});

const FX_MS: Record<FxKind, number> = {
  ring: 450,
  drops: 600,
  spray: 1700,
  float: 1000,
  star: 800,
  dust: 700,
  splash: 1300,
  confetti: 1600,
};
const PIECES: Partial<Record<FxKind, number>> = {
  drops: 7,
  spray: 34,
  star: 12,
  dust: 8,
  splash: 20,
  confetti: 40,
};

function FxArt({ f }: { f: Fx }) {
  if (f.kind === 'float')
    return (
      <text className="pr-fx-float" x={f.x} y={f.y} textAnchor="middle">
        {f.text}
      </text>
    );
  if (f.kind === 'ring') return <circle className="pr-fx-ring" cx={f.x} cy={f.y} r="52" />;
  const n = PIECES[f.kind]!;
  const reach = { drops: 60, spray: 170, star: 95, dust: 60, splash: 130, confetti: 330 }[f.kind];
  return (
    <g transform={`translate(${f.x} ${f.y})`} className={`pr-fx ${f.kind}`}>
      {Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2 + (k % 3) * 0.3;
        const d = reach * (0.45 + ((k * 37) % 55) / 100);
        const up =
          f.kind === 'splash' || f.kind === 'confetti' ? -Math.abs(Math.sin(a)) * d - 20 : Math.sin(a) * d;
        return (
          <circle
            key={k}
            r={f.kind === 'dust' ? 15 : 5 + (k % 4) * 2}
            style={
              {
                '--dx': `${Math.cos(a) * d}px`,
                '--dy': `${up}px`,
                fill: f.kind === 'confetti' ? PAPER[k % 5] : undefined,
                animationDelay: `${f.kind === 'spray' ? (k % 9) * 110 : (k % 4) * 22}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </g>
  );
}

export function Board({
  ctx,
  t,
  player,
  stage,
  n,
  of,
  base,
  hint,
  compact,
  first,
  waiting,
  onEnd,
}: {
  ctx: GameContext;
  t: Text;
  player: SessionPlayer;
  stage: Stage;
  n: number;
  of: number;
  base: number;
  hint: boolean;
  compact: boolean;
  first: boolean;
  waiting: boolean;
  onEnd(v: View): void;
}) {
  const { cols, rows, tiles } = stage;
  const deco = compact ? SMALL : 1;
  const TOP = TAP_H * deco;
  const BOTTOM = TUB_H * deco;
  const [flow] = useState(() => new Flow(stage));
  const [v, setV] = useState<View>(() => flow.view());
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState({ n: 0, big: false });
  const [warn, setWarn] = useState<EventKind | null>(null);
  const seq = useRef(0);

  const at = (i: number) => ({ x: (i % cols) * 100 + 50, y: TOP + Math.floor(i / cols) * 100 + 50 });
  const tub = { x: stage.drain * 100 + 50, y: TOP + rows * 100 + 60 * deco };

  // At an edge column the tub slides inwards under its spout, so it is never cut off.
  const tubShift = Math.min(Math.max(tub.x, 74 * deco), cols * 100 - 74 * deco) - tub.x;

  const add = (kind: FxKind, p: { x: number; y: number }, text?: string) => {
    const id = ++seq.current;
    setFx((l) => [...l, { id, kind, ...p, text }]);
    ctx.timer.after(FX_MS[kind], () => setFx((l) => l.filter((f) => f.id !== id)));
  };
  const jolt = (big: boolean) => setShake((s) => ({ n: s.n + 1, big }));

  const handle = (e: Ev) => {
    switch (e.type) {
      case 'water':
        ctx.audio.play('go');
        ctx.haptics.vibrate('medium');
        add('drops', { x: stage.source * 100 + 50, y: TOP });
        break;
      case 'fill':
        if (flow.view().rushing) ctx.audio.play('tick');
        add('drops', at(e.i));
        break;
      case 'star':
        ctx.audio.play('score');
        ctx.haptics.vibrate('success');
        add('star', at(e.i));
        add('float', at(e.i), '+50');
        break;
      case 'cross':
        ctx.audio.play('score');
        add('ring', at(e.i));
        add('float', at(e.i), `${t.crossed} +30`);
        break;
      case 'warn':
        setWarn(e.kind);
        ctx.audio.play('dryfire');
        ctx.haptics.vibrate('light');
        ctx.timer.after(WARN_MS, () => setWarn(null));
        break;
      case 'trouble':
        if (e.kind === 'quake') {
          jolt(true);
          e.cells.forEach((i) => add('dust', at(i)));
        }
        ctx.audio.play(e.kind === 'dark' ? 'click' : 'bang');
        ctx.haptics.vibrate('heavy');
        break;
      case 'end':
        if (e.drained) {
          add('splash', tub);
          add('confetti', tub);
          ctx.audio.play('win');
          ctx.haptics.vibrate('success');
        } else {
          const p = e.i === null ? { x: stage.source * 100 + 50, y: TOP + 50 } : at(e.i);
          const [ex, ey] = e.i === null ? [50, 0] : EDGE[e.side];
          add('spray', { x: p.x + ex - 50, y: p.y + ey - 50 });
          jolt(true);
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
        }
        onEnd(flow.view());
        break;
    }
  };
  const act = useLatest(handle);

  // The water runs on game time, so a pause freezes it.
  useEffect(() => {
    let secs = 99;
    return ctx.onFrame((dt) => {
      if (flow.view().end) return;
      const evs = flow.step(dt);
      const now = flow.view();
      const s = Math.ceil(now.waitMs / 1000);
      if (s !== secs) {
        secs = s;
        if (s > 0 && s <= 3) ctx.audio.play('tick');
      }
      setV(now);
      evs.forEach((e) => act.current(e));
    });
  }, [ctx, flow, act]);

  const tap = (i: number) => {
    const was = flow.view().connected;
    if (!flow.turn(i)) {
      if (!flow.view().end && !flow.view().rushing && tiles[i]!.kind !== 'cross') {
        ctx.audio.play('dryfire');
        if (tiles[i]!.stuck) add('dust', at(i));
      }
      return;
    }
    const now = flow.view();
    setV(now);
    add('ring', at(i));
    if (now.connected && !was) {
      ctx.audio.play('score');
      ctx.haptics.vibrate('medium');
    } else {
      ctx.audio.play('click');
      ctx.haptics.vibrate('light');
    }
  };
  // A stable handler, so only the tiles that change are drawn again each frame.
  const tapRef = useLatest(tap);
  const [onTap] = useState(() => (i: number) => tapRef.current(i));

  const rush = () => {
    if (!flow.rush()) return;
    ctx.audio.play('bang');
    ctx.haptics.vibrate('heavy');
    jolt(false);
    setV(flow.view());
  };

  const ahead = new Set(hint ? v.ahead : []);
  const wet = new Set(v.fills.map((f) => f.i));
  const secs = Math.ceil(v.waitMs / 1000);
  const waitingForWater = v.fills.length === 0 && !v.end;
  const last = v.fills.length - 1;
  const running = v.fills.length > 0 && !v.end;
  const xy = (i: number) => ({ x: (i % cols) * 100, y: TOP + Math.floor(i / cols) * 100 });
  const sx = stage.source * 100 + 50;
  const canRush = v.connected && !v.rushing && !v.end;
  const troubled = `${v.dark ? ' dark' : ''}${v.surge ? ' surge' : ''}${v.rushing ? ' rushing' : ''}`;

  return (
    <div
      className={`pr-root${compact ? ' compact' : ''}${troubled}`}
      style={{ '--c': player.color.hex } as CSSProperties}
    >
      <div className="pr-head">
        <span className="pr-name">
          ● <span>{player.name}</span>
        </span>
        {compact && waitingForWater ? (
          <span className={`pr-chip wait${secs <= 3 ? ' soon' : ''}`}>
            {t.waterIn} {secs}
          </span>
        ) : (
          <span className="pr-chip">{t.stage(n + 1, of)}</span>
        )}
        <span key={v.pts} className="pr-chip pts">
          {(base + v.pts + (first ? FIRST_PTS : 0)).toLocaleString()}
        </span>
        <button
          type="button"
          className={`pr-rush${canRush ? ' live' : ''}`}
          disabled={!canRush}
          onPointerDown={(e) => {
            e.preventDefault();
            rush();
          }}
        >
          💦 {t.rush}
        </button>
      </div>

      <div
        className={`pr-stage${shake.n ? (shake.big ? ' big' : ' small') + (shake.n % 2 ? ' s1' : ' s2') : ''}`}
      >
        <svg viewBox={`-6 0 ${cols * 100 + 12} ${TOP + rows * 100 + BOTTOM}`} className="pr-svg">
          <rect
            className="pr-wall"
            x="-6"
            y={TOP - 6}
            width={cols * 100 + 12}
            height={rows * 100 + 12}
            rx="22"
          />
          {/* The tap */}
          <g
            transform={`translate(${sx} 0) scale(${deco})`}
            className={running || v.end ? 'pr-tap on' : secs <= 3 ? 'pr-tap soon' : 'pr-tap'}
          >
            <path className="pr-brass" d="M-22 74 V46 Q-22 30 -40 30 H-58 V10 H8 Q24 10 24 30 V74 Z" />
            <g className="pr-wheel">
              <path className="pr-red" d="M-32 0 H16 V11 H-32 Z" />
            </g>
          </g>
          {waitingForWater && !compact && (
            <g
              className={`pr-count${secs <= 3 ? ' soon' : ''}`}
              transform={`translate(${sx > cols * 50 ? sx - 190 : sx + 40} 12)`}
            >
              <rect width="124" height="46" rx="23" />
              <text x="62" y="34" textAnchor="middle">
                💧 {secs}
              </text>
              <title>{t.waterIn}</title>
            </g>
          )}
          {tiles.map((tile, i) => (
            <TileArt
              key={i}
              i={i}
              tile={tile}
              rot={v.rots[i]!}
              {...xy(i)}
              lit={ahead.has(i)}
              wet={wet.has(i)}
              label={t.tap(i + 1)}
              onTap={onTap}
            />
          ))}
          <g>
            {v.fills.map((f, k) => (
              <Water key={k} f={f} {...xy(f.i)} prog={k === last ? v.prog : 1} />
            ))}
          </g>
          {/* The tub and its duck */}
          <g
            transform={`translate(${tub.x} ${TOP + rows * 100}) scale(${deco})`}
            className={`pr-tub${v.end === 'drain' ? ' full' : ''}${v.connected && hint ? ' ready' : ''}`}
          >
            <path className="pr-brass" d="M-20 0 H20 V18 H-20 Z" />
            <g transform={`translate(${tubShift / deco} 0)`}>
              <g className="pr-duck">
                <path className="pr-yellow" d="M22 62 Q18 42 36 42 H58 Q70 40 72 30 Q78 56 62 66 H28 Z" />
                <circle className="pr-yellow" cx="38" cy="28" r="15" />
                <path className="pr-beak" d="M25 26 L10 31 L25 36 Z" />
                <circle cx="35" cy="24" r="3.2" />
              </g>
              <path className="pr-bath-water" d="M-60 52 H60 V80 H-60 Z" />
              <path className="pr-bath" d="M-74 46 H74 V56 H66 Q64 92 40 92 H-40 Q-64 92 -66 56 H-74 Z" />
            </g>
          </g>
          {fx.map((f) => (
            <FxArt key={f.id} f={f} />
          ))}
        </svg>
        {warn && !v.end && (
          <div className="pr-warn">
            {WARN_ICON[warn]} {t.warn[warn]}
          </div>
        )}
        {v.surge && <div className="pr-streaks" />}
        {v.end && (
          <div className={`pr-end ${v.end}`}>
            <div className="pr-end-title">{v.end === 'drain' ? `🛁 ${t.drained}` : `💦 ${t.leak}`}</div>
            <div className="pr-end-pts">+{v.pts}</div>
            <div className="pr-end-sub">
              {t.tiles(v.fills.length)} · {v.end === 'drain' ? t.doubled : t.kept}
            </div>
            {first && <div className="pr-first">🏁 {t.first}</div>}
            {waiting && <div className="pr-end-sub">{t.waiting}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
