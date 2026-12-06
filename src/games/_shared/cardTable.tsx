/* eslint-disable react-refresh/only-export-components -- themes and layout helpers live beside the table components */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Avatar } from '@/ui';
import { DISPLAY, INK, SUN, btn } from './ui';

/**
 * Shared pieces for the card games' table screens (first made for Poker): a measured
 * play area, an oval felt table themed per game, seats placed round the table with the
 * phone holder at the bottom, a seat badge, and the in-game hand-over veil that dims
 * and blurs the table instead of cutting to a full-screen colour.
 */

export interface TableTheme {
  /** Page background behind the table. */
  bg: string;
  /** Felt gradient: centre, middle, edge. */
  felt: [string, string, string];
  /** Wooden or leather rim: top, bottom. */
  rim: [string, string];
  /** Thin line printed on the felt. */
  line: string;
  /** Card back stripes. */
  back: [string, string];
}

export const THEMES = {
  poker: {
    bg: 'radial-gradient(ellipse at 50% 40%, #2b2b3c 0%, #15151f 75%)',
    felt: ['#2fa66a', '#1a7a4a', '#11583a'],
    rim: ['#3a2a20', '#1f1611'],
    line: 'rgba(255,255,255,.12)',
    back: ['#e8467c', '#ff6f9f'],
  },
  /** Pok Deng: a Thai card circle, red felt and a gold-trimmed rim. */
  pokDeng: {
    bg: 'radial-gradient(ellipse at 50% 35%, #3a1420 0%, #1a0910 78%)',
    felt: ['#c8324a', '#9c1f33', '#6e1222'],
    rim: ['#d9a441', '#7a5213'],
    line: 'rgba(255, 214, 120, .35)',
    back: ['#b8202f', '#e04a58'],
  },
  /** Baccarat: a casino-blue felt with a dark leather rim. */
  baccarat: {
    bg: 'radial-gradient(ellipse at 50% 35%, #152238 0%, #0a101c 78%)',
    felt: ['#2f6fa3', '#1d4f7c', '#123456'],
    rim: ['#4a2f1f', '#22140c'],
    line: 'rgba(255, 230, 160, .35)',
    back: ['#1d4f9c', '#3b7ad1'],
  },
  /** Ohana Cards: a tropical teal felt with a bamboo rim and hibiscus-pink backs. */
  ohana: {
    bg: 'radial-gradient(ellipse at 50% 35%, #123a3a 0%, #071c1d 78%)',
    felt: ['#22a596', '#147a70', '#0b524c'],
    rim: ['#d6a764', '#7d5426'],
    line: 'rgba(255, 236, 190, .32)',
    back: ['#e8467c', '#ff7aa8'],
  },
} satisfies Record<string, TableTheme>;

/** Track the size of the element the ref is attached to. */
export function useBoxSize(initial = { w: 375, h: 680 }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState(initial);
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
  return [setBox, size] as const;
}

export interface TableGeometry {
  landscape: boolean;
  /** Play area (left of / above the action panel). */
  areaW: number;
  areaH: number;
  panelW: number;
  panelH: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** A comfortable card width for the middle of the table. */
  card: number;
  /** Avatar size. */
  avatar: number;
}

export function tableGeometry(
  w: number,
  h: number,
  panel = { portrait: 150, landscape: 190 },
): TableGeometry {
  const landscape = w > h * 1.05;
  const panelW = landscape ? Math.min(panel.landscape, w * 0.26) : w;
  const panelH = landscape ? h : Math.min(panel.portrait, h * 0.24);
  const areaW = landscape ? w - panelW - 8 : w;
  const areaH = landscape ? h : h - panelH - 6;
  const cx = areaW / 2;
  const cy = areaH * (landscape ? 0.46 : 0.45);
  const rx = areaW * (landscape ? 0.36 : 0.38);
  const ry = areaH * (landscape ? 0.3 : 0.28);
  const card = Math.max(30, Math.min(areaW * (landscape ? 0.085 : 0.145), areaH * (landscape ? 0.15 : 0.09)));
  const avatar = Math.max(30, Math.min(56, card * 0.95));
  return { landscape, areaW, areaH, panelW, panelH, cx, cy, rx, ry, card, avatar };
}

