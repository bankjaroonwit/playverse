import { burst, stepParticles, type Particle } from '../_shared/canvas';
import type { Play, Pt } from './levels';
import { CAT_R, DURIAN_R, HOLD_MS, LINE_R, TOP, WIDTH, type Sim } from './sim';

const INK = '#14202e';

/** Where the level sits in a canvas of w × h CSS pixels. */
export interface View {
  w: number;
  h: number;
  /** Pixels per unit. */
  s: number;
  ox: number;
  /** Screen y of the level's y = 0. */
  oy: number;
}
export function viewOf(w: number, h: number): View {
  const s = Math.min(w / WIDTH, h / TOP);
  const spare = h - TOP * s;
  return { w, h, s, ox: (w - WIDTH * s) / 2, oy: h - spare * 0.4 };
}
export const toWorld = (v: View, px: number, py: number): Pt => [(px - v.ox) / v.s, (v.oy - py) / v.s];

/** Everything that only exists for show. */
export class Looks {
  particles: Particle[] = [];
  floats: { x: number; y: number; text: string; color: string; t: number }[] = [];
  shake = 0;
  flash = 0;
  t = 0;
  burst(v: View, x: number, y: number, color: string, n: number, speed = 160) {
    burst(this.particles, v.ox + x * v.s, v.oy - y * v.s, color, n, speed);
  }
  say(x: number, y: number, text: string, color: string) {
    this.floats.push({ x, y, text, color, t: 0 });
  }
}

export interface Scene {
  play: Play;
  sim: Sim;
  /** The stroke being drawn. */
  stroke: readonly Pt[];
  hint: boolean;
  pen: boolean;
  won: boolean;
}

