import type { Vehicle } from './logic';

/** Canvas drawings, each centred on (0, 0) in units of one cell, so callers translate and scale. */
export const INK = '#231942';
const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

export function box(g: G, x: number, y: number, w: number, h: number, r: number, fill: string, line = 0.06) {
  g.beginPath();
  const q = Math.min(r, w / 2, h / 2);
  g.moveTo(x + q, y);
  g.arcTo(x + w, y, x + w, y + h, q);
  g.arcTo(x + w, y + h, x, y + h, q);
  g.arcTo(x, y + h, x, y, q);
  g.arcTo(x, y, x + w, y, q);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = INK;
    g.stroke();
  }
}

export function disc(g: G, x: number, y: number, r: number, fill: string, line = 0.06) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = INK;
    g.stroke();
  }
}

const wheel = (g: G, x: number, y: number, r: number, turn: number) => {
  disc(g, x, y, r, '#1f2937', 0.04);
  disc(g, x, y, r * 0.5, '#d1d5db', 0);
  g.strokeStyle = '#4b5563';
  g.lineWidth = 0.04;
  g.beginPath();
  g.moveTo(x - Math.cos(turn) * r * 0.5, y - Math.sin(turn) * r * 0.5);
  g.lineTo(x + Math.cos(turn) * r * 0.5, y + Math.sin(turn) * r * 0.5);
  g.stroke();
};

const PAINT = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#ec4899', '#f97316'];

/** Drawn driving right; flip horizontally for the other way. `t` animates wheels and bounce. */
export function vehicle(g: G, type: Vehicle, hue: number, t: number) {
  const c = PAINT[hue % PAINT.length]!;
  const bob = Math.sin(t * 22 + hue) * 0.012;
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.ellipse(0, 0.38, type === 'bus' ? 1.5 : type === 'moto' ? 0.45 : 0.8, 0.09, 0, 0, TAU);
  g.fill();
  g.save();
  g.translate(0, bob);
  if (type === 'car') {
    box(g, -0.42, -0.4, 0.86, 0.45, 0.16, c);
    box(g, -0.33, -0.31, 0.32, 0.25, 0.06, '#e0f2fe', 0.04);
    box(g, 0.05, -0.31, 0.3, 0.25, 0.06, '#e0f2fe', 0.04);
    box(g, -0.84, -0.08, 1.68, 0.4, 0.13, c);
    disc(g, 0.76, 0.06, 0.07, '#fef9c3', 0.03);
    disc(g, -0.77, 0.06, 0.05, '#7f1d1d', 0);
    wheel(g, -0.48, 0.32, 0.15, t * 18);
    wheel(g, 0.5, 0.32, 0.15, t * 18);
  } else if (type === 'bus') {
    box(g, -1.48, -0.44, 2.96, 0.74, 0.12, c);
    g.fillStyle = '#fff7ed';
    g.fillRect(-1.45, 0.02, 2.9, 0.1);
    for (let i = 0; i < 6; i++) {
      box(g, -1.36 + i * 0.42, -0.34, 0.33, 0.27, 0.05, '#e0f2fe', 0.035);
      disc(g, -1.2 + i * 0.42, -0.14, 0.07, ['#f6c9a0', '#dfa06c', '#fcd3a8'][(i + hue) % 3]!, 0.02);
    }
    box(g, 1.18, -0.34, 0.24, 0.4, 0.05, '#e0f2fe', 0.035);
    disc(g, 1.4, 0.17, 0.06, '#fef9c3', 0.03);
    wheel(g, -0.95, 0.31, 0.17, t * 12);
    wheel(g, 0.95, 0.31, 0.17, t * 12);
  } else if (type === 'tuk') {
    g.strokeStyle = INK;
    g.lineWidth = 0.06;
    g.beginPath();
    g.moveTo(-0.5, -0.36);
    g.lineTo(-0.5, 0);
    g.moveTo(0.3, -0.36);
    g.lineTo(0.42, 0);
    g.stroke();
    disc(g, 0.12, -0.13, 0.12, '#dfa06c', 0.04);
    box(g, -0.62, -0.45, 1.06, 0.14, 0.06, '#facc15');
    box(g, -0.62, -0.03, 1.2, 0.33, 0.1, '#2563eb');
    g.fillStyle = '#facc15';
    g.fillRect(-0.58, 0.1, 1.1, 0.07);
    disc(g, 0.56, 0.08, 0.06, '#fef9c3', 0.03);
    wheel(g, -0.38, 0.33, 0.13, t * 20);
    wheel(g, 0.42, 0.33, 0.13, t * 20);
  } else if (type === 'moto') {
    wheel(g, -0.3, 0.27, 0.16, t * 26);
    wheel(g, 0.32, 0.27, 0.16, t * 26);
    box(g, -0.34, 0.02, 0.6, 0.18, 0.08, c, 0.05);
    g.strokeStyle = INK;
    g.lineWidth = 0.06;
    g.beginPath();
    g.moveTo(0.32, 0.25);
    g.lineTo(0.2, -0.12);
    g.stroke();
    box(g, -0.2, -0.24, 0.28, 0.32, 0.1, '#fb923c', 0.05); // the win's orange vest
    disc(g, -0.03, -0.34, 0.14, '#1f2937', 0.04);
    box(g, 0, -0.38, 0.12, 0.1, 0.03, '#93c5fd', 0);
    disc(g, 0.36, 0.02, 0.05, '#fef9c3', 0.02);
  } else {
    box(g, -0.7, -0.26, 1.1, 0.54, 0.08, '#fff');
    g.fillStyle = '#f9a8d4';
    for (let i = 0; i < 4; i++) g.fillRect(-0.67 + i * 0.27, -0.26, 0.13, 0.17);
    box(g, 0.36, -0.12, 0.34, 0.4, 0.08, '#7dd3fc');
    disc(g, 0.5, -0.24, 0.12, '#dfa06c', 0.04);
    g.fillStyle = '#d97706';
    g.beginPath();
    g.moveTo(-0.3, -0.3);
    g.lineTo(-0.02, -0.3);
    g.lineTo(-0.16, 0.02);
    g.fill();
    disc(g, -0.16, -0.38, 0.13, ['#f472b6', '#a7f3d0', '#fde68a'][hue % 3]!, 0.04);
    wheel(g, -0.42, 0.32, 0.14, t * 9);
    wheel(g, 0.45, 0.32, 0.14, t * 9);
  }
  g.restore();
}