/**
 * Where seat `i` of `n` sits, with `viewer` at the bottom. `above` is how much room the
 * seat needs above its centre (e.g. for cards), so nothing leaves the screen.
 */
export function seatPosition(
  g: TableGeometry,
  i: number,
  n: number,
  viewer: number,
  above: number,
  /** Optional fixed slot (0 = bottom, going clockwise) instead of seating order. */
  slot?: number,
): [number, number] {
  const k = slot ?? (((i - viewer) % n) + n) % n;
  const ang = Math.PI / 2 + (k * 2 * Math.PI) / n;
  const x = g.cx + Math.cos(ang) * g.rx * 1.12;
  const y = g.cy + Math.sin(ang) * g.ry * 1.22;
  const top = g.avatar * 0.5 + above + 4;
  const bottom = g.areaH - g.avatar * 0.5 - 30;
  return [
    Math.min(g.areaW - g.avatar * 1.1, Math.max(g.avatar * 1.1, x)),
    Math.min(bottom, Math.max(top, y)),
  ];
}

/**
 * Slots for everyone with the viewer at the bottom (slot 0) and `opposite` (e.g. the
 * dealer) straight across; everyone else keeps seating order in the remaining slots.
 */
export function slotsWithOpposite(n: number, viewer: number, opposite: number): number[] {
  const slots = Array<number>(n).fill(0);
  if (opposite === viewer || opposite < 0) {
    for (let i = 0; i < n; i++) slots[i] = (((i - viewer) % n) + n) % n;
    return slots;
  }
  const across = Math.round(n / 2);
  const free = Array.from({ length: n - 1 }, (_, k) => k + 1).filter((k) => k !== across);
  let f = 0;
  for (let step = 1; step < n; step++) {
    const i = (viewer + step) % n;
    if (i === opposite) slots[i] = across;
    else slots[i] = free[f++]!;
  }
  slots[viewer] = 0;
  return slots;
}

/** The oval table: rim, felt and a printed line. */
export function Felt({ g, theme, children }: { g: TableGeometry; theme: TableTheme; children?: ReactNode }) {
  const { cx, cy, rx, ry } = g;
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: cx - rx - 18,
          top: cy - ry - 18,
          width: (rx + 18) * 2,
          height: (ry + 18) * 2,
          borderRadius: '50%',
          background: `linear-gradient(180deg, ${theme.rim[0]}, ${theme.rim[1]})`,
          boxShadow: '0 18px 40px rgba(0,0,0,.6), inset 0 2px 0 rgba(255,255,255,.18)',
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
          background: `radial-gradient(ellipse at 50% 45%, ${theme.felt[0]} 0%, ${theme.felt[1]} 60%, ${theme.felt[2]} 100%)`,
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
          border: `2px solid ${theme.line}`,
        }}
      />
      {children}
    </>
  );
}