export function draw(g: CanvasRenderingContext2D, v: View, scene: Scene, looks: Looks, dt: number): void {
  const { play, sim } = scene;
  looks.t += dt;
  looks.shake = Math.max(0, looks.shake - dt * 2.4);
  looks.flash = Math.max(0, looks.flash - dt * 2.5);
  const X = (x: number) => v.ox + x * v.s;
  const Y = (y: number) => v.oy - y * v.s;
  const s = v.s;

  g.clearRect(0, 0, v.w, v.h);
  sky(g, v, looks.t);
  g.save();
  if (looks.shake) {
    const k = looks.shake * 9;
    g.translate(Math.sin(looks.t * 90) * k, Math.cos(looks.t * 77) * k);
  }
  g.lineJoin = 'round';
  g.lineCap = 'round';

  if (sim.wind) gusts(g, v, sim.wind, looks.t);
  for (const [x, y] of play.jars) jar(g, X(x), Y(y), s, sim.state === 'draw' ? 0 : looks.t);

  // Water first: the banks are drawn over its edges.
  for (const [x0, , x1, y1] of play.water ?? []) water(g, X(x0), X(x1), Y(y1), v.h, s, looks.t);
  for (const [x0, y0, x1, y1] of play.solids) {
    const left = x0 <= 0 ? 0 : X(x0);
    const right = x1 >= WIDTH ? v.w : X(x1);
    ground(g, left, Y(y1), right - left, (y0 <= 0 ? v.h : Y(y0)) - Y(y1), s);
  }
  for (const pts of play.slopes ?? [])
    slope(
      g,
      pts.map(([x, y]) => [x >= WIDTH ? v.w : x <= 0 ? 0 : X(x), Y(y)]),
      s,
    );
  for (const [x0, y0, x1, y1] of play.spikes ?? [])
    spikes(g, x0 <= 0 ? 0 : X(x0), x1 >= WIDTH ? v.w : X(x1), Y(y0), Y(y1), s);

  const at = (b: { getPosition(): { x: number; y: number }; getAngle(): number }, fn: () => void) => {
    const p = b.getPosition();
    g.save();
    g.translate(X(p.x), Y(p.y));
    g.rotate(-b.getAngle());
    fn();
    g.restore();
  };
  sim.crates.forEach((b, i) => at(b, () => crate(g, (play.crates![i]![2] ?? 0.9) * s)));
  sim.planks.forEach((b, i) => at(b, () => plank(g, play.planks![i]![2] * s, 0.22 * s)));
  for (const b of sim.durians) at(b, () => durian(g, DURIAN_R * s));

  if (scene.hint && sim.state === 'draw') {
    g.setLineDash([s * 0.18, s * 0.22]);
    g.lineDashOffset = -looks.t * s * 0.8;
    trail(
      g,
      play.solution.map(([x, y]) => [X(x), Y(y)]),
      '#fde047',
      s * 0.1,
    );
    g.setLineDash([]);
  }

  // The cat knows when trouble is near.
  const home = sim.cat.getPosition();
  const near = Math.min(
    9,
    ...sim.bugs.map((b) => Math.hypot(b.body.getPosition().x - home.x, b.body.getPosition().y - home.y)),
  );
  const mood = sim.state === 'lost' ? 'hurt' : scene.won ? 'happy' : near < 1.6 ? 'scared' : 'sleep';
  at(sim.cat, () => cat(g, CAT_R * s, mood, looks.t));
  if (mood === 'sleep') {
    g.fillStyle = '#e0e7ff';
    for (let i = 0; i < 3; i++) {
      const k = (looks.t * 0.5 + i / 3) % 1;
      g.globalAlpha = Math.sin(k * Math.PI);
      g.font = `700 ${s * (0.25 + k * 0.25)}px Mitr, sans-serif`;
      g.fillText('z', X(home.x) + s * (0.4 + k * 0.5), Y(home.y) - s * (0.45 + k * 0.9));
    }
    g.globalAlpha = 1;
  }

  if (scene.stroke.length)
    net(
      g,
      scene.stroke.map(([x, y]) => [X(x), Y(y)]),
      s,
    );
  if (scene.pen && scene.stroke.length) {
    const [x, y] = scene.stroke[scene.stroke.length - 1]!;
    g.fillStyle = '#fde047';
    g.beginPath();
    g.arc(X(x), Y(y), s * (0.16 + Math.sin(looks.t * 14) * 0.03), 0, 7);
    g.fill();
  }
  if (sim.line)
    at(sim.line, () =>
      net(
        g,
        sim.points.map(([x, y]) => [x * s, -y * s]),
        s,
      ),
    );

  for (const b of sim.bugs) {
    const p = b.body.getPosition();
    bug(g, X(p.x), Y(p.y), b.r * s, b.body.getLinearVelocity().x < 0, looks.t + b.phase);
  }

  if (sim.state !== 'draw' && !scene.won)
    countdown(g, v, Math.max(0, HOLD_MS - sim.ms), sim.state === 'lost');
  looks.particles = stepParticles(g, looks.particles, dt);
  looks.floats = looks.floats.filter((f) => (f.t += dt) < 1.1);
  g.textAlign = 'center';
  for (const f of looks.floats) {
    g.globalAlpha = Math.min(1, (1.1 - f.t) * 3);
    g.font = `700 ${Math.max(17, s * 0.62)}px Mitr, Kanit, sans-serif`;
    const fx = Math.min(v.w - 75, Math.max(75, X(f.x)));
    const fy = Y(f.y) - f.t * s * 1.3;
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.strokeText(f.text, fx, fy);
    g.fillStyle = f.color;
    g.fillText(f.text, fx, fy);
  }
  g.globalAlpha = 1;
  g.textAlign = 'left';
  g.restore();
  if (looks.flash) {
    g.fillStyle = `rgba(239,68,68,${looks.flash * 0.45})`;
    g.fillRect(0, 0, v.w, v.h);
  }
}

function sky(g: CanvasRenderingContext2D, v: View, t: number) {
  const grad = g.createLinearGradient(0, 0, 0, v.h);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(1, '#4c5fb0');
  g.fillStyle = grad;
  g.fillRect(0, 0, v.w, v.h);
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.5 + i * 2.1);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(((i * 97) % 100) * 0.01 * v.w, ((i * 53) % 62) * 0.01 * v.h, 1 + (i % 3) * 0.5, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  const r = v.s * 0.75;
  g.fillStyle = '#fef3c7';
  g.beginPath();
  g.arc(v.w * 0.5, v.h * 0.1 + r * 0.4, r, 0, 7);
  g.fill();
  g.fillStyle = '#fde68a';
  for (const [dx, dy, k] of [
    [-0.3, -0.2, 0.2],
    [0.25, 0.15, 0.28],
    [-0.15, 0.4, 0.14],
  ] as const) {
    g.beginPath();
    g.arc(v.w * 0.5 + dx * r, v.h * 0.1 + r * 0.4 + dy * r, r * k, 0, 7);
    g.fill();
  }
}

