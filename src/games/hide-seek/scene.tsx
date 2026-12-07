import { memo, type ReactNode } from 'react';
import { BACK_Y, ITEM_H, PROP_SPECS, WORLD_H, WORLD_W, type ItemKind, type Prop, type Theme } from './logic';

/**
 * Hide and Seek drawings: the two backdrops, every prop (drawn upwards from its footprint,
 * back to front) and the five hideable items. All plain SVG, no images.
 */

const LINE = 'rgba(20, 14, 40, .55)';

/** Mix a hex colour towards white (amt > 0) or black (amt < 0). */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/* ───────────────────────── Backdrops ───────────────────────── */

function MarketBackdrop() {
  const lights = Array.from({ length: 13 }, (_, i) => i);
  const bulbs = ['#ff5d73', '#ffc94a', '#5ad1a8', '#ff8a3d', '#b388ff'];
  return (
    <>
      <rect width={WORLD_W} height={WORLD_H} fill="#3b3454" />
      <rect width={WORLD_W} height={BACK_Y + 10} fill="#1b1838" />
      {[
        [30, 22],
        [90, 40],
        [150, 14],
        [240, 30],
        [300, 12],
        [370, 36],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={1.4} fill="#ffe7a3" />
      ))}
      {/* Rooftops of the shophouses behind the market */}
      <path
        d={`M0 ${BACK_Y - 40} H60 V${BACK_Y - 70} H130 V${BACK_Y - 50} H200 V${BACK_Y - 82} H270 V${BACK_Y - 56} H340 V${BACK_Y - 74} H400 V${BACK_Y + 10} H0 Z`}
        fill="#2a2546"
      />
      {[70, 90, 110, 210, 230, 250, 350, 370].map((x, i) => (
        <rect
          key={x}
          x={x}
          y={BACK_Y - 40 + (i % 2) * 12}
          width={10}
          height={12}
          fill="#ffd56b"
          opacity={0.55}
        />
      ))}
      {/* Floor tiles */}
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={`h${i}`}
          x1={0}
          x2={WORLD_W}
          y1={BACK_Y + 30 + i * 38}
          y2={BACK_Y + 30 + i * 38}
          stroke="#463e62"
          strokeWidth={2}
        />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <line
          key={`v${i}`}
          x1={i * 50}
          x2={i * 50 - 18}
          y1={BACK_Y + 10}
          y2={WORLD_H}
          stroke="#463e62"
          strokeWidth={2}
        />
      ))}
      {/* String of lights */}
      <path d="M0 40 Q100 78 200 46 T400 44" stroke="#6b5f8a" strokeWidth={1.5} fill="none" />
      {lights.map((i) => {
        const x = i * 32 + 8;
        const t = x / 400;
        const y = 40 + Math.sin(t * Math.PI * 2) * 14 + 16 * Math.sin(t * Math.PI) - 2;
        return <circle key={i} cx={x} cy={y + 6} r={5} fill={bulbs[i % bulbs.length]} />;
      })}
    </>
  );
}

function RoomBackdrop() {
  return (
    <>
      <rect width={WORLD_W} height={WORLD_H} fill="#c9935f" />
      <rect width={WORLD_W} height={BACK_Y + 8} fill="#f1e2cc" />
      {/* Window with the night outside */}
      <rect x={150} y={22} width={100} height={78} rx={4} fill="#2b3a6b" stroke="#fff" strokeWidth={6} />
      <line x1={200} x2={200} y1={22} y2={100} stroke="#fff" strokeWidth={4} />
      <circle cx={228} cy={42} r={8} fill="#ffe7a3" />
      <path d="M150 22 Q130 60 142 104 L150 104 Z" fill="#ff8fab" />
      <path d="M250 22 Q270 60 258 104 L250 104 Z" fill="#ff8fab" />
      {/* Posters */}
      <rect
        x={30}
        y={34}
        width={46}
        height={60}
        rx={3}
        fill="#7aa7ff"
        stroke={LINE}
        strokeWidth={2}
        transform="rotate(-4 53 64)"
      />
      <circle cx={53} cy={58} r={12} fill="#ffd166" transform="rotate(-4 53 64)" />
      <rect
        x={316}
        y={40}
        width={52}
        height={40}
        rx={3}
        fill="#8bd3a8"
        stroke={LINE}
        strokeWidth={2}
        transform="rotate(3 342 60)"
      />
      <path d="M322 76 L336 56 L348 70 L356 60 L364 76 Z" fill="#2e7d5b" transform="rotate(3 342 60)" />
      {/* Skirting and floor boards */}
      <rect y={BACK_Y + 2} width={WORLD_W} height={8} fill="#e5c9a6" />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={0}
          x2={WORLD_W}
          y1={BACK_Y + 40 + i * 36}
          y2={BACK_Y + 40 + i * 36}
          stroke="#b47f4d"
          strokeWidth={2}
        />
      ))}
      {Array.from({ length: 22 }, (_, i) => {
        const row = i % 11;
        const y = BACK_Y + 40 + row * 36;
        const x = ((i * 97) % 360) + 20;
        return <line key={`s${i}`} x1={x} x2={x} y1={y} y2={y + 36} stroke="#b47f4d" strokeWidth={2} />;
      })}
      {/* A round rug */}
      <ellipse cx={200} cy={430} rx={150} ry={70} fill="#d96c8a" opacity={0.8} />
      <ellipse
        cx={200}
        cy={430}
        rx={120}
        ry={52}
        fill="none"
        stroke="#f6c1d0"
        strokeWidth={4}
        strokeDasharray="10 8"
      />
    </>
  );
}