export function boat(g: G, hue: number, t: number) {
  g.save();
  g.rotate(Math.sin(t * 2 + hue) * 0.02);
  g.beginPath();
  g.moveTo(-1.28, -0.2);
  g.quadraticCurveTo(0, 0.02, 1.28, -0.2);
  g.quadraticCurveTo(1.05, 0.34, 0.6, 0.34);
  g.lineTo(-0.6, 0.34);
  g.quadraticCurveTo(-1.05, 0.34, -1.28, -0.2);
  g.fillStyle = ['#b45309', '#92400e', '#a16207'][hue % 3]!;
  g.fill();
  g.lineWidth = 0.06;
  g.strokeStyle = INK;
  g.stroke();
  ['🥭', '🍉', '🍌', '🥥'].forEach((f, i) => {
    g.font = '0.34px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(f, i < 2 ? -0.95 + i * 0.3 : 0.35 + i * 0.3 - 0.3, -0.12);
  });
  g.restore();
}

export function trainCar(g: G, x: number, w: number, front: 0 | 1 | -1, t: number) {
  box(g, x, -0.46, w, 0.82, front ? 0.24 : 0.08, front ? '#f59e0b' : '#7c3aed', 0.07);
  g.fillStyle = front ? '#7c3aed' : '#f59e0b';
  g.fillRect(x + 0.04, 0.08, w - 0.08, 0.12);
  const n = Math.max(1, Math.floor(w / 0.75));
  for (let i = 0; i < n; i++) box(g, x + (w / n) * (i + 0.5) - 0.23, -0.32, 0.46, 0.3, 0.06, '#e0f2fe', 0.04);
  for (let i = 0; i < 3; i++) wheel(g, x + (w / 3) * (i + 0.5), 0.36, 0.12, t * 40);
}

export interface HenLook {
  body: string;
  /** 0–1 through a hop. */
  hop: number;
  scared: boolean;
  blink: boolean;
  t: number;
  crown: boolean;
}

