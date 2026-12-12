import { EMPTY, PAINT_IDS, mixColor, type PaintId, type Rgb } from './logic';

/**
 * Visual paint physics for the bucket (no game rules here: scores come from logic.ts).
 *
 * - Paint on the surface is a small fluid made of particles (top-down coordinates
 *   around the bucket centre). Neighbouring particles push each other apart, so a
 *   pour spreads into a puddle that keeps growing, and puddles shove into each other.
 * - Each particle carries how much of each paint it holds. Where puddles touch, the
 *   paint diffuses across the boundary, and the colour is worked out with the same
 *   pigment model as the score, so blue running into yellow turns green right there.
 * - The pour stream accelerates under gravity, so it narrows as it falls (the same
 *   flow through a faster, thinner column). On release its tail falls away.
 * - Impacts throw splash droplets that fly in 3D, fall back and join the surface.
 * - Mixing is a vortex that spins the middle faster than the edge, which stretches
 *   the colours into marbled spirals while diffusion blends them into one colour.
 * - The bucket rocks on a damped spring, kicked by impacts and by the stirring.
 *
 * Randomness here is cosmetic only, so it uses Math.random.
 */
export const GEO = {
  CX: 120,
  /** Screen y of the paint surface centre. */
  SY: 152,
  /** Top-down radius of the paint surface. */
  PR: 84,
  /** Perspective squash of the surface (screen y per top-down y). */
  FLAT: 0.36,
  NOZZLE_Y: 52,
  /** Pivot of the bucket's rocking, in screen units. */
  PIVOT_Y: 235,
} as const;

const GRAVITY = 900; // screen units / s²
const STREAM_V0 = 60;
const PARTICLES_PER_ML = 36;
const MAX_PARTICLES = 1500;
/** Interaction range between fluid particles (top-down units). */
const H = 11;
const PRESSURE = 1400;
const DRAG = 2.6; // 1/s, viscous slowdown
const DIFFUSE = 0.9; // how fast paint creeps across a boundary while pouring (1/s)
const DRAW_RAD = 8.2;
const N = PAINT_IDS.length;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Share of each paint (sums to 1), in PAINT_IDS order. */
  q: number[];
  c: Rgb;
  dirty: boolean;
  age: number;
}

interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  paint: number;
  c: Rgb;
  size: number;
}

interface Stream {
  sx: number;
  /** Landing point, top-down. */
  lx: number;
  ly: number;
  paint: number;
  c: Rgb;
  on: boolean;
  top: number;
  vTop: number;
}