/* ───────────────────────── Props ───────────────────────── */

type Draw = (p: Prop) => ReactNode;
const S = { stroke: LINE, strokeWidth: 1.6, strokeLinejoin: 'round' as const };

const DRAW: Record<Prop['kind'], Draw> = {
  stall: ({ color, accent }) => (
    <>
      <rect x={-71} y={-112} width={5} height={112} fill="#6b4b36" />
      <rect x={66} y={-112} width={5} height={112} fill="#6b4b36" />
      <path d="M-75 -88 L-62 -118 H62 L75 -88 Z" fill={color} {...S} />
      {[-50, -20, 10, 40].map((x) => (
        <path
          key={x}
          d={`M${x - 12} -88 L${x - 4} -118 H${x + 6} L${x - 2} -88 Z`}
          fill="#fff"
          opacity={0.75}
        />
      ))}
      <path d="M-75 -88 H75 V-80 H-75 Z" fill={shade(color, -0.25)} />
      <rect x={-68} y={-46} width={136} height={10} fill="#a77b58" {...S} />
      <rect x={-68} y={-36} width={136} height={36} fill="#6e4f3a" {...S} />
      {/* Goods piled on the table, a hanging row of bags and price tags */}
      {[-56, -45, -34, -23, -12, -1, 10, 21, 32, 43, 54].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={-50 - (i % 2) * 3}
          r={5.5}
          fill={i % 3 === 0 ? accent : i % 3 === 1 ? shade(accent, 0.3) : color}
          {...S}
          strokeWidth={0.8}
        />
      ))}
      {[-50, -28, -6, 16, 38].map((x, i) => (
        <circle
          key={`t${x}`}
          cx={x + 6}
          cy={-59}
          r={4.5}
          fill={i % 2 ? shade(color, 0.4) : accent}
          {...S}
          strokeWidth={0.8}
        />
      ))}
      {[-58, -40, 44, 60].map((x, i) => (
        <g key={`h${x}`}>
          <line x1={x} x2={x} y1={-80} y2={-74} stroke={LINE} strokeWidth={1} />
          <path
            d={`M${x - 5} -74 H${x + 5} L${x + 4} -64 H${x - 4} Z`}
            fill={i % 2 ? '#fff' : shade(accent, 0.5)}
            {...S}
            strokeWidth={0.8}
          />
        </g>
      ))}
      <rect x={-20} y={-30} width={18} height={9} rx={1} fill="#fff8e7" />
      <rect x={14} y={-30} width={18} height={9} rx={1} fill="#fff8e7" />
      <path d="M-17 -26 H-6 M17 -26 H28" stroke="#e5383b" strokeWidth={1.5} />
    </>
  ),
  cart: ({ color, accent }) => (
    <>
      <rect x={-30} y={-72} width={60} height={18} rx={3} fill="#cfe9ff" opacity={0.85} {...S} />
      <circle cx={-14} cy={-62} r={5} fill={accent} />
      <circle cx={4} cy={-62} r={5} fill={shade(accent, 0.3)} />
      <rect x={-42} y={-56} width={84} height={8} fill={shade(color, 0.35)} {...S} />
      <rect x={-42} y={-48} width={84} height={36} fill={color} {...S} />
      <rect x={-32} y={-40} width={30} height={16} rx={3} fill="#fff" opacity={0.85} />
      <circle cx={-26} cy={-9} r={9} fill="#333" {...S} />
      <circle cx={26} cy={-9} r={9} fill="#333" {...S} />
      <circle cx={-26} cy={-9} r={3} fill="#bbb" />
      <circle cx={26} cy={-9} r={3} fill="#bbb" />
    </>
  ),
  umbrella: ({ color, accent }) => (
    <>
      <ellipse cx={0} cy={-2} rx={12} ry={4} fill="#555" />
      <rect x={-2} y={-96} width={4} height={94} fill="#ddd" {...S} strokeWidth={1} />
      <path d="M-55 -80 L0 -118 L55 -80 Q0 -70 -55 -80 Z" fill={color} {...S} />
      <path d="M-27 -77 L0 -118 L-8 -75 Z" fill={accent} />
      <path d="M27 -77 L0 -118 L18 -75 Z" fill={accent} />
    </>
  ),
  crate: () => (
    <>
      <path d="M-21 -26 L-15 -34 H21 L21 -26 Z" fill="#d6a06a" {...S} />
      <rect x={-21} y={-26} width={42} height={26} fill="#b07a4a" {...S} />
      <line x1={-21} x2={21} y1={-17} y2={-17} stroke={LINE} strokeWidth={1.2} />
      <line x1={-21} x2={21} y1={-8} y2={-8} stroke={LINE} strokeWidth={1.2} />
    </>
  ),
  basket: ({ accent, color }) => (
    <>
      <circle cx={-8} cy={-20} r={6} fill={accent} {...S} strokeWidth={1} />
      <circle cx={4} cy={-21} r={6} fill={color} {...S} strokeWidth={1} />
      <circle cx={12} cy={-17} r={5} fill={shade(accent, 0.3)} {...S} strokeWidth={1} />
      <path d="M-20 -16 H20 L15 0 H-15 Z" fill="#c99a5b" {...S} />
      <path d="M-18 -10 H18 M-16 -5 H16" stroke="#8a6232" strokeWidth={1.4} />
    </>
  ),
  person: ({ color, accent, flip }) => (
    <>
      <ellipse cx={0} cy={-1} rx={12} ry={3} fill="#000" opacity={0.22} />
      <rect x={-7} y={-22} width={5} height={22} fill="#2d2a40" />
      <rect x={2} y={-22} width={5} height={22} fill="#2d2a40" />
      <rect x={-10} y={-44} width={20} height={26} rx={7} fill={color} {...S} />
      <circle cx={0} cy={-50} r={8} fill={flip ? '#d9a07a' : '#f2c7a5'} {...S} strokeWidth={1} />
      <path d="M-8 -51 Q0 -62 8 -51 Z" fill={flip ? '#2b2b2b' : '#5a3a22'} />
      <rect x={6} y={-38} width={8} height={10} rx={2} fill={accent} opacity={0.9} />
    </>
  ),
  stool: ({ color }) => (
    <>
      <path d="M-10 -18 L-13 0 M10 -18 L13 0 M0 -18 V0" stroke={shade(color, -0.25)} strokeWidth={4} />
      <ellipse cx={0} cy={-19} rx={12} ry={5} fill={color} {...S} />
    </>
  ),
  sign: ({ color, accent }) => (
    <>
      <path d="M-14 0 L-10 -44 H10 L14 0" fill="none" stroke="#6b4b36" strokeWidth={3} />
      <rect x={-16} y={-44} width={32} height={34} rx={3} fill="#fff8e7" {...S} />
      <rect x={-11} y={-38} width={22} height={5} rx={2} fill={color} />
      <rect x={-11} y={-29} width={16} height={4} rx={2} fill={accent} />
      <rect x={-11} y={-22} width={20} height={4} rx={2} fill={accent} />
    </>
  ),
  bucket: ({ color }) => (
    <>
      <path d="M-12 -24 H12 L9 0 H-9 Z" fill={color} {...S} />
      <ellipse cx={0} cy={-24} rx={12} ry={4} fill={shade(color, -0.3)} {...S} strokeWidth={1} />
    </>
  ),
  bags: ({ color, accent }) => (
    <>
      <path d="M-17 0 Q-20 -22 -8 -24 Q4 -22 2 0 Z" fill={shade(color, 0.55)} {...S} />
      <path d="M-12 -24 Q-8 -30 -4 -24" fill="none" stroke={LINE} strokeWidth={1.4} />
      <path d="M-2 0 Q-4 -26 8 -28 Q20 -24 17 0 Z" fill={shade(accent, 0.55)} {...S} />
      <path d="M4 -28 Q8 -34 12 -28" fill="none" stroke={LINE} strokeWidth={1.4} />
    </>
  ),
  pot: ({ accent }) => (
    <>
      <ellipse
        cx={-6}
        cy={-34}
        rx={6}
        ry={12}
        fill="#3f9a5b"
        transform="rotate(-25 -6 -34)"
        {...S}
        strokeWidth={1}
      />
      <ellipse
        cx={6}
        cy={-36}
        rx={6}
        ry={12}
        fill="#4fb36b"
        transform="rotate(20 6 -36)"
        {...S}
        strokeWidth={1}
      />
      <ellipse cx={0} cy={-40} rx={5} ry={10} fill="#5ccf7c" {...S} strokeWidth={1} />
      <path d="M-11 -20 H11 L8 0 H-8 Z" fill={shade(accent, -0.1)} {...S} />
    </>
  ),
  bed: ({ color, accent }) => (
    <>
      <rect x={-88} y={-84} width={14} height={84} rx={3} fill="#8a5a3a" {...S} />
      <path d="M-74 -58 L-66 -68 H88 L88 -58 Z" fill="#f7f3ea" {...S} />
      <rect x={-74} y={-58} width={162} height={34} fill="#f0ebe0" {...S} />
      <rect x={-68} y={-70} width={34} height={14} rx={6} fill="#fff" {...S} />
      <path d="M-28 -66 H88 V-24 H-34 Z" fill={color} {...S} />
      <path d="M-10 -66 V-24 M20 -66 V-24 M50 -66 V-24" stroke={shade(color, -0.2)} strokeWidth={3} />
      <rect x={-74} y={-24} width={162} height={18} fill="#8a5a3a" {...S} />
      <rect x={-72} y={-6} width={8} height={6} fill="#5e3c25" />
      <rect x={78} y={-6} width={8} height={6} fill="#5e3c25" />
      <circle cx={60} cy={-50} r={4} fill={accent} />
    </>
  ),
  wardrobe: ({ color }) => (
    <>
      <path d="M-48 -140 L-42 -150 H48 V-140 Z" fill={shade(color, 0.3)} {...S} />
      <rect x={-48} y={-140} width={96} height={134} fill={color} {...S} />
      <line x1={0} x2={0} y1={-136} y2={-10} stroke={LINE} strokeWidth={2} />
      <circle cx={-6} cy={-74} r={3} fill="#fff" />
      <circle cx={6} cy={-74} r={3} fill="#fff" />
      <rect
        x={-40}
        y={-128}
        width={32}
        height={40}
        rx={3}
        fill="none"
        stroke={shade(color, -0.2)}
        strokeWidth={2}
      />
      <rect
        x={8}
        y={-128}
        width={32}
        height={40}
        rx={3}
        fill="none"
        stroke={shade(color, -0.2)}
        strokeWidth={2}
      />
      <rect x={-46} y={-6} width={8} height={6} fill="#5e3c25" />
      <rect x={38} y={-6} width={8} height={6} fill="#5e3c25" />
    </>
  ),
  desk: ({ color, accent }) => (
    <>
      <rect x={-30} y={-76} width={34} height={20} rx={2} fill="#333a4a" {...S} />
      <rect x={-27} y={-73} width={28} height={14} fill="#7fc8ff" />
      <rect x={20} y={-70} width={10} height={14} fill={accent} {...S} strokeWidth={1} />
      <path d="M-62 -48 L-56 -56 H62 V-48 Z" fill={shade(color, 0.35)} {...S} />
      <rect x={-62} y={-48} width={124} height={10} fill={color} {...S} />
      <rect x={20} y={-38} width={38} height={38} fill={shade(color, -0.1)} {...S} />
      <line x1={20} x2={58} y1={-19} y2={-19} stroke={LINE} strokeWidth={1.5} />
      <rect x={-58} y={-38} width={6} height={38} fill={shade(color, -0.2)} />
    </>
  ),
  chair: ({ color }) => (
    <>
      <rect x={-16} y={-60} width={32} height={28} rx={4} fill={color} {...S} />
      <path d="M-18 -26 L-14 -32 H18 V-26 Z" fill={shade(color, 0.3)} {...S} />
      <rect x={-18} y={-26} width={36} height={6} fill={shade(color, -0.2)} {...S} />
      <path d="M-15 -20 V0 M15 -20 V0" stroke={shade(color, -0.35)} strokeWidth={4} />
    </>
  ),
  pillow: ({ color }) => (
    <>
      <rect x={-22} y={-20} width={44} height={20} rx={9} fill={color} {...S} />
      <path d="M-14 -10 H14" stroke={shade(color, -0.2)} strokeWidth={2} strokeDasharray="3 3" />
    </>
  ),
  clothes: ({ color, accent }) => (
    <>
      <path d="M-27 0 Q-26 -14 -10 -16 Q0 -22 12 -15 Q26 -14 27 0 Z" fill={color} {...S} />
      <path d="M-16 -6 Q-4 -18 10 -8 Q4 -2 -16 -6 Z" fill={accent} {...S} strokeWidth={1} />
      <path d="M8 -4 L20 -14 L24 -8 L14 -2 Z" fill={shade(accent, 0.4)} {...S} strokeWidth={1} />
    </>
  ),
  box: () => (
    <>
      <path d="M-21 -30 L-15 -38 H21 V-30 Z" fill="#e0bb85" {...S} />
      <rect x={-21} y={-30} width={42} height={30} fill="#c9a06a" {...S} />
      <rect x={-4} y={-30} width={8} height={30} fill="#e9d9b6" opacity={0.8} />
    </>
  ),
  books: ({ color, accent }) => (
    <>
      <rect x={-16} y={-10} width={32} height={10} rx={1} fill={color} {...S} />
      <rect x={-13} y={-20} width={28} height={10} rx={1} fill={accent} {...S} />
      <rect x={-15} y={-30} width={26} height={10} rx={1} fill={shade(color, 0.35)} {...S} />
    </>
  ),
  lamp: ({ color }) => (
    <>
      <ellipse cx={0} cy={-3} rx={10} ry={4} fill="#555" {...S} strokeWidth={1} />
      <rect x={-1.5} y={-48} width={3} height={45} fill="#777" />
      <path d="M-12 -46 L-7 -66 H7 L12 -46 Z" fill={color} {...S} />
    </>
  ),
  plant: ({ color }) => (
    <>
      <path d="M0 -20 C-18 -30 -14 -46 -4 -48 C-6 -38 -2 -30 0 -20 Z" fill="#3f9a5b" {...S} strokeWidth={1} />
      <path d="M0 -20 C18 -32 16 -44 6 -46 C6 -36 2 -28 0 -20 Z" fill="#4fb36b" {...S} strokeWidth={1} />
      <path d="M-12 -20 H12 L9 0 H-9 Z" fill={color} {...S} />
    </>
  ),
  ball: ({ color, accent }) => (
    <>
      <circle cx={0} cy={-12} r={12} fill={color} {...S} />
      <path d="M-12 -12 H12 M0 -24 Q8 -12 0 0" stroke={accent} strokeWidth={2.5} fill="none" />
    </>
  ),
  shoes: ({ color }) => (
    <>
      <path d="M-16 0 V-8 Q-14 -13 -8 -12 L0 -6 V0 Z" fill={color} {...S} />
      <path d="M2 0 V-8 Q4 -13 10 -12 L16 -6 V0 Z" fill={color} {...S} />
      <path d="M-16 -1 H0 M2 -1 H16" stroke="#fff" strokeWidth={2} />
    </>
  ),
  hamper: ({ color, accent }) => (
    <>
      <path d="M-10 -36 Q-4 -46 4 -38 L6 -34 Z" fill={accent} {...S} strokeWidth={1} />
      <path d="M-20 -34 H20 L16 0 H-16 Z" fill={shade(color, 0.2)} {...S} />
      <path d="M-18 -24 H18 M-17 -14 H17 M-16 -5 H16" stroke={shade(color, -0.25)} strokeWidth={1.6} />
    </>
  ),
  guitar: ({ color }) => (
    <>
      <rect x={-3} y={-72} width={6} height={40} fill="#5e3c25" {...S} strokeWidth={1} />
      <rect x={-5} y={-74} width={10} height={6} rx={2} fill="#3d2718" />
      <circle cx={0} cy={-26} r={10} fill={color} {...S} />
      <circle cx={0} cy={-12} r={13} fill={color} {...S} />
      <circle cx={0} cy={-20} r={3.5} fill="#2b1b10" />
    </>
  ),
  rack: ({ color, accent }) => (
    <>
      <path d="M-28 0 V-72 H28 V0" fill="none" stroke="#9aa0ad" strokeWidth={3} />
      <line x1={-30} x2={30} y1={-70} y2={-70} stroke="#c3c8d2" strokeWidth={3} />
      {[-20, -7, 6, 19].map((x, i) => (
        <path
          key={x}
          d={`M${x - 7} -66 L${x - 9} -40 H${x + 9} L${x + 7} -66 Q${x} -60 ${x - 7} -66 Z`}
          fill={i % 2 ? accent : color}
          {...S}
          strokeWidth={1}
        />
      ))}
      <rect x={-12} y={-30} width={24} height={14} rx={2} fill={shade(color, 0.4)} {...S} strokeWidth={1} />
    </>
  ),
  fruitcrate: ({ color, accent }) => (
    <>
      {[-14, -4, 6, 15, -9, 1, 11].map((x, i) => (
        <circle
          key={i}
          cx={x}
          cy={i < 4 ? -30 : -36}
          r={5.5}
          fill={i % 3 === 0 ? accent : i % 3 === 1 ? color : shade(color, 0.35)}
          {...S}
          strokeWidth={0.8}
        />
      ))}
      <rect x={-22} y={-28} width={44} height={28} fill="#b07a4a" {...S} />
      <line x1={-22} x2={22} y1={-18} y2={-18} stroke={LINE} strokeWidth={1.2} />
      <line x1={-22} x2={22} y1={-9} y2={-9} stroke={LINE} strokeWidth={1.2} />
      <rect x={-8} y={-24} width={16} height={7} rx={1} fill="#fff8e7" opacity={0.9} />
    </>
  ),
  cup: ({ color }) => (
    <>
      <path d="M-5 -13 H5 L4 0 H-4 Z" fill={color} {...S} strokeWidth={1} />
      <rect x={-6} y={-15} width={12} height={3} rx={1} fill="#fff" {...S} strokeWidth={0.8} />
      <line x1={2} x2={4} y1={-15} y2={-21} stroke="#fff" strokeWidth={1.5} />
    </>
  ),
  bottle: ({ color }) => (
    <>
      <rect x={-4} y={-15} width={8} height={15} rx={3} fill={color} opacity={0.85} {...S} strokeWidth={1} />
      <rect x={-2} y={-21} width={4} height={6} fill={shade(color, -0.2)} />
      <rect x={-4} y={-10} width={8} height={4} fill="#fff" opacity={0.8} />
    </>
  ),
  fruit: ({ color }) => (
    <>
      <circle cx={0} cy={-5} r={5.5} fill={color} {...S} strokeWidth={1} />
      <path d="M0 -10 Q2 -13 4 -12" stroke="#3f9a5b" strokeWidth={1.5} fill="none" />
    </>
  ),
  can: ({ color }) => (
    <>
      <rect x={-4.5} y={-13} width={9} height={13} rx={1.5} fill={color} {...S} strokeWidth={1} />
      <ellipse cx={0} cy={-13} rx={4.5} ry={1.5} fill="#d6d9e0" />
      <rect x={-4.5} y={-8} width={9} height={3} fill="#fff" opacity={0.7} />
    </>
  ),
  paper: ({ color }) => (
    <>
      <path d="M-9 0 L-7 -6 L-1 -8 L6 -6 L9 -1 L2 1 Z" fill="#f4efe4" {...S} strokeWidth={0.8} />
      <path d="M-4 -4 L3 -5" stroke={color} strokeWidth={1.2} />
    </>
  ),
  skewer: ({ color }) => (
    <>
      <line x1={-10} x2={10} y1={-2} y2={-4} stroke="#c9a06a" strokeWidth={1.5} />
      {[-5, 0, 5].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={-3.2}
          r={2.6}
          fill={x === 0 ? color : '#a0522d'}
          {...S}
          strokeWidth={0.6}
        />
      ))}
    </>
  ),
  shelf: ({ color, accent }) => (
    <>
      <rect x={-35} y={-112} width={70} height={108} fill="#8a5a3a" {...S} />
      {[-104, -76, -48, -20].map((y, r) => (
        <g key={y}>
          {Array.from({ length: 7 }, (_, i) => (
            <rect
              key={i}
              x={-30 + i * 8.5}
              y={y + (i % 3)}
              width={7}
              height={22 - (i % 3)}
              fill={[color, accent, '#ffd166', '#8bd3a8', '#c3a6ff', '#ff9f68', '#9ad1f5'][(i + r * 2) % 7]}
              {...S}
              strokeWidth={0.7}
            />
          ))}
          <rect x={-33} y={y + 22} width={66} height={3} fill="#5e3c25" />
        </g>
      ))}
      <rect x={-33} y={-4} width={8} height={4} fill="#5e3c25" />
      <rect x={25} y={-4} width={8} height={4} fill="#5e3c25" />
    </>
  ),
  mug: ({ color }) => (
    <>
      <rect x={-6} y={-12} width={10} height={12} rx={2} fill={color} {...S} strokeWidth={1} />
      <path d="M4 -9 Q9 -7 4 -3" fill="none" stroke={LINE} strokeWidth={1.5} />
    </>
  ),
  pen: ({ color }) => (
    <>
      <rect x={-9} y={-4} width={15} height={3.5} rx={1.5} fill={color} {...S} strokeWidth={0.7} />
      <path d="M6 -4 L9 -2.3 L6 -0.5 Z" fill="#333" />
    </>
  ),
  block: ({ color, accent }) => (
    <>
      <path d="M-5 -9 L-2 -11 H6 V-9 Z" fill={shade(color, 0.35)} {...S} strokeWidth={0.7} />
      <rect x={-5} y={-9} width={10} height={9} fill={color} {...S} strokeWidth={0.8} />
      <circle cx={0} cy={-4.5} r={2} fill={accent} />
    </>
  ),
  teddy: ({ color }) => (
    <>
      <circle cx={-6} cy={-19} r={3} fill={color} {...S} strokeWidth={0.8} />
      <circle cx={6} cy={-19} r={3} fill={color} {...S} strokeWidth={0.8} />
      <ellipse cx={0} cy={-6} rx={8} ry={7} fill={color} {...S} strokeWidth={1} />
      <circle cx={0} cy={-15} r={6} fill={color} {...S} strokeWidth={1} />
      <circle cx={0} cy={-13} r={2} fill={shade(color, 0.5)} />
      <circle cx={-2} cy={-16} r={0.9} fill="#231942" />
      <circle cx={2} cy={-16} r={0.9} fill="#231942" />
    </>
  ),
  phone: ({ color }) => (
    <>
      <rect x={-5} y={-16} width={10} height={16} rx={2} fill="#2b2b38" {...S} strokeWidth={0.8} />
      <rect x={-3.5} y={-14} width={7} height={11} fill={shade(color, 0.3)} />
    </>
  ),
  toycar: ({ color }) => (
    <>
      <path d="M-9 -4 V-7 L-5 -10 H4 L8 -6 H10 V-4 Z" fill={color} {...S} strokeWidth={0.9} />
      <rect x={-4} y={-9} width={6} height={3} fill="#cfe9ff" />
      <circle cx={-5} cy={-3} r={2.5} fill="#333" />
      <circle cx={6} cy={-3} r={2.5} fill="#333" />
    </>
  ),
  yarn: ({ color }) => (
    <>
      <circle cx={0} cy={-6} r={6} fill={color} {...S} strokeWidth={1} />
      <path d="M-5 -9 Q0 -4 5 -9 M-5 -4 Q0 1 5 -4" stroke={shade(color, -0.25)} strokeWidth={1} fill="none" />
      <path d="M5 -3 Q10 0 8 2" stroke={color} strokeWidth={1.2} fill="none" />
    </>
  ),
  decoy: ({ item, color, angle }) => <ItemShape kind={item ?? 'duck'} angle={angle ?? 0} color={color} />,
};