function gusts(g: CanvasRenderingContext2D, v: View, wind: number, t: number) {
  g.strokeStyle = '#e0f2fe';
  g.lineWidth = 2.5;
  g.globalAlpha = Math.abs(wind) * 0.55;
  for (let i = 0; i < 9; i++) {
    const k = (t * 1.3 + i * 0.37) % 1;
    const x = (wind > 0 ? k : 1 - k) * (v.w + 120) - 60;
    const y = v.h * (0.12 + ((i * 29) % 60) / 100);
    g.beginPath();
    g.moveTo(x - 34, y);
    g.quadraticCurveTo(x, y - 8, x + 34, y);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function ground(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number) {
  g.fillStyle = '#8a5a3b';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#744a30';
  for (let i = 0; i * s * 0.9 < w; i++)
    for (let k = 0; k * s * 0.8 < h; k++)
      if ((i * 7 + k * 5) % 3 === 0)
        g.fillRect(
          x + i * s * 0.9 + s * 0.2,
          y + k * s * 0.8 + s * 0.45,
          Math.min(s * 0.35, Math.max(0, w - i * s * 0.9 - s * 0.2)),
          s * 0.12,
        );
  const top = Math.min(h, s * 0.24);
  g.fillStyle = '#4ade80';
  g.fillRect(x, y, w, top);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(2, s * 0.06);
  g.strokeRect(x, y, w, h);
}

function slope(g: CanvasRenderingContext2D, pts: Pt[], s: number) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = '#8a5a3b';
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = Math.max(2, s * 0.06);
  g.stroke();
  // Grass on every side that faces up (screen y grows downwards)
  g.strokeStyle = '#4ade80';
  g.lineWidth = s * 0.2;
  pts.forEach(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length]!;
    if (nx >= x - 1) return;
    g.beginPath();
    g.moveTo(x - s * 0.08, y + s * 0.09);
    g.lineTo(nx + s * 0.08, ny + s * 0.09);
    g.stroke();
  });
}

function spikes(g: CanvasRenderingContext2D, x0: number, x1: number, y0: number, y1: number, s: number) {
  const n = Math.max(1, Math.round((x1 - x0) / (s * 0.42)));
  const w = (x1 - x0) / n;
  g.fillStyle = '#cbd5e1';
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1.5, s * 0.05);
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.moveTo(x0 + i * w, y0);
    g.lineTo(x0 + (i + 0.5) * w, y1 - s * 0.05);
    g.lineTo(x0 + (i + 1) * w, y0);
    g.closePath();
    g.fill();
    g.stroke();
  }
}

function water(
  g: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  bottom: number,
  s: number,
  t: number,
) {
  const left = x0;
  g.fillStyle = '#0ea5e9';
  g.beginPath();
  g.moveTo(left, bottom);
  for (let x = left; x <= x1 + 1; x += 5)
    g.lineTo(Math.min(x, x1), y + Math.sin(x / s / 0.35 + t * 3) * s * 0.07);
  g.lineTo(x1, bottom);
  g.closePath();
  g.fill();
  g.strokeStyle = '#bae6fd';
  g.lineWidth = s * 0.08;
  g.beginPath();
  for (let x = left; x <= x1; x += 5) {
    const yy = y + Math.sin(x / s / 0.35 + t * 3) * s * 0.07;
    if (x === left) g.moveTo(x, yy);
    else g.lineTo(x, yy);
  }
  g.stroke();
}