/** Avatar in a ring with a name plate; `ring` colours it (active, winner…). */
export function SeatBadge({
  name,
  avatarId,
  color,
  size,
  ring,
  sub,
  subColor = '#7cc8ff',
  corner,
  pulse = false,
}: {
  name: string;
  avatarId: string;
  color: string;
  size: number;
  ring: string;
  sub?: ReactNode;
  subColor?: string;
  /** Small marker on the avatar (e.g. a dealer disc). */
  corner?: ReactNode;
  pulse?: boolean;
}) {
  return (
    <>
      <div
        className={pulse ? 'ct-ring' : undefined}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          padding: 3,
          background: ring,
          boxShadow: '0 4px 10px rgba(0,0,0,.45)',
          position: 'relative',
          zIndex: 2,
          boxSizing: 'border-box',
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
          <Avatar id={avatarId} color={color} size={size - 8} />
        </div>
        {corner}
      </div>
      <div style={plate}>
        <div
          style={{
            fontSize: Math.max(11, size * 0.24),
            whiteSpace: 'nowrap',
            maxWidth: size * 2.4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {name}
        </div>
        {sub !== undefined && (
          <div style={{ fontSize: Math.max(11, size * 0.25), color: subColor, fontFamily: DISPLAY }}>
            {sub}
          </div>
        )}
      </div>
    </>
  );
}

/** In-game hand-over: dims and blurs the table, names the next player on a dark card. */
export function HandoffVeil({
  player,
  title,
  message,
  ready,
  leaving,
  onReady,
}: {
  player: { name: string; avatarId: string; color: string };
  title: string;
  message: string;
  ready: string;
  leaving: boolean;
  onReady: () => void;
}) {
  return (
    <div className={leaving ? 'ct-veil ct-veil-out' : 'ct-veil'} style={veil} onClick={onReady}>
      <div className={leaving ? 'ct-pass ct-pass-out' : 'ct-pass'} style={passCard}>
        <div style={{ fontSize: 13, color: '#b9b9cc' }}>{title}</div>
        <div className="ct-ring" style={{ ...passAvatar, background: player.color }}>
          <Avatar id={player.avatarId} color={player.color} size={72} />
        </div>
        <div style={{ fontFamily: DISPLAY, fontSize: 26 }}>{player.name}</div>
        <div style={{ fontSize: 13, color: '#b9b9cc', maxWidth: 240 }}>{message}</div>
        <button
          type="button"
          onClick={onReady}
          style={{ ...btn(SUN, INK), fontSize: 17, padding: '10px 26px' }}
        >
          {ready}
        </button>
      </div>
    </div>
  );
}

/** A small round dealer marker for a seat corner. */
export function DealerDisc({ size, label = 'D' }: { size: number; label?: string }) {
  return (
    <div
      style={{
        position: 'absolute',
        right: -6,
        bottom: -2,
        minWidth: size,
        height: size,
        padding: '0 3px',
        boxSizing: 'border-box',
        borderRadius: 999,
        background: 'radial-gradient(circle at 35% 30%, #fff, #ddd)',
        color: INK,
        border: `2px solid ${INK}`,
        display: 'grid',
        placeItems: 'center',
        fontFamily: DISPLAY,
        fontSize: size * 0.55,
        boxShadow: '0 2px 4px rgba(0,0,0,.4)',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </div>
  );
}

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
  color: '#fff',
};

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

/** Shared panel look under / beside the table. */
export const panelStyle = (g: TableGeometry): CSSProperties => ({
  position: 'absolute',
  ...(g.landscape
    ? { right: 6, top: 6, bottom: 6, width: g.panelW }
    : { left: 6, right: 6, bottom: 6, height: g.panelH }),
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
  color: '#fff',
});

export function tableButton(bg: string, color: string): CSSProperties {
  return {
    ...btn(bg, color),
    fontSize: 15,
    padding: '9px 4px',
    boxShadow: `0 3px 0 ${INK}`,
    borderWidth: 2,
    borderRadius: 14,
  };
}

export const TABLE_CSS = `
@keyframes ct-ring { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, .9), 0 4px 10px rgba(0,0,0,.45) } 50% { box-shadow: 0 0 0 7px rgba(255, 201, 60, 0), 0 4px 10px rgba(0,0,0,.45) } }
.ct-ring { animation: ct-ring 1.1s ease-in-out infinite }
@keyframes ct-veil-in { from { opacity: 0 } to { opacity: 1 } }
.ct-veil { animation: ct-veil-in 320ms ease-out both }
.ct-veil-out { animation: ct-veil-in 240ms ease-in reverse both }
@keyframes ct-pass-in { from { opacity: 0; transform: translateY(18px) scale(.94) } to { opacity: 1; transform: none } }
.ct-pass { animation: ct-pass-in 380ms cubic-bezier(.2,.9,.3,1.1) 80ms both }
.ct-pass-out { animation: ct-pass-in 220ms ease-in reverse both }
.ct-seat { transition: left 560ms cubic-bezier(.4,.1,.2,1), top 560ms cubic-bezier(.4,.1,.2,1), opacity 300ms }
@keyframes ct-pop { 0% { transform: translate(-50%, 10px) scale(.3); opacity: 0 } 60% { transform: translate(-50%, 0) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, 0) scale(1) } }
.ct-pop { animation: ct-pop 620ms cubic-bezier(.3,1.6,.5,1) both }
@keyframes ct-bubble { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.7) } 15% { opacity: 1; transform: translate(-50%, 0) scale(1) } 80% { opacity: 1 } 100% { opacity: 0 } }
.ct-bubble { animation: ct-bubble 2.4s ease-out both }
`;