/* ───────────────────────── Items ───────────────────────── */

const ITEM_DRAW: Record<ItemKind, (c: string) => ReactNode> = {
  duck: (c) => (
    <>
      <ellipse cx={-2} cy={-7} rx={11} ry={7} fill={c} {...S} />
      <path d="M-11 -9 Q-15 -13 -12 -5" fill={c} {...S} strokeWidth={1} />
      <circle cx={6} cy={-15} r={6} fill={c} {...S} />
      <path d="M11 -15 L17 -13 L11 -11 Z" fill="#ff8a1f" />
      <circle cx={7} cy={-16.5} r={1.2} fill="#231942" />
      <path d="M-6 -8 Q0 -3 4 -8" fill="none" stroke={shade(c, -0.25)} strokeWidth={1.4} />
    </>
  ),
  key: (c) => (
    <>
      <circle cx={-6} cy={-11} r={6} fill="none" stroke={c} strokeWidth={4} />
      <circle cx={-6} cy={-11} r={6} fill="none" stroke={LINE} strokeWidth={0.8} />
      <rect x={0} y={-13} width={13} height={4} fill={c} {...S} strokeWidth={0.8} />
      <rect x={8} y={-9} width={3} height={4} fill={c} />
      <rect x={12} y={-9} width={2} height={3} fill={c} />
    </>
  ),
  cat: (c) => (
    <>
      <path d="M8 -4 Q16 -6 13 -14" fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={0} cy={-7} rx={9} ry={7} fill={c} {...S} />
      <circle cx={-5} cy={-15} r={6} fill={c} {...S} />
      <path d="M-10 -18 L-9 -24 L-6 -20 Z M-3 -20 L0 -24 L0 -18 Z" fill={c} {...S} strokeWidth={1} />
      <circle cx={-7} cy={-15} r={1} fill={c === '#3b3448' ? '#ffd166' : '#231942'} />
      <circle cx={-3} cy={-15} r={1} fill={c === '#3b3448' ? '#ffd166' : '#231942'} />
    </>
  ),
  slipper: (c) => (
    <>
      <ellipse cx={0} cy={-8} rx={12} ry={6} fill={c} {...S} />
      <path d="M-4 -12 Q2 -2 8 -12" fill="none" stroke={shade(c, 0.6)} strokeWidth={3} />
    </>
  ),
  sock: (c) => (
    <>
      <path d="M-6 -20 H4 V-8 L10 -6 Q12 0 6 0 H-6 Z" fill={c} {...S} />
      <rect x={-6} y={-20} width={10} height={3} fill={shade(c, -0.35)} />
      <rect x={-6} y={-14} width={10} height={3} fill={shade(c, -0.2)} />
    </>
  ),
};