function crate(g: CanvasRenderingContext2D, a: number) {
  g.fillStyle = '#e0a458';
  g.strokeStyle = INK;
  g.lineWidth = Math.max(2, a * 0.06);
  g.fillRect(-a / 2, -a / 2, a, a);
  g.strokeRect(-a / 2, -a / 2, a, a);
  g.strokeStyle = '#9a6430';
  g.lineWidth = a * 0.1;
  g.strokeRect(-a * 0.34, -a * 0.34, a * 0.68, a * 0.68);
  g.beginPath();
  g.moveTo(-a * 0.3, a * 0.3);
  g.lineTo(a * 0.3, -a * 0.3);
  g.stroke();
}
function plank(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#d6944a';
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeRect(-w / 2, -h / 2, w, h);
  g.fillStyle = INK;
  for (const k of [-0.46, 0.46]) {
    g.beginPath();
    g.arc(w * k, 0, h * 0.15, 0, 7);
    g.fill();
  }
}
function durian(g: CanvasRenderingContext2D, r: number) {
  g.fillStyle = '#a3b83c';
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1.5, r * 0.09);
  g.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const k = i % 2 ? r * 0.82 : r * 1.12;
    if (i) g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    else g.moveTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#6b7d1f';
  for (const [x, y] of [
    [0, 0],
    [-0.42, -0.2],
    [0.4, -0.28],
    [-0.2, 0.42],
    [0.35, 0.3],
    [-0.05, -0.5],
  ] as const) {
    g.beginPath();
    g.moveTo(x * r - r * 0.12, y * r + r * 0.1);
    g.lineTo(x * r, y * r - r * 0.14);
    g.lineTo(x * r + r * 0.12, y * r + r * 0.1);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#7c4a24';
  g.fillRect(-r * 0.1, -r * 1.35, r * 0.2, r * 0.35);
}

function jar(g: CanvasRenderingContext2D, x: number, y: number, s: number, t: number) {
  const r = s * 0.62;
  g.save();
  g.translate(x, y);
  if (t) g.rotate(Math.sin(t * 24) * 0.05);
  g.fillStyle = '#a14f2b';
  g.strokeStyle = INK;
  g.lineWidth = Math.max(2, s * 0.06);
  g.beginPath();
  g.moveTo(-r * 0.6, -r * 0.7);
  g.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 1.05, r * 0.95, -r * 0.5, r);
  g.lineTo(r * 0.5, r);
  g.bezierCurveTo(r * 1.05, r * 0.95, r * 1.4, -r * 0.1, r * 0.6, -r * 0.7);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = '#fbbf24';
  g.lineWidth = s * 0.07;
  g.beginPath();
  for (let i = -5; i <= 5; i++) {
    const px = i * r * 0.17;
    const py = r * 0.2 + Math.sin(i * 1.5) * r * 0.16;
    if (i === -5) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  g.fillStyle = '#1c0f0a';
  g.strokeStyle = INK;
  g.beginPath();
  g.ellipse(0, -r * 0.72, r * 0.66, r * 0.2, 0, 0, 7);
  g.fill();
  g.stroke();
  g.restore();
}

function trail(g: CanvasRenderingContext2D, pts: Pt[], color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}
/** The net: a white rope with a dark edge and a woven pattern. */
function net(g: CanvasRenderingContext2D, pts: Pt[], s: number) {
  const w = LINE_R * 2 * s;
  trail(g, pts, INK, w + 4);
  trail(g, pts, '#fff', w);
  g.setLineDash([w * 0.45, w * 0.75]);
  trail(g, pts, '#93c5fd', w * 0.6);
  g.setLineDash([]);
}