/** A round chicken seen from the front and slightly above, standing on (0, 0.4). */
export function hen(g: G, look: HenLook) {
  const flap =
    look.hop > 0 ? Math.sin(look.hop * Math.PI) : look.scared ? Math.abs(Math.sin(look.t * 30)) * 0.8 : 0;
  g.strokeStyle = '#d97706';
  g.lineWidth = 0.07;
  g.lineCap = 'round';
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(s * 0.12, 0.2);
    g.lineTo(s * (0.12 + flap * 0.06), 0.4 - flap * 0.05);
    g.lineTo(s * (0.22 + flap * 0.06), 0.42 - flap * 0.05);
  }
  g.stroke();
  // Tail and wings
  disc(g, -0.27, -0.02, 0.12, look.body);
  disc(g, 0.27, -0.02, 0.12, look.body);
  disc(g, 0, 0.02, 0.33, look.body);
  g.fillStyle = 'rgba(255,255,255,.6)';
  g.beginPath();
  g.ellipse(0, 0.13, 0.2, 0.17, 0, 0, TAU);
  g.fill();
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 0.28, 0);
    g.rotate(s * (-0.2 - flap * 1.7));
    g.beginPath();
    g.ellipse(0, 0.11, 0.1, 0.19, 0, 0, TAU);
    g.fillStyle = look.body;
    g.fill();
    g.lineWidth = 0.05;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
  }
  // Comb, face
  for (const [x, y, r] of [
    [-0.1, -0.44, 0.08],
    [0, -0.49, 0.1],
    [0.1, -0.44, 0.08],
  ] as const)
    disc(g, x, y, r, '#ef4444', 0.045);
  disc(g, 0, -0.22, 0.24, look.body);
  const r = look.scared ? 0.085 : 0.065;
  for (const s of [-1, 1]) {
    disc(g, s * 0.1, -0.26, r, '#fff', 0.03);
    if (!look.blink || look.scared) disc(g, s * 0.1, -0.26, look.scared ? 0.03 : 0.042, INK, 0);
  }
  g.beginPath();
  g.moveTo(-0.08, -0.17);
  g.lineTo(0.08, -0.17);
  g.lineTo(0, look.scared ? 0 : -0.06);
  g.closePath();
  g.fillStyle = '#f59e0b';
  g.fill();
  g.lineWidth = 0.04;
  g.strokeStyle = INK;
  g.stroke();
  if (look.scared) disc(g, 0, -0.1, 0.04, '#7f1d1d', 0);
  if (look.crown) {
    g.beginPath();
    g.moveTo(-0.2, -0.5);
    g.lineTo(-0.24, -0.8);
    g.lineTo(-0.1, -0.64);
    g.lineTo(0, -0.86);
    g.lineTo(0.1, -0.64);
    g.lineTo(0.24, -0.8);
    g.lineTo(0.2, -0.5);
    g.closePath();
    g.fillStyle = '#fde047';
    g.fill();
    g.stroke();
  }
}

export function dog(g: G, t: number) {
  const run = Math.sin(t * 26);
  g.strokeStyle = INK;
  g.lineWidth = 0.1;
  g.lineCap = 'round';
  g.beginPath();
  for (const [x, s] of [
    [-0.28, 1],
    [-0.16, -1],
    [0.16, 1],
    [0.28, -1],
  ] as const) {
    g.moveTo(x, 0.12);
    g.lineTo(x + run * s * 0.14, 0.38);
  }
  g.moveTo(-0.38, -0.05);
  g.lineTo(-0.56, -0.24 + run * 0.06);
  g.stroke();
  box(g, -0.42, -0.14, 0.78, 0.32, 0.15, '#b45309');
  disc(g, 0.42, -0.2, 0.21, '#b45309');
  box(g, 0.48, -0.2, 0.24, 0.15, 0.06, '#fde68a', 0.04);
  disc(g, 0.7, -0.17, 0.045, INK, 0);
  disc(g, 0.44, -0.26, 0.035, INK, 0);
  box(g, 0.26, -0.36, 0.13, 0.25, 0.06, '#78350f', 0.04);
  g.fillStyle = '#ef4444';
  g.fillRect(0.52, -0.05, 0.12, 0.09 + Math.abs(run) * 0.04);
}