export function ItemShape({ kind, angle = 0, color }: { kind: ItemKind; angle?: number; color: string }) {
  return <g transform={`rotate(${angle} 0 ${-ITEM_H / 2})`}>{ITEM_DRAW[kind](color)}</g>;
}

/* ───────────────────────── Scene ───────────────────────── */

export interface SceneItem {
  kind: ItemKind;
  x: number;
  y: number;
  angle: number;
  color: string;
}

function PropView({ p }: { p: Prop }) {
  const s = PROP_SPECS[p.kind];
  const flip = p.flip && !['stall', 'wardrobe', 'bed', 'desk', 'shelf', 'decoy'].includes(p.kind);
  return (
    <g transform={`translate(${p.x} ${p.y})${flip ? ' scale(-1 1)' : ''}`} data-w={s.w}>
      {DRAW[p.kind](p)}
    </g>
  );
}

const Backdrop = memo(function Backdrop({ theme }: { theme: Theme }) {
  return theme === 'market' ? <MarketBackdrop /> : <RoomBackdrop />;
});

/** The whole picture; the item (if any) is slotted in at its depth so things in front cover it. */
export const SceneSvg = memo(function SceneSvg({
  theme,
  props,
  item,
  children,
}: {
  theme: Theme;
  props: readonly Prop[];
  item: SceneItem | null;
  children?: ReactNode;
}) {
  const before = item ? props.filter((p) => p.y <= item.y) : props;
  const after = item ? props.filter((p) => p.y > item.y) : [];
  return (
    <svg
      viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <Backdrop theme={theme} />
      {before.map((p, i) => (
        <PropView key={`b${i}`} p={p} />
      ))}
      {item && (
        <g transform={`translate(${item.x} ${item.y})`}>
          <ItemShape kind={item.kind} angle={item.angle} color={item.color} />
        </g>
      )}
      {after.map((p, i) => (
        <PropView key={`a${i}`} p={p} />
      ))}
      {children}
    </svg>
  );
});