function cat(g: CanvasRenderingContext2D, r: number, mood: 'sleep' | 'scared' | 'hurt' | 'happy', t: number) {
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1.5, r * 0.1);
  const breathe =
    mood === 'sleep' ? 1 + Math.sin(t * 2.4) * 0.03 : mood === 'scared' ? 1 + Math.sin(t * 50) * 0.03 : 1;
  g.scale(breathe, breathe);
  g.fillStyle = '#fb923c';
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(k * r * 0.9, -r * 0.3);
    g.lineTo(k * r * 0.78, -r * 1.18);
    g.lineTo(k * r * 0.2, -r * 0.9);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = '#c2590c';
  for (const k of [-0.28, 0, 0.28]) g.fillRect(k * r - r * 0.06, -r * 0.93, r * 0.12, r * 0.34);
  g.fillStyle = '#fff7ed';
  g.beginPath();
  g.ellipse(0, r * 0.42, r * 0.52, r * 0.36, 0, 0, 7);
  g.fill();
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1.5, r * 0.09);
  for (const k of [-1, 1]) {
    g.beginPath();
    if (mood === 'scared') {
      g.fillStyle = '#fff';
      g.arc(k * r * 0.4, -r * 0.08, r * 0.25, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(k * r * 0.4 + Math.sin(t * 9) * r * 0.08, -r * 0.08, r * 0.1, 0, 7);
      g.fill();
    } else if (mood === 'hurt') {
      g.moveTo(k * r * 0.58, -r * 0.24);
      g.lineTo(k * r * 0.26, -r * 0.08);
      g.lineTo(k * r * 0.58, r * 0.08);
      g.stroke();
    } else {
      g.arc(
        k * r * 0.4,
        mood === 'happy' ? 0 : -r * 0.14,
        r * 0.2,
        mood === 'happy' ? Math.PI : 0,
        mood === 'happy' ? 0 : Math.PI,
      );
      g.stroke();
    }
  }
  g.fillStyle = '#f472b6';
  g.beginPath();
  g.ellipse(0, r * 0.24, r * 0.11, r * 0.08, 0, 0, 7);
  g.fill();
  g.beginPath();
  if (mood === 'hurt' || mood === 'scared') {
    g.fillStyle = '#7f1d1d';
    g.ellipse(0, r * 0.55, r * 0.17, r * 0.15, 0, 0, 7);
    g.fill();
  } else {
    g.moveTo(-r * 0.2, r * 0.42);
    g.quadraticCurveTo(-r * 0.1, r * 0.55, 0, r * 0.4);
    g.quadraticCurveTo(r * 0.1, r * 0.55, r * 0.2, r * 0.42);
    g.stroke();
  }
  if (mood === 'hurt') {
    g.fillStyle = '#ef4444';
    for (const [x, y] of [
      [0.05, -1.02],
      [-0.72, 0.35],
      [0.74, 0.28],
    ] as const) {
      g.beginPath();
      g.arc(x * r, y * r, r * 0.19, 0, 7);
      g.fill();
      g.stroke();
    }
  }
}

function bug(g: CanvasRenderingContext2D, x: number, y: number, r: number, left: boolean, t: number) {
  g.save();
  g.translate(x, y);
  if (left) g.scale(-1, 1);
  const k = Math.max(r * 1.85, 6.5);
  g.globalAlpha = 0.75;
  g.fillStyle = '#e0f2fe';
  const flap = Math.sin(t * 70) * 0.5;
  for (const a of [-2.1 + flap, -1.2 - flap]) {
    g.beginPath();
    g.ellipse(Math.cos(a) * k * 0.7, Math.sin(a) * k * 0.7, k * 0.75, k * 0.28, a, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1, k * 0.11);
  g.beginPath();
  for (const lx of [-0.35, 0, 0.35]) {
    g.moveTo(lx * k, k * 0.2);
    g.lineTo((lx - 0.2) * k, k * 0.95);
  }
  g.stroke();
  g.fillStyle = '#475569';
  g.beginPath();
  g.ellipse(-k * 0.2, 0, k * 0.8, k * 0.34, 0.12, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = '#64748b';
  g.beginPath();
  g.arc(k * 0.62, -k * 0.08, k * 0.34, 0, 7);
  g.fill();
  g.stroke();
  g.strokeStyle = '#ef4444';
  g.beginPath();
  g.moveTo(k * 0.9, 0);
  g.lineTo(k * 1.6, k * 0.3);
  g.stroke();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(k * 0.7, -k * 0.14, k * 0.15, 0, 7);
  g.fill();
  g.fillStyle = '#dc2626';
  g.beginPath();
  g.arc(k * 0.73, -k * 0.12, k * 0.08, 0, 7);
  g.fill();
  g.restore();
}

function countdown(g: CanvasRenderingContext2D, v: View, left: number, lost: boolean) {
  const r = Math.min(30, v.s * 0.85);
  const x = v.w - r - 10;
  const y = r + 10;
  const secs = Math.ceil(left / 1000);
  const beat = lost ? 0 : 1 - (left % 1000) / 1000;
  g.fillStyle = 'rgba(15,23,42,.75)';
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.strokeStyle = lost ? '#ef4444' : '#4ade80';
  g.lineWidth = r * 0.2;
  g.beginPath();
  g.arc(x, y, r * 0.88, -Math.PI / 2, -Math.PI / 2 + (1 - left / HOLD_MS) * Math.PI * 2);
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${r * (1.05 + Math.max(0, 0.25 - beat) * 1.4)}px Mitr, sans-serif`;
  g.fillText(String(secs), x, y + 1);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
}
