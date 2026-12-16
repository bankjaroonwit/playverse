/* eslint-disable react-refresh/only-export-components -- the board geometry lives beside the board that draws it */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { REGIONS, TILES, type Tile } from './logic';

/**
 * The board: a 3D tilted table in the Thai style (lacquer red, gold trim, kanok pattern,
 * a golden chedi in the middle). Tiles lie flat on the board; tokens, houses, flags and
 * floating words stand up off it and face the player. No screen shake.
 */
export const TILT = 52;

export interface Token {
  icon: string;
  color: string;
  pos: number;
  /** Bumps on every hop, so the hop animation replays. */
  hop: number;
  active: boolean;
  out: boolean;
}

export interface Float {
  id: number;
  tile: number;
  text: string;
  color: string;
}

/** The square a move just ended on, lit up in the mover's colour (`n` replays the effect). */
export interface Landed {
  tile: number;
  color: string;
  n: number;
}

/** Where the dice are sending a token: the squares on the way and the one it stops on. */
export interface Target {
  tile: number;
  trail: number[];
  color: string;
  n: number;
  sum: number;
}

export interface Flight {
  id: number;
  from: number;
  /** Square to fly to, or -1 for the middle of the board (the bank). */
  to: number;
}

/** Where square i sits on a board of side s, as [x, y, w, h]. */
export function place(i: number, s: number): [number, number, number, number] {
  const C = s * 0.16;
  const E = (s - 2 * C) / 6;
  if (i === 0) return [s - C, s - C, C, C];
  if (i < 7) return [s - C - i * E, s - C, E, C];
  if (i === 7) return [0, s - C, C, C];
  if (i < 14) return [0, s - C - (i - 7) * E, C, E];
  if (i === 14) return [0, 0, C, C];
  if (i < 21) return [C + (i - 15) * E, 0, E, C];
  if (i === 21) return [s - C, 0, C, C];
  return [s - C, C + (i - 22) * E, C, E];
}

const centre = (i: number, s: number) => {
  if (i < 0) return { x: s / 2, y: s / 2 };
  const [x, y, w, h] = place(i, s);
  return { x: x + w / 2, y: y + h / 2 };
};

const side = (i: number) => (i < 7 ? 'b' : i < 14 ? 'l' : i < 21 ? 't' : 'r');

