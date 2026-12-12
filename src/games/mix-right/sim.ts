import type { Rgb } from './logic';

/**
 * Visual paint physics for the bucket (no game rules here: scores come from logic.ts).
 *
 * - Paint on the surface is a cloud of particles in top-down coordinates around the
 *   bucket centre. New paint spreads out from where it lands and slows down with
 *   viscous drag; later paint in the same pour pushes further, so pools grow.
 * - The pour stream accelerates under gravity, so it narrows as it falls (the same
 *   flow through a faster, thinner column). On release its tail falls away.
 * - Impacts throw splash droplets that fly in 3D, fall back and join the surface.
 * - Mixing is a vortex that spins the middle faster than the edge, which stretches
 *   the colours into marbled spirals while they slowly blend into the final colour.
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
const PARTICLES_PER_ML = 46;
const MAX_PARTICLES = 2200;
const DRAG = 3.2; // 1/s, viscous slowdown of spreading paint
const BASE_RAD = 8.5;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: Rgb;
  age: number;
  rad: number;
}

interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  c: Rgb;
  size: number;
}

interface Stream {
  sx: number;
  /** Landing point, top-down. */
  lx: number;
  ly: number;
  c: Rgb;
  on: boolean;
  top: number;
  vTop: number;
}

const rgb = (c: Rgb, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const randn = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

export class PaintSim {
  private parts: Particle[] = [];
  private drops: Drop[] = [];
  private streams: Stream[] = [];
  private carry = 0;
  /** ml poured so far in the current pour, which drives how far its paint spreads. */
  private pourMl = 0;
  private mix: { t: number; dur: number; to: Rgb } | null = null;
  private blended: Rgb | null = null;
  private time = 0;
  /** Bucket rocking angle (degrees) and its angular velocity. */
  wobble = 0;
  private wobbleV = 0;

  get empty() {
    return this.parts.length === 0 && this.drops.length === 0;
  }

  /** Start pouring from a nozzle at screen x; paint lands at top-down (lx, ly). */
  startPour(sx: number, lx: number, ly: number, c: Rgb) {
    this.stopPour();
    this.streams.push({ sx, lx, ly, c, on: true, top: GEO.NOZZLE_Y, vTop: 0 });
    this.pourMl = 0;
  }

  /** Release: the stream's tail falls away under gravity. */
  stopPour() {
    for (const s of this.streams) s.on = false;
  }

  /** Add `ml` of paint at the active stream's landing point. */
  addPaint(ml: number) {
    const s = this.streams.find((x) => x.on);
    if (!s) return;
    this.pourMl += ml;
    this.carry += ml * PARTICLES_PER_ML;
    const n = Math.floor(this.carry);
    this.carry -= n;
    const reach = 22 + 30 * Math.sqrt(this.pourMl);
    for (let i = 0; i < n; i++) {
      if (this.parts.length >= MAX_PARTICLES) {
        // Out of particles: recolour an old one nearby instead, so the pool still grows.
        const p = this.parts[Math.floor(Math.random() * this.parts.length)]!;
        p.c = s.c;
        p.x = s.lx + randn() * 10;
        p.y = s.ly + randn() * 10;
        continue;
      }
      const a = Math.random() * Math.PI * 2;
      const v = reach * DRAG * (0.35 + Math.random() * 0.75) * 0.55;
      this.parts.push({
        x: s.lx + randn() * 2,
        y: s.ly + randn() * 2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        c: s.c,
        age: 0,
        rad: BASE_RAD * (0.75 + Math.random() * 0.5),
      });
    }
    // Splashes: more of them right at the start of a pour.
    const splashes = Math.random() < Math.min(0.9, ml * 3.5) ? 1 + Math.floor(Math.random() * 2) : 0;
    for (let i = 0; i < splashes; i++) this.splash(s, 1);
  }

  /** A quick tap: a short burst plus a little kick to the bucket. */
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
    this.pourMl = 0;
  }

  step(dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000);
    this.time += dt;
    const { PR, FLAT, SY } = GEO;

    // Streams: a released stream's top falls until it reaches the surface.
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
      if (d.z > 0) continue;
      if (Math.hypot(d.x, d.y) < PR - 4 && this.parts.length < MAX_PARTICLES) {
        this.parts.push({
          x: d.x,
          y: d.y,
          vx: d.vx * 0.2,
          vy: d.vy * 0.2,
          c: d.c,
          age: 0,
          rad: BASE_RAD * 0.6,
        });
      }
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

    const drag = Math.exp(-DRAG * dt);
    const blend = this.mix ? 1 - Math.exp(-dt * (f < 0.3 ? 0.15 : 5.5 * f * f)) : 0;
    for (const p of this.parts) {
      p.age += dt;
      p.vx *= drag;
      p.vy *= drag;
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
        // Turbulence fills the bucket: drift outward/inward a little.
        const k = 1 + (randn() * 0.9 + (0.72 - r / PR) * 0.6) * dt * f;
        p.x = x * k;
        p.y = y * k;
        p.c = [
          Math.round(lerp(p.c[0], this.mix.to[0], blend)),
          Math.round(lerp(p.c[1], this.mix.to[1], blend)),
          Math.round(lerp(p.c[2], this.mix.to[2], blend)),
        ];
        p.rad = lerp(p.rad, BASE_RAD * 1.4, dt * 2 * f);
      }
      // The bucket wall stops paint, bouncing it back softly.
      const r = Math.hypot(p.x, p.y);
      const lim = PR - p.rad * 0.6;
      if (r > lim) {
        const nx = p.x / r;
        const ny = p.y / r;
        p.x = nx * lim;
        p.y = ny * lim;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= 1.4 * vn * nx;
          p.vy -= 1.4 * vn * ny;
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
    if (to && f > 0.25) {
      g.fillStyle = rgb(to, Math.min(1, (f - 0.25) / 0.45));
      g.fillRect(CX - PR, SY - PR, PR * 2, PR * 2);
    }
    g.translate(CX, SY);
    g.scale(1, FLAT);
    if (!this.blended) {
      for (const p of this.parts) {
        const grow = Math.min(1, 0.35 + p.age * 4);
        g.fillStyle = rgb(p.c);
        g.beginPath();
        g.arc(p.x, p.y, p.rad * grow, 0, Math.PI * 2);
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
      // Where it hits: a bulge of paint.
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