const rgb = (c: Rgb, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const randn = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

/** Pigment colour of a particle's paint shares (same model as scoring). */
export function colorOfShares(q: readonly number[]): Rgb {
  const a = { ...EMPTY };
  PAINT_IDS.forEach((id, i) => (a[id] = q[i]!));
  return mixColor(a) ?? [236, 234, 228];
}

const oneHot = (i: number) => Array.from({ length: N }, (_, k) => (k === i ? 1 : 0));

export class PaintSim {
  private parts: Particle[] = [];
  private drops: Drop[] = [];
  private streams: Stream[] = [];
  private carry = 0;
  private mix: { t: number; dur: number; to: Rgb } | null = null;
  private blended: Rgb | null = null;
  private time = 0;
  /** Bucket rocking angle (degrees) and its angular velocity. */
  wobble = 0;
  private wobbleV = 0;

  get count() {
    return this.parts.length;
  }

  /** Total paint shares over all particles (for tests: diffusion must conserve paint). */
  totals(): number[] {
    const t = new Array<number>(N).fill(0);
    for (const p of this.parts) for (let k = 0; k < N; k++) t[k]! += p.q[k]!;
    return t;
  }

  /** Colours currently on the surface (for tests). */
  colors(): Rgb[] {
    return this.parts.map((p) => (p.dirty ? colorOfShares(p.q) : p.c));
  }

  /** Start pouring `paint` from a nozzle at screen x; it lands at top-down (lx, ly). */
  startPour(sx: number, lx: number, ly: number, paint: PaintId) {
    this.stopPour();
    const i = PAINT_IDS.indexOf(paint);
    this.streams.push({
      sx,
      lx,
      ly,
      paint: i,
      c: colorOfShares(oneHot(i)),
      on: true,
      top: GEO.NOZZLE_Y,
      vTop: 0,
    });
  }

  /** Release: the stream's tail falls away under gravity. */
  stopPour() {
    for (const s of this.streams) s.on = false;
  }

  /** Add `ml` of paint at the active stream's landing point. */
  addPaint(ml: number) {
    const s = this.streams.find((x) => x.on);
    if (!s) return;
    this.carry += ml * PARTICLES_PER_ML;
    const n = Math.floor(this.carry);
    this.carry -= n;
    for (let i = 0; i < n; i++) this.spawn(s.lx + randn() * 2.5, s.ly + randn() * 2.5, s.paint, 26);
    const splashes = Math.random() < Math.min(0.9, ml * 3.5) ? 1 + Math.floor(Math.random() * 2) : 0;
    for (let i = 0; i < splashes; i++) this.splash(s, 1);
  }

  private spawn(x: number, y: number, paint: number, speed: number) {
    if (this.parts.length >= MAX_PARTICLES) {
      // Full: tint the paint already there instead, so the colour still shifts.
      for (const p of this.parts) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d > H * 1.5) continue;
        const w = 0.25 * (1 - d / (H * 1.5));
        for (let k = 0; k < N; k++) p.q[k] = p.q[k]! * (1 - w) + (k === paint ? w : 0);
        p.dirty = true;
      }
      return;
    }
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    this.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      q: oneHot(paint),
      c: colorOfShares(oneHot(paint)),
      dirty: false,
      age: 0,
    });
  }

  /** A quick tap: a few splashes plus a little kick to the bucket. */
  tapKick() {
    this.wobbleV += (Math.random() - 0.5) * 40;
    const s = this.streams.find((x) => x.on);
    if (s) for (let i = 0; i < 4; i++) this.splash(s, 1.2);
  }

  private splash(s: Stream, power: number) {
    const a = Math.random() * Math.PI * 2;
    const h = (40 + Math.random() * 70) * power;
    this.drops.push({
      x: s.lx,
      y: s.ly,
      z: 2,
      vx: Math.cos(a) * h * 0.55,
      vy: Math.sin(a) * h * 0.55,
      vz: 90 + Math.random() * 120 * power,
      paint: s.paint,
      c: s.c,
      size: 1.2 + Math.random() * 1.8,
    });
  }

  /** Start stirring; after `durMs` everything is `to`. */
  startMix(to: Rgb, durMs: number) {
    this.stopPour();
    this.mix = { t: 0, dur: durMs / 1000, to };
    this.wobbleV += 28;
  }

  clear() {
    this.parts = [];
    this.drops = [];
    this.streams = [];
    this.mix = null;
    this.blended = null;
    this.carry = 0;
  }

  step(dtMs: number) {
    const total = Math.min(0.05, dtMs / 1000);
    // Small substeps keep the pressure stable on slow frames.
    const sub = Math.max(1, Math.ceil(total / 0.017));
    for (let i = 0; i < sub; i++) this.substep(total / sub);
  }

  private substep(dt: number) {
    this.time += dt;
    const { PR, FLAT, SY } = GEO;

    for (const s of this.streams) {
      if (s.on) continue;
      s.vTop += GRAVITY * dt;
      s.top += s.vTop * dt;
    }
    this.streams = this.streams.filter((s) => s.on || s.top < SY + s.ly * FLAT);

    // Splash droplets fly ballistically and rejoin the surface where they land.
    for (const d of this.drops) {
      d.vz -= GRAVITY * 0.7 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
    }
    for (const d of this.drops) {
      if (d.z <= 0 && Math.hypot(d.x, d.y) < PR - 4) this.spawn(d.x, d.y, d.paint, 10);
    }
    this.drops = this.drops.filter((d) => d.z > 0);

    // Stirring vortex.
    let omega = 0;
    let f = 0;
    if (this.mix) {
      this.mix.t += dt;
      f = Math.min(1, this.mix.t / this.mix.dur);
      omega = 11 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.15)), 0.7);
      this.wobbleV += Math.sin(this.time * 6) * omega * 16 * dt;
    }

    this.fluid(dt, this.mix ? DIFFUSE + 9 * f * f : DIFFUSE);

    const drag = Math.exp(-DRAG * dt);
    for (const p of this.parts) {
      p.age += dt;
      p.vx *= drag;
      p.vy *= drag;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 220) {
        p.vx *= 220 / sp;
        p.vy *= 220 / sp;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (this.mix) {
        const r = Math.hypot(p.x, p.y);
        // Differential rotation: the middle spins faster, stretching colour into spirals.
        const w = omega * (1.25 - (r / PR) * 0.95) * dt;
        const cos = Math.cos(w);
        const sin = Math.sin(w);
        const x = p.x * cos - p.y * sin;
        const y = p.x * sin + p.y * cos;
        p.x = x;
        p.y = y;
      }
      // The bucket wall stops paint, bouncing it back softly.
      const r = Math.hypot(p.x, p.y);
      const lim = PR - 4;
      if (r > lim) {
        const nx = p.x / r;
        const ny = p.y / r;
        p.x = nx * lim;
        p.y = ny * lim;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= 1.5 * vn * nx;
          p.vy -= 1.5 * vn * ny;
        }
      }
    }

    if (this.mix && f >= 1) {
      this.blended = this.mix.to;
      this.mix = null;
    }

    // Bucket rocking: a damped spring.
    const acc = -110 * this.wobble - 7 * this.wobbleV;
    this.wobbleV += acc * dt;
    this.wobble += this.wobbleV * dt;
    this.wobble = Math.max(-4, Math.min(4, this.wobble));
  }

  /**
   * Neighbour interactions on a grid: pressure pushes crowded paint apart (so it
   * flows outwards), viscosity evens out velocities, and paint diffuses between
   * touching particles at rate `diffuse` (per second, weighted by closeness).
   */
  private fluid(dt: number, diffuse: number) {
    const parts = this.parts;
    if (parts.length < 2) return;
    const cells = new Map<number, number[]>();
    const key = (cx: number, cy: number) => cx * 1000 + cy;
    const cellOf = (v: number) => Math.floor((v + GEO.PR) / H);
    for (let i = 0; i < parts.length; i++) {
      const k = key(cellOf(parts[i]!.x), cellOf(parts[i]!.y));
      const list = cells.get(k);
      if (list) list.push(i);
      else cells.set(k, [i]);
    }
    const mixRate = Math.min(0.5, diffuse * dt);
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i]!;
      const cx = cellOf(a.x);
      const cy = cellOf(a.y);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const list = cells.get(key(cx + ox, cy + oy));
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const b = parts[j]!;
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let d = Math.hypot(dx, dy);
            if (d >= H) continue;
            if (d < 1e-4) {
              dx = Math.random() - 0.5;
              dy = Math.random() - 0.5;
              d = Math.hypot(dx, dy);
            }
            const w = 1 - d / H;
            const nx = dx / d;
            const ny = dy / d;
            // Pressure.
            const push = PRESSURE * w * w * dt;
            a.vx -= nx * push;
            a.vy -= ny * push;
            b.vx += nx * push;
            b.vy += ny * push;
            // Viscosity.
            const vis = 0.5 * w * dt * 8;
            const rvx = (b.vx - a.vx) * vis;
            const rvy = (b.vy - a.vy) * vis;
            a.vx += rvx;
            a.vy += rvy;
            b.vx -= rvx;
            b.vy -= rvy;
            // Paint creeps across the boundary.
            const m = mixRate * w;
            let changed = false;
            for (let k = 0; k < N; k++) {
              const diff = (b.q[k]! - a.q[k]!) * m;
              if (Math.abs(diff) > 1e-5) changed = true;
              a.q[k] = a.q[k]! + diff;
              b.q[k] = b.q[k]! - diff;
            }
            if (changed) {
              a.dirty = true;
              b.dirty = true;
            }
          }
        }
      }
    }
  }

  /** Draw in the stage's 240×250 coordinate space (the caller sets the scale). */
  render(g: CanvasRenderingContext2D) {
    const { CX, SY, PR, FLAT, NOZZLE_Y } = GEO;
    g.save();
    g.translate(CX, GEO.PIVOT_Y);
    g.rotate((this.wobble * Math.PI) / 180);
    g.translate(-CX, -GEO.PIVOT_Y);

    // --- surface, clipped to the inside of the bucket ---
    g.save();
    g.beginPath();
    g.ellipse(CX, SY, PR, PR * FLAT, 0, 0, Math.PI * 2);
    g.clip();
    const f = this.mix ? Math.min(1, this.mix.t / this.mix.dur) : this.blended ? 1 : 0;
    const to = this.mix?.to ?? this.blended;
    if (to && f > 0.35) {
      g.fillStyle = rgb(to, Math.min(1, (f - 0.35) / 0.5));
      g.fillRect(CX - PR, SY - PR, PR * 2, PR * 2);
    }
    g.translate(CX, SY);
    g.scale(1, FLAT);
    if (!this.blended) {
      for (const p of this.parts) {
        if (p.dirty) {
          p.c = colorOfShares(p.q);
          p.dirty = false;
        }
        const grow = Math.min(1, 0.4 + p.age * 5);
        g.fillStyle = rgb(p.c);
        g.beginPath();
        g.arc(p.x, p.y, DRAW_RAD * grow, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Liquid shading: darker towards the wall, a soft highlight near the back.
    if (this.parts.length > 0 || this.blended) {
      const shadeGrad = g.createRadialGradient(0, -10, PR * 0.2, 0, 0, PR);
      shadeGrad.addColorStop(0, 'rgba(255,255,255,0)');
      shadeGrad.addColorStop(0.75, 'rgba(0,0,0,0.04)');
      shadeGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = shadeGrad;
      g.beginPath();
      g.arc(0, 0, PR, 0, Math.PI * 2);
      g.fill();
      const hx = -PR * 0.32 + Math.sin(this.time * 0.8) * 4;
      const gloss = g.createRadialGradient(hx, -PR * 0.45, 2, hx, -PR * 0.45, PR * 0.5);
      gloss.addColorStop(0, 'rgba(255,255,255,0.42)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gloss;
      g.beginPath();
      g.arc(0, 0, PR, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // --- splash droplets above the surface ---
    for (const d of this.drops) {
      const sx = CX + d.x;
      const sy = SY + d.y * FLAT - d.z;
      g.fillStyle = rgb(d.c);
      g.beginPath();
      g.ellipse(sx, sy, d.size, d.size * (1 + Math.min(1, Math.abs(d.vz) / 300)), 0, 0, Math.PI * 2);
      g.fill();
    }

    // --- pour streams: thin out as they speed up, with a slight waver ---
    for (const s of this.streams) {
      const bottom = SY + s.ly * FLAT;
      const top = s.on ? NOZZLE_Y : s.top;
      if (bottom - top < 1) continue;
      const x0 = s.sx;
      const x1 = CX + s.lx;
      const steps = 14;
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const y = top + ((bottom - top) * i) / steps;
        const fall = y - NOZZLE_Y;
        const v = Math.sqrt(STREAM_V0 * STREAM_V0 + 2 * GRAVITY * Math.max(0, fall));
        const w = 3.6 * Math.sqrt(STREAM_V0 / v) * (s.on ? 1 : 0.75);
        const x =
          lerp(x0, x1, fall / Math.max(1, bottom - NOZZLE_Y)) + Math.sin(this.time * 28 + y * 0.22) * 0.5;
        left.push([x - w, y]);
        right.push([x + w, y]);
      }
      g.fillStyle = rgb(s.c);
      g.beginPath();
      g.moveTo(left[0]![0], left[0]![1]);
      for (const [x, y] of left) g.lineTo(x, y);
      for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i]![0], right[i]![1]);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(left[0]![0] + 1.4, left[0]![1]);
      for (const [x, y] of left) g.lineTo(x + 1.4, y);
      g.stroke();
      if (s.on) {
        g.fillStyle = rgb(s.c);
        g.beginPath();
        g.ellipse(x1, bottom, 6 + Math.sin(this.time * 20) * 0.8, 2.6, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
}