export function Board({
  owner,
  houses,
  ownerColors,
  tokens,
  floats,
  flights,
  focus,
  names,
  cornerLabels,
  title,
  boomRegions,
  landed,
  target,
}: {
  owner: readonly number[];
  houses: readonly number[];
  ownerColors: readonly string[];
  tokens: readonly Token[];
  floats: readonly Float[];
  flights: readonly Flight[];
  focus: number | null;
  names: (t: Tile) => string;
  cornerLabels: Record<string, string>;
  title: string;
  boomRegions: readonly string[];
  landed: Landed | null;
  target: Target | null;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(300);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () => setS(Math.max(160, Math.min(el.clientWidth * 0.96, el.clientHeight * 1.18)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = s / 330;
  const up = (x: number, y: number, child: ReactNode, key: string | number, extra: CSSProperties = {}) => (
    <div
      key={key}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transformStyle: 'preserve-3d',
        pointerEvents: 'none',
        ...extra,
      }}
    >
      <div
        style={{
          transform: `rotateX(-${TILT}deg)`,
          transformOrigin: '50% 100%',
          position: 'absolute',
          left: 0,
          bottom: 0,
        }}
      >
        {child}
      </div>
    </div>
  );

  return (
    <div
      ref={area}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        perspective: 900 * k,
        perspectiveOrigin: '50% 0%',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <style>{CSS}</style>
      <div
        style={{
          position: 'relative',
          width: s,
          height: s,
          transformStyle: 'preserve-3d',
          transform: `translateY(${-s * 0.1}px) rotateX(${TILT}deg)`,
          borderRadius: 18 * k,
          background: 'linear-gradient(135deg, #8a3a12, #5b2008 60%, #7c2d12)',
          boxShadow: `0 0 0 ${3 * k}px #fbbf24, 0 0 0 ${6 * k}px #3b1306, 0 0 0 ${7 * k}px #fbbf24, 0 ${18 * k}px 0 #2b0e04, 0 ${32 * k}px ${44 * k}px rgba(0,0,0,.65)`,
        }}
      >
        {/* The middle: lacquer red, kanok pattern, a river, gold frame */}
        <div className="tt-inner" style={{ inset: s * 0.16 }}>
          <div className="tt-pattern" />
          <div className="tt-river" />
        </div>
        {TILES.map((t, i) => {
          const [x, y, w, h] = place(i, s);
          const sd = side(i);
          const own = owner[i]!;
          const big = w === h;
          const boom = t.kind === 'prop' && boomRegions.includes(t.region);
          const hit = landed?.tile === i;
          const lm = houses[i]! >= 4;
          return (
            <div
              key={i}
              className={`tt-tile${big ? ' tt-corner' : ''}${lm ? ' tt-lm-tile' : ''}`}
              style={{
                left: x,
                top: y,
                width: w,
                height: h,
                boxShadow: hit
                  ? `0 0 0 ${3 * k}px ${landed.color}, 0 0 0 ${4.5 * k}px #fff, 0 0 ${22 * k}px ${6 * k}px ${landed.color}`
                  : focus === i
                    ? `0 0 0 ${2 * k}px #fde047, 0 0 ${16 * k}px #fde047, inset 0 -3px 0 rgba(124,45,18,.22)`
                    : undefined,
                zIndex: hit ? 3 : focus === i ? 2 : 1,
              }}
            >
              {target?.tile === i && (
                <span
                  key={`aim${target.n}`}
                  className="tt-aim"
                  style={{ '--c': target.color } as CSSProperties}
                />
              )}
              {target && target.tile !== i && target.trail.includes(i) && (
                <span
                  key={`tr${target.n}`}
                  className="tt-trail"
                  style={
                    {
                      '--c': target.color,
                      animationDelay: `${target.trail.indexOf(i) * 60}ms`,
                    } as CSSProperties
                  }
                />
              )}
              {hit && (
                <span
                  key={`hit${landed.n}`}
                  className="tt-hit"
                  style={{ '--c': landed.color } as CSSProperties}
                />
              )}
              {t.kind === 'prop' && (
                <span
                  className="tt-roof"
                  style={{
                    ...(sd === 'b'
                      ? { left: 0, top: 0, width: '100%', height: 10 * k }
                      : sd === 't'
                        ? { left: 0, bottom: 0, width: '100%', height: 10 * k }
                        : sd === 'l'
                          ? { right: 0, top: 0, width: 10 * k, height: '100%' }
                          : { left: 0, top: 0, width: 10 * k, height: '100%' }),
                    background: REGIONS[t.region].color,
                    animation: boom ? 'tt-boom 1.2s ease-in-out infinite' : undefined,
                  }}
                />
              )}
              <span
                style={{
                  fontSize: (big ? 22 : 13) * k,
                  lineHeight: 1,
                  marginTop: t.kind === 'prop' && sd === 'b' ? 6 * k : 0,
                }}
              >
                {t.icon}
              </span>
              <span
                style={{
                  fontSize: (big ? 7.5 : 6.6) * k,
                  fontWeight: 700,
                  color: '#431407',
                  whiteSpace: 'nowrap',
                  lineHeight: 1.2,
                }}
              >
                {t.kind === 'prop' || t.kind === 'transport' ? names(t) : cornerLabels[t.kind]}
              </span>
              {(t.kind === 'prop' || t.kind === 'transport') && (
                <span style={{ fontSize: 6.2 * k, color: '#9a3412', lineHeight: 1 }}>
                  ฿{t.price.toLocaleString()}
                </span>
              )}
              {own >= 0 && (
                <span
                  style={{
                    position: 'absolute',
                    right: 3 * k,
                    top: (sd === 'b' ? 12 : 3) * k,
                    width: 8 * k,
                    height: 8 * k,
                    borderRadius: '50%',
                    background: ownerColors[own],
                    border: `${1.5 * k}px solid #1c0a03`,
                    boxShadow: '0 0 0 1px #fde68a',
                  }}
                />
              )}
            </div>
          );
        })}
        {/* The landing: ripples on the square and a bouncing marker above it */}
        {landed &&
          (() => {
            const { x, y } = centre(landed.tile, s);
            return [
              <div
                key={`rip${landed.n}`}
                className="tt-ripple"
                style={{
                  left: x - 22 * k,
                  top: y - 22 * k,
                  width: 44 * k,
                  height: 44 * k,
                  borderColor: landed.color,
                }}
              />,
              up(
                x - 11 * k,
                y - 30 * k,
                <div key={`pin${landed.n}`} className="tt-pin" style={{ fontSize: 20 * k }}>
                  <svg width={22 * k} height={26 * k} viewBox="0 0 22 26">
                    <path
                      d="M11 25 L3 12 A9 9 0 1 1 19 12 Z"
                      fill={landed.color}
                      stroke="#1c0a03"
                      strokeWidth={1.6}
                    />
                    <circle cx={11} cy={9.5} r={3.6} fill="#fff" stroke="#1c0a03" strokeWidth={1} />
                  </svg>
                </div>,
                `pin${landed.n}`,
                { zIndex: 8 },
              ),
            ];
          })()}
        {/* The dice's destination: a target flag bobbing over the square */}
        {target &&
          (() => {
            const { x, y } = centre(target.tile, s);
            return up(
              x - 16 * k,
              y - 26 * k,
              <div key={`tg${target.n}`} className="tt-target" style={{ width: 32 * k }}>
                <div
                  className="tt-target-tag"
                  style={{ background: target.color, fontSize: 12 * k, padding: `${1 * k}px ${5 * k}px` }}
                >
                  🎯 {target.sum}
                </div>
                <svg width={12 * k} height={10 * k} viewBox="0 0 12 10">
                  <path d="M0 0 H12 L6 10 Z" fill={target.color} stroke="#1c0a03" strokeWidth={1.2} />
                </svg>
              </div>,
              `tg${target.n}`,
              { zIndex: 8 },
            );
          })()}
        {/* Standing things: flags, houses, landmarks */}
        {TILES.map((_, i) => {
          const own = owner[i]!;
          if (own < 0) return null;
          const { x, y } = centre(i, s);
          const h = houses[i]!;
          const c = ownerColors[own]!;
          if (h === 0) return up(x + 3 * k, y - 2 * k, <Flag c={c} k={k} />, `f${i}`);
          if (h === 4)
            return up(
              x - 23 * k,
              y + 4 * k,
              <div key={`r${i}`} className="tt-pop tt-lm">
                <Landmark c={c} k={k} />
              </div>,
              `r${i}`,
              { zIndex: 4 },
            );
          return up(
            x - (h * 11 * k) / 2,
            y + 2 * k,
            <div key={`h${i}-${h}`} className="tt-pop" style={{ display: 'flex', gap: 0 }}>
              {Array.from({ length: h }, (_, j) => (
                <ThaiHouse key={j} c={c} k={k} />
              ))}
            </div>,
            `h${i}`,
          );
        })}
        {/* The chedi, two pavilions, the title */}
        {up(s / 2 - 38 * k, s / 2 + 6 * k, <Chedi k={k} />, 'chedi')}
        {up(s / 2 - 92 * k, s / 2 + 2 * k, <Sala k={k} />, 'sala1')}
        {up(s / 2 + 54 * k, s / 2 + 2 * k, <Sala k={k} />, 'sala2')}
        {up(
          s / 2 - 80 * k,
          s / 2 + 52 * k,
          <div
            style={{
              width: 160 * k,
              textAlign: 'center',
              fontSize: 17 * k,
              fontWeight: 700,
              color: '#fde68a',
              textShadow: '0 2px 0 #7c2d12, 0 0 10px #f59e0b',
              fontFamily: 'Mitr, Kanit, sans-serif',
            }}
          >
            {title}
          </div>,
          'title',
        )}
        {/* Tokens */}
        {tokens.map((t, i) => {
          if (t.out) return null;
          const { x, y } = centre(t.pos, s);
          const same = tokens.filter((o, j) => !o.out && o.pos === t.pos && j < i).length;
          const dx = (same % 2 ? 1 : -1) * Math.ceil(same / 2) * 9 * k;
          return (
            <div
              key={`t${i}`}
              style={{
                position: 'absolute',
                left: x + dx,
                top: y + 6 * k,
                transition: 'left 160ms ease, top 160ms ease',
                transformStyle: 'preserve-3d',
                zIndex: 5,
                pointerEvents: 'none',
              }}
            >
              {t.active && (
                <div
                  className="tt-ring"
                  style={{ left: -16 * k, top: -16 * k, width: 32 * k, height: 32 * k }}
                />
              )}
              <div
                style={{
                  transform: `rotateX(-${TILT}deg)`,
                  transformOrigin: '50% 100%',
                  position: 'absolute',
                  left: -12 * k,
                  bottom: 0,
                }}
              >
                <div key={t.hop} style={{ animation: t.hop ? 'tt-hop .16s ease-out' : undefined }}>
                  <Pawn c={t.color} icon={t.icon} k={k} />
                </div>
              </div>
            </div>
          );
        })}
        {/* Coins flying between squares */}
        {flights.map((f) => {
          const a = centre(f.from, s);
          const b = centre(f.to, s);
          return Array.from({ length: 5 }, (_, j) => (
            <div
              key={`${f.id}-${j}`}
              style={
                {
                  position: 'absolute',
                  left: a.x,
                  top: a.y,
                  transformStyle: 'preserve-3d',
                  zIndex: 6,
                  '--dx': `${b.x - a.x}px`,
                  '--dy': `${b.y - a.y}px`,
                  animation: `tt-fly .8s cubic-bezier(.4,0,.2,1) ${j * 70}ms both`,
                } as CSSProperties
              }
            >
              <div style={{ transform: `rotateX(-${TILT}deg) translateY(-${10 * k}px)` }}>
                <span className="tt-coin" style={{ width: 13 * k, height: 13 * k, fontSize: 8 * k }}>
                  ฿
                </span>
              </div>
            </div>
          ));
        })}
        {/* Floating words */}
        {floats.map((f) => {
          const { x, y } = centre(f.tile, s);
          return up(
            x,
            y - 8 * k,
            <div className="tt-float" style={{ color: f.color, fontSize: 15 * k }}>
              {f.text}
            </div>,
            `w${f.id}`,
            { zIndex: 7 },
          );
        })}
      </div>
    </div>
  );
}

function Pawn({ c, icon, k }: { c: string; icon: string; k: number }) {
  return (
    <div style={{ width: 24 * k, height: 40 * k, position: 'relative' }}>
      <div
        style={{
          position: 'absolute',
          left: k,
          bottom: 0,
          width: 22 * k,
          height: 7 * k,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse, #fde68a, #b45309)',
          boxShadow: '0 2px 3px rgba(0,0,0,.5)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 3 * k,
          bottom: 4 * k,
          width: 18 * k,
          height: 20 * k,
          clipPath: 'polygon(28% 0, 72% 0, 100% 100%, 0 100%)',
          background: `linear-gradient(90deg, color-mix(in srgb, ${c} 50%, #000), ${c} 40%, #fff 55%, ${c} 70%, color-mix(in srgb, ${c} 45%, #000))`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 2 * k,
          top: 2 * k,
          width: 20 * k,
          height: 20 * k,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 12 * k,
          background: `radial-gradient(circle at 35% 30%, #fff 0 10%, ${c} 50%, color-mix(in srgb, ${c} 45%, #000))`,
          border: `${1.5 * k}px solid #1c0a03`,
        }}
      >
        {icon}
      </div>
    </div>
  );
}

const Flag = ({ c, k }: { c: string; k: number }) => (
  <svg width={12 * k} height={18 * k} viewBox="0 0 12 18">
    <path d="M1.5 1 V18" stroke="#1c0a03" strokeWidth={1.4} />
    <path d="M2 1.5 L11 4 L2 7 Z" fill={c} stroke="#1c0a03" strokeWidth={0.8} />
  </svg>
);

const ThaiHouse = ({ c, k }: { c: string; k: number }) => (
  <svg width={15 * k} height={15 * k} viewBox="0 -1 20 21">
    <path d="M2.5 9.5 L10 2 L17.5 9.5 Z" fill="#b91c1c" stroke="#1c0a03" strokeWidth={1} />
    <path d="M10 2 L7.5 -.5 M10 2 L12.5 -.5" stroke="#fbbf24" strokeWidth={1.3} />
    <rect x={5} y={9.5} width={10} height={6.5} fill={c} stroke="#1c0a03" strokeWidth={1} />
    <rect x={6.5} y={11} width={2.5} height={2.5} fill="#fef3c7" />
    <rect x={11} y={11} width={2.5} height={5} fill="#7c2d12" />
    <rect x={3.5} y={16} width={13} height={1.6} fill="#78350f" />
    <rect x={5} y={17.6} width={1.2} height={2} fill="#78350f" />
    <rect x={13.8} y={17.6} width={1.2} height={2} fill="#78350f" />
  </svg>
);

/** The landmark: a golden prang on a tiered base, with the owner's banner. */
const Landmark = ({ c, k }: { c: string; k: number }) => (
  <svg width={46 * k} height={64 * k} viewBox="0 -4 34 52" style={{ overflow: 'visible' }}>
    <path
      d="M17 -3 L19 8 L22 14 L24 26 L10 26 L12 14 L15 8 Z"
      fill="url(#tt-gold)"
      stroke="#78350f"
      strokeWidth={1}
    />
    <path d="M13 17 h8 M12 21 h10" stroke="#78350f" strokeWidth={0.8} opacity={0.7} />
    <circle cx={17} cy={-3} r={1.8} fill="#fff7cc" />
    <path d="M4 30 L17 22 L30 30 Z" fill="#b91c1c" stroke="#1c0a03" />
    <rect x={6} y={30} width={22} height={9} fill="url(#tt-gold)" stroke="#78350f" />
    <rect x={9} y={32} width={3} height={5} fill="#7f1d1d" />
    <rect x={15.5} y={32} width={3} height={7} rx={1.5} fill="#7f1d1d" />
    <rect x={22} y={32} width={3} height={5} fill="#7f1d1d" />
    <rect x={2} y={39} width={30} height={4} fill="url(#tt-gold)" stroke="#78350f" />
    <path d="M30 22 V8" stroke="#1c0a03" strokeWidth={1.1} />
    <path d="M30 8.5 L36 11 L30 13.5 Z" fill={c} stroke="#1c0a03" strokeWidth={0.7} />
  </svg>
);

const Sala = ({ k }: { k: number }) => (
  <svg width={38 * k} height={30 * k} viewBox="0 -1 38 31">
    <path d="M3 12 L19 2 L35 12 Z" fill="#b91c1c" stroke="#1c0a03" />
    <path d="M19 2 L16 -1 M19 2 L22 -1" stroke="#fbbf24" strokeWidth={1.5} />
    <path d="M8 16 L19 9 L30 16 Z" fill="#dc2626" stroke="#1c0a03" />
    <rect x={8} y={16} width={2} height={11} fill="#fbbf24" />
    <rect x={28} y={16} width={2} height={11} fill="#fbbf24" />
    <rect x={18} y={16} width={2} height={11} fill="#fbbf24" />
    <rect x={4} y={27} width={30} height={3} fill="#78350f" />
  </svg>
);

const Chedi = ({ k }: { k: number }) => (
  <svg width={76 * k} height={100 * k} viewBox="0 -3 76 103">
    <defs>
      <linearGradient id="tt-gold" x1="0" x2="1">
        <stop offset="0" stopColor="#92400e" />
        <stop offset=".42" stopColor="#fde68a" />
        <stop offset=".58" stopColor="#fbbf24" />
        <stop offset="1" stopColor="#78350f" />
      </linearGradient>
    </defs>
    <path
      d="M38 0 L40.5 18 L45 32 L53 56 L23 56 L31 32 L35.5 18 Z"
      fill="url(#tt-gold)"
      stroke="#78350f"
      strokeWidth={1.4}
    />
    <path d="M33 26 h10 M30 36 h16 M27 46 h22" stroke="#78350f" strokeWidth={1} opacity={0.7} />
    <ellipse cx={38} cy={57} rx={20} ry={5} fill="url(#tt-gold)" stroke="#78350f" />
    <rect x={14} y={60} width={48} height={10} fill="url(#tt-gold)" stroke="#78350f" />
    <rect x={8} y={70} width={60} height={10} fill="url(#tt-gold)" stroke="#78350f" />
    <rect x={2} y={80} width={72} height={12} fill="url(#tt-gold)" stroke="#78350f" />
    <rect x={34} y={82} width={8} height={10} rx={4} fill="#7f1d1d" />
    <circle cx={38} cy={0} r={2.5} fill="#fff7cc" />
  </svg>
);

const CSS = `
.tt-inner { position: absolute; border-radius: 6px; overflow: hidden; background: radial-gradient(circle at 50% 45%, #b91c1c, #7f1d1d 70%);
  box-shadow: inset 0 0 0 2px #fbbf24, inset 0 0 0 5px #7f1d1d, inset 0 0 0 6px rgba(251,191,36,.6), inset 0 0 30px rgba(0,0,0,.45); }
.tt-pattern { position: absolute; inset: 0; opacity: .35; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26'%3E%3Cpath d='M13 2 C18 7 18 11 13 13 C8 11 8 7 13 2Z M2 13 C7 18 11 18 13 13 M24 13 C19 18 15 18 13 13 M13 24 C10 20 10 17 13 13 C16 17 16 20 13 24Z' fill='none' stroke='%23fde68a' stroke-width='1'/%3E%3C/svg%3E"); }
.tt-river { position: absolute; left: 0; right: 0; top: 64%; height: 9%; background: linear-gradient(90deg, #0e7490, #22d3ee, #0e7490); opacity: .85; transform: skewY(-8deg); box-shadow: 0 0 10px rgba(34,211,238,.5); }
.tt-river::after { content: ''; position: absolute; inset: 35% 0; background: repeating-linear-gradient(90deg, rgba(255,255,255,.5) 0 8px, transparent 8px 22px); background-size: 44px 100%; animation: tt-flow 2.4s linear infinite; }
.tt-tile { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; background: linear-gradient(#fffaf0, #fbe4c3); border: 1px solid #7c2d12;
  box-shadow: inset 0 -3px 0 rgba(124,45,18,.22), inset 0 0 0 1.5px rgba(251,191,36,.45); transition: box-shadow 200ms; font-family: Kanit, sans-serif; }
.tt-corner { background: radial-gradient(circle at 50% 40%, #fff7e6, #f7d9a8); }
.tt-roof { position: absolute; box-shadow: inset 0 0 0 1px rgba(253,230,138,.5), inset 0 -2px 0 rgba(0,0,0,.25); }
.tt-ring { position: absolute; border-radius: 50%; border: 2.5px dashed #fbbf24; box-shadow: 0 0 10px rgba(251,191,36,.7); animation: tt-spin 3s linear infinite; }
.tt-coin { display: grid; place-items: center; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff7d6, #fbbf24 50%, #b45309); border: 1px solid #7c2d12; color: #7c2d12; font-weight: 700; }
.tt-float { white-space: nowrap; font-weight: 800; font-family: Mitr, Kanit, sans-serif; text-shadow: 0 2px 0 #1c0a03, 0 0 8px rgba(0,0,0,.6); transform: translateX(-50%); animation: tt-rise 1.3s ease-out both; }
.tt-lm { filter: drop-shadow(0 0 4px #fde047) drop-shadow(0 0 10px rgba(251,191,36,.7)); }
.tt-lm::after { content: ''; position: absolute; left: 50%; bottom: 20%; width: 10px; height: 160%; transform: translateX(-50%); background: linear-gradient(to top, rgba(253,224,71,.55), transparent); filter: blur(3px); animation: tt-beam 1.8s ease-in-out infinite; pointer-events: none; }
.tt-lm-tile { background: radial-gradient(circle at 50% 45%, #fff7cc, #fcd34d 75%) !important; }
.tt-hit { position: absolute; inset: 0; background: var(--c); opacity: 0; animation: tt-hit 1.4s ease-out both, tt-hit-loop 1.1s ease-in-out 1.4s infinite; pointer-events: none; mix-blend-mode: multiply; }
.tt-aim { position: absolute; inset: 2px; border: 3px dashed var(--c); border-radius: 4px; pointer-events: none; box-shadow: inset 0 0 10px var(--c); animation: tt-aim 0.7s ease-in-out infinite alternate; }
.tt-trail { position: absolute; left: 50%; top: 50%; width: 9px; height: 9px; margin: -4.5px; border-radius: 50%; background: var(--c); border: 1.5px solid #fff; pointer-events: none; opacity: 0; animation: tt-trail .3s ease-out both; }
.tt-target { display: flex; flex-direction: column; align-items: center; animation: tt-pin-drop .4s cubic-bezier(.3,1.6,.5,1) both, tt-pin-bob .8s ease-in-out .4s infinite; filter: drop-shadow(0 3px 2px rgba(0,0,0,.5)); }
.tt-target-tag { color: #fff; font-weight: 800; border-radius: 8px; border: 1.5px solid #1c0a03; white-space: nowrap; text-shadow: 0 1px 0 rgba(0,0,0,.5); font-family: Mitr, Kanit, sans-serif; }
@keyframes tt-aim { 0% { opacity: .55; transform: scale(.96) } 100% { opacity: 1; transform: scale(1) } }
@keyframes tt-trail { 0% { opacity: 0; transform: scale(0) } 100% { opacity: .85; transform: scale(1) } }
.tt-ripple { position: absolute; border-radius: 50%; border: 3px solid; pointer-events: none; z-index: 4; animation: tt-ripple 1.6s ease-out infinite; }
.tt-pin { animation: tt-pin-drop .45s cubic-bezier(.3,1.6,.5,1) both, tt-pin-bob 1s ease-in-out .45s infinite; transform-origin: 50% 100%; filter: drop-shadow(0 3px 2px rgba(0,0,0,.5)); }
@keyframes tt-hit { 0% { opacity: .75 } 100% { opacity: .3 } }
@keyframes tt-hit-loop { 0%, 100% { opacity: .3 } 50% { opacity: .5 } }
@keyframes tt-ripple { 0% { transform: scale(.4); opacity: 1 } 100% { transform: scale(1.8); opacity: 0 } }
@keyframes tt-pin-drop { 0% { transform: translateY(-40px) scale(.6); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes tt-pin-bob { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
@keyframes tt-beam { 0%, 100% { opacity: .5 } 50% { opacity: 1 } }
.tt-pop { animation: tt-popin .5s cubic-bezier(.3,1.7,.5,1) both; transform-origin: 50% 100%; }
@keyframes tt-hop { 0% { transform: translateY(0) } 50% { transform: translateY(-40%) } 100% { transform: translateY(0) } }
@keyframes tt-rise { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.6) } 20% { opacity: 1; transform: translate(-50%, -6px) scale(1.1) } 100% { opacity: 0; transform: translate(-50%, -34px) scale(1) } }
@keyframes tt-popin { 0% { transform: scale(0) } 100% { transform: scale(1) } }
@keyframes tt-fly { 0% { transform: translate(0,0); opacity: 0 } 15% { opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)); opacity: .2 } }
@keyframes tt-boom { 0%, 100% { filter: brightness(1) } 50% { filter: brightness(1.6) drop-shadow(0 0 4px #fde047) } }
@keyframes tt-spin { to { transform: rotate(360deg) } }
@keyframes tt-flow { to { background-position: 44px 0 } }
`;
