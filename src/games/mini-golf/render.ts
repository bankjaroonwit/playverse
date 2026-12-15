import type { Pt } from './holes';
import {
  BALL_R,
  FIELD,
  MAX_SPEED,
  PORTAL_R,
  inRect,
  type ChaosKind,
  type Course,
  type GolfEvent,
} from './sim';

/**
 * Course renderer and every effect. Field units are fitted into the canvas with `layout`;
 * the sim's events are fed in each frame. No screen shake (the player asked for none).
 */
type G = CanvasRenderingContext2D;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'spark' | 'confetti' | 'puff' | 'drop' | 'streak';
  rot: number;
  vr: number;
}
interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  radius: number;
  color: string;
  width: number;
}
interface Word {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
  rot: number;
}

export const CHAOS_COLOR: Record<ChaosKind, string> = {
  spinner: '#f472b6',
  wind: '#7dd3fc',
  ice: '#a5f3fc',
  bigCup: '#4ade80',
  tinyCup: '#fb923c',
  portals: '#c084fc',
};

export interface GolfWords {
  chaos: Record<ChaosKind, string>;
  splash: string;
  clack: string;
  bump: string;
  warp: string;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const CONFETTI = ['#ff4d8d', '#ffc93c', '#2ec27e', '#3a86ff', '#8b5cf6', '#ff6b3d'];

export function layout(w: number, h: number) {
  const k = Math.min(w / (FIELD.W + 4), h / (FIELD.H + 4));
  return { k, ox: (w - FIELD.W * k) / 2, oy: (h - FIELD.H * k) / 2 };
}

export function toField(x: number, y: number, w: number, h: number) {
  const { k, ox, oy } = layout(w, h);
  return { x: (x - ox) / k, y: (y - oy) / k };
}

export class GolfView {
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private words: Word[] = [];
  private trails = new Map<string, { x: number; y: number }[]>();
  private flash = { color: '#fff', alpha: 0 };
  private time = 0;
  /** Flag wiggle after a ball drops. */
  private flagHop = 0;
  /** Pull-back aim, in field units from the ball (null when not aiming). */
  aim: { x: number; y: number } | null = null;

  constructor(private readonly colors: ReadonlyMap<string, string>) {}

  private color(id: string) {
    return this.colors.get(id) ?? '#ffffff';
  }

  private spark(
    x: number,
    y: number,
    n: number,
    speed: number,
    color: string,
    size = 1,
    kind: Particle['kind'] = 'spark',
  ) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const v = speed * rnd(0.3, 1);
      const life = rnd(0.3, 0.6);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: size * rnd(0.6, 1.3),
        color,
        kind,
        rot: a,
        vr: 0,
      });
    }
  }

  private ring(x: number, y: number, radius: number, color: string, life = 0.4, width = 1.2) {
    this.rings.push({ x, y, life, max: life, radius, color, width });
  }

  word(x: number, y: number, text: string, color: string, size: number, life = 0.9) {
    this.words.push({ x, y, text, color, life, max: life, size, rot: rnd(-0.15, 0.05) });
  }

  confetti(x: number, y: number, n: number, spread = Math.PI * 2) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rnd(-spread / 2, spread / 2);
      const v = rnd(40, 130);
      const life = rnd(1.1, 2);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: rnd(1.4, 2.4),
        color: CONFETTI[i % CONFETTI.length]!,
        kind: 'confetti',
        rot: rnd(0, 6),
        vr: rnd(-10, 10),
      });
    }
  }

  /** Confetti over the whole course (the end). */
  rain(color: string) {
    for (let i = 0; i < 130; i++) {
      const life = rnd(1.8, 3);
      this.parts.push({
        x: rnd(0, FIELD.W),
        y: rnd(-40, 0),
        vx: rnd(-15, 15),
        vy: rnd(30, 70),
        life,
        max: life,
        size: rnd(1.6, 2.6),
        color: i % 3 ? CONFETTI[i % CONFETTI.length]! : color,
        kind: 'confetti',
        rot: rnd(0, 6),
        vr: rnd(-8, 8),
      });
    }
    this.flash = { color, alpha: 0.3 };
  }

  flashOf(color: string, alpha: number) {
    this.flash = { color, alpha };
  }

  feed(events: readonly GolfEvent[], c: Course, words: GolfWords) {
    for (const e of events) {
      switch (e.kind) {
        case 'shot': {
          const color = this.color(e.id);
          this.ring(e.x, e.y, 6 + e.power * 10, color, 0.4, 1.5);
          this.ring(e.x, e.y, 4 + e.power * 6, '#ffffff', 0.3, 1);
          const b = c.ball(e.id);
          const sp = Math.hypot(b.vx, b.vy) || 1;
          // Turf kicked up behind the ball.
          for (let i = 0; i < 6 + e.power * 12; i++) {
            const a = Math.atan2(-b.vy / sp, -b.vx / sp) + rnd(-0.7, 0.7);
            const v = rnd(15, 50) * (0.5 + e.power);
            const life = rnd(0.3, 0.6);
            this.parts.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v,
              life,
              max: life,
              size: rnd(0.8, 1.6),
              color: '#86efac',
              kind: 'puff',
              rot: 0,
              vr: 0,
            });
          }
          this.trails.set(e.id, []);
          break;
        }
        case 'wall':
          if (e.power < 20) break;
          this.spark(
            e.x,
            e.y,
            3 + Math.round(Math.min(1, e.power / 150) * 6),
            30 + e.power * 0.3,
            '#fef3c7',
            0.8,
          );
          this.ring(e.x, e.y, 3 + Math.min(6, e.power / 25), '#fde68a', 0.25, 0.8);
          break;
        case 'clack':
          this.spark(e.x, e.y, 10, 70, '#ffffff', 1);
          this.ring(e.x, e.y, 9, '#ffffff', 0.35, 1.5);
          if (e.power > 40) this.word(e.x, e.y - 7, words.clack, '#fde047', 6, 0.6);
          break;
        case 'bump':
          this.spark(e.x, e.y, 12, 90, '#f87171', 1.1);
          this.ring(e.x, e.y, 11, '#f87171', 0.4, 2);
          if (Math.random() < 0.6) this.word(e.x, e.y - 7, words.bump, '#f87171', 6, 0.6);
          break;
        case 'splash':
          this.ring(e.x, e.y, 9, '#7dd3fc', 0.6, 1.5);
          this.ring(e.x, e.y, 15, '#bae6fd', 0.9, 1);
          for (let i = 0; i < 18; i++) {
            const a = -Math.PI / 2 + rnd(-1.2, 1.2);
            const v = rnd(30, 80);
            const life = rnd(0.4, 0.8);
            this.parts.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v,
              life,
              max: life,
              size: rnd(0.8, 1.5),
              color: '#7dd3fc',
              kind: 'drop',
              rot: 0,
              vr: 0,
            });
          }
          this.word(e.x, e.y - 8, words.splash, '#38bdf8', 8, 0.9);
          this.trails.set(e.id, []);
          break;
        case 'respawn':
          this.ring(e.x, e.y, 8, this.color(e.id), 0.5, 1.5);
          this.spark(e.x, e.y, 8, 40, '#ffffff', 0.8);
          break;
        case 'warp':
          for (const [x, y] of [
            [e.x1, e.y1],
            [e.x2, e.y2],
          ] as const) {
            this.ring(x, y, 10, CHAOS_COLOR.portals, 0.5, 2);
            this.spark(x, y, 14, 70, CHAOS_COLOR.portals, 1.1);
          }
          this.word(e.x2, e.y2 - 8, words.warp, CHAOS_COLOR.portals, 7, 0.7);
          this.trails.set(e.id, []);
          break;
        case 'boost': {
          const life = rnd(0.25, 0.45);
          this.parts.push({
            x: e.x + rnd(-1.5, 1.5),
            y: e.y + rnd(-1.5, 1.5),
            vx: rnd(-8, 8),
            vy: rnd(10, 30),
            life,
            max: life,
            size: rnd(1.5, 2.5),
            color: '#fb923c',
            kind: 'spark',
            rot: 0,
            vr: 0,
          });
          break;
        }
        case 'cup': {
          const color = this.color(e.id);
          this.ring(e.x, e.y, 14, '#fde047', 0.6, 2.5);
          this.ring(e.x, e.y, 22, color, 0.9, 1.5);
          this.spark(e.x, e.y, 20, 90, '#fde047', 1.2);
          this.confetti(e.x, e.y, e.strokes === 1 ? 140 : 45);
          this.flagHop = 0.8;
          this.trails.set(e.id, []);
          break;
        }
      }
    }
  }

  /** A troublemaker just showed up. */
  chaos(kind: ChaosKind, c: Course, text: string) {
    const color = CHAOS_COLOR[kind];
    this.flash = { color, alpha: 0.3 };
    this.ring(FIELD.W / 2, FIELD.H / 2, 60, color, 0.7, 3);
    this.word(FIELD.W / 2, FIELD.H / 2, text, color, 11, 1.5);
    const at: Pt[] =
      kind === 'spinner'
        ? [c.hole.spots[0]]
        : kind === 'portals'
          ? [c.hole.spots[1], c.hole.spots[2]]
          : kind === 'bigCup' || kind === 'tinyCup'
            ? [c.hole.cup]
            : [];
    for (const [x, y] of at) {
      this.ring(x, y, 16, color, 0.6, 2);
      this.spark(x, y, 16, 80, color, 1.1);
    }
    if (kind === 'ice')
      for (let i = 0; i < 30; i++) this.spark(rnd(10, 90), rnd(10, 150), 1, 6, '#ffffff', 1.2);
  }

  update(dt: number, c: Course) {
    const s = dt / 1000;
    this.time += s;
    this.flagHop = Math.max(0, this.flagHop - s);
    this.flash.alpha *= Math.exp(-4 * s);
    for (const b of c.balls) {
      if (!b.placed || b.holed || b.drownedAt !== null) continue;
      const sp = Math.hypot(b.vx, b.vy);
      const trail = this.trails.get(b.id) ?? [];
      if (sp > 0) {
        trail.push({ x: b.x, y: b.y });
        if (trail.length > 12) trail.shift();
      } else if (trail.length) trail.shift();
      this.trails.set(b.id, trail);
      // Sand flies out of a bunker.
      if (sp > 8 && c.hole.sand?.some((r) => inRect(r, b.x, b.y)) && Math.random() < 0.6) {
        const life = rnd(0.3, 0.6);
        this.parts.push({
          x: b.x,
          y: b.y,
          vx: rnd(-20, 20),
          vy: rnd(-20, 20),
          life,
          max: life,
          size: rnd(0.8, 1.6),
          color: '#fcd34d',
          kind: 'puff',
          rot: 0,
          vr: 0,
        });
      }
      if (sp > MAX_SPEED * 0.75 && Math.random() < 0.5) this.spark(b.x, b.y, 1, 10, '#fde68a', 0.8);
    }
    if (c.chaos === 'wind' && Math.random() < 0.6) {
      const wl = Math.hypot(c.wind.x, c.wind.y) || 1;
      const life = rnd(0.6, 1);
      this.parts.push({
        x: rnd(0, FIELD.W) - (c.wind.x / wl) * 30,
        y: rnd(0, FIELD.H) - (c.wind.y / wl) * 30,
        vx: (c.wind.x / wl) * rnd(40, 70),
        vy: (c.wind.y / wl) * rnd(40, 70),
        life,
        max: life,
        size: rnd(4, 8),
        color: CHAOS_COLOR.wind,
        kind: 'streak',
        rot: 0,
        vr: 0,
      });
    }
    for (const p of this.parts) {
      p.life -= s;
      if (p.kind === 'confetti') {
        p.vy += 60 * s;
        p.vx *= Math.exp(-1.2 * s);
      } else if (p.kind === 'drop') p.vy += 160 * s;
      else if (p.kind !== 'streak') {
        p.vx *= Math.exp(-3 * s);
        p.vy *= Math.exp(-3 * s);
      }
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += p.vr * s;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
    for (const r of this.rings) r.life -= s;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const w of this.words) w.life -= s;
    this.words = this.words.filter((w) => w.life > 0);
  }

  draw(g: G, w: number, h: number, c: Course, current: string | null) {
    const { k, ox, oy } = layout(w, h);
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(ox, oy);
    g.scale(k, k);
    this.drawCourse(g, c);
    this.drawCup(g, c);
    this.drawMills(g, c);
    this.drawPortals(g, c);
    this.drawTrails(g, c);
    this.drawAim(g, c, current);
    for (const b of c.balls) this.drawBall(g, c, b.id, b.id === current);
    this.drawEffects(g);
    this.drawWords(g);
    g.restore();
    if (this.flash.alpha > 0.01) {
      g.globalAlpha = this.flash.alpha;
      g.fillStyle = this.flash.color;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }

  private drawCourse(g: G, c: Course) {
    const h = c.hole;
    const path = (pts: readonly Pt[]) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    };
    // Shadow, then the turf with mown stripes.
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 2;
    path(h.shape);
    g.fillStyle = '#15803d';
    g.fill();
    g.restore();
    g.save();
    path(h.shape);
    g.clip();
    const ice = c.chaos === 'ice';
    for (let y = -FIELD.W; y < FIELD.H + FIELD.W; y += 12) {
      g.fillStyle = ice ? 'rgba(186,230,253,0.55)' : 'rgba(255,255,255,0.06)';
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(FIELD.W, y - 30);
      g.lineTo(FIELD.W, y - 24);
      g.lineTo(0, y + 6);
      g.fill();
    }
    if (ice) {
      g.fillStyle = 'rgba(224,242,254,0.35)';
      g.fillRect(0, 0, FIELD.W, FIELD.H);
      for (let i = 0; i < 14; i++) {
        const x = (i * 37) % FIELD.W;
        const y = (i * 53 + this.time * 6) % FIELD.H;
        const a = 0.4 + Math.sin(this.time * 4 + i) * 0.4;
        g.fillStyle = `rgba(255,255,255,${a})`;
        g.beginPath();
        g.arc(x, y, 0.8, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Sand, water, speed pads.
    for (const r of h.sand ?? []) {
      g.fillStyle = '#fbbf24';
      roundRect(g, r.x, r.y, r.w, r.h, 5);
      g.fill();
      g.fillStyle = 'rgba(146,64,14,0.25)';
      for (let i = 0; i < 18; i++) {
        g.beginPath();
        g.arc(r.x + ((i * 7.3) % r.w), r.y + ((i * 11.7) % r.h), 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (const r of h.water ?? []) {
      const wg = g.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      wg.addColorStop(0, '#0ea5e9');
      wg.addColorStop(1, '#0369a1');
      g.fillStyle = wg;
      roundRect(g, r.x, r.y, r.w, r.h, 3);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 0.5;
      for (let i = 0; i < 3; i++) {
        const yy = r.y + (r.h / 4) * (i + 1);
        g.beginPath();
        for (let x = r.x + 2; x < r.x + r.w - 2; x += 2)
          g.lineTo(x, yy + Math.sin(x * 0.4 + this.time * 3 + i) * 0.8);
        g.stroke();
      }
    }
    for (const r of h.boosts ?? []) {
      g.fillStyle = 'rgba(251,146,60,0.25)';
      roundRect(g, r.x, r.y, r.w, r.h, 3);
      g.fill();
      // Chevrons running along the pad.
      g.strokeStyle = '#fb923c';
      g.lineWidth = 1.4;
      const len = r.dy !== 0 ? r.h : r.w;
      for (let i = 0; i < 4; i++) {
        const f = ((i / 4 + this.time * 0.8) % 1) * len;
        const cx = r.x + r.w / 2 + (r.dx !== 0 ? (r.dx > 0 ? f - len / 2 : len / 2 - f) : 0);
        const cy = r.y + r.h / 2 + (r.dy !== 0 ? (r.dy > 0 ? f - len / 2 : len / 2 - f) : 0);
        g.globalAlpha = Math.sin((f / len) * Math.PI);
        g.beginPath();
        g.moveTo(cx - 4 * (r.dy !== 0 ? 1 : 0) - 3 * r.dx, cy - 3 * r.dy - 4 * (r.dx !== 0 ? 1 : 0));
        g.lineTo(cx + 0 * r.dx, cy);
        g.lineTo(cx + 4 * (r.dy !== 0 ? 1 : 0) - 3 * r.dx, cy - 3 * r.dy + 4 * (r.dx !== 0 ? 1 : 0));
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.restore();
    // Bumpers.
    for (const bp of h.bumpers ?? []) {
      g.fillStyle = '#b91c1c';
      g.beginPath();
      g.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fecaca';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#fca5a5';
      g.beginPath();
      g.arc(bp.x - 1, bp.y - 1, bp.r * 0.35, 0, Math.PI * 2);
      g.fill();
    }
    // Blocks and walls: chunky rails.
    for (const isl of h.islands ?? []) {
      path(isl);
      g.fillStyle = '#78350f';
      g.fill();
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const rail = (draw: () => void) => {
      g.strokeStyle = '#451a03';
      g.lineWidth = 3.4;
      draw();
      g.stroke();
      g.strokeStyle = '#d6a76c';
      g.lineWidth = 2;
      draw();
      g.stroke();
    };
    rail(() => path(h.shape));
    for (const isl of h.islands ?? []) rail(() => path(isl));
    for (const [ax, ay, bx, by] of h.walls ?? [])
      rail(() => {
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
      });
    // Tee mat.
    g.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(g, h.tee[0] - 6, h.tee[1] - 3, 12, 6, 2);
    g.fill();
  }

  private drawCup(g: G, c: Course) {
    const [x, y] = c.hole.cup;
    const R = c.cupR;
    // Glow ring when the cup changes size.
    if (c.chaos === 'bigCup' || c.chaos === 'tinyCup') {
      const color = CHAOS_COLOR[c.chaos];
      g.save();
      g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(x, y, R, x, y, R * 2.4);
      gl.addColorStop(0, hexA(color, 0.6));
      gl.addColorStop(1, hexA(color, 0));
      g.fillStyle = gl;
      g.beginPath();
      g.arc(x, y, R * 2.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#052e16';
    g.beginPath();
    g.arc(x, y, R + 0.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#000';
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    // Flag (hops when a ball drops in).
    const hop = Math.sin(this.flagHop * 18) * this.flagHop * 3;
    const top = y - 18 - hop;
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, top);
    g.stroke();
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.moveTo(x, top);
    for (let i = 0; i <= 8; i++) {
      const fx = x + i;
      g.lineTo(fx, top + Math.sin(this.time * 6 + i * 0.7) * 0.8 * (i / 8));
    }
    for (let i = 8; i >= 0; i--) g.lineTo(x + i, top + 5 + Math.sin(this.time * 6 + i * 0.7) * 0.8 * (i / 8));
    g.closePath();
    g.fill();
  }

  private drawMills(g: G, c: Course) {
    for (const [mill, color] of [
      [c.windmill, '#e5e7eb'],
      [c.spinner, CHAOS_COLOR.spinner],
    ] as const) {
      if (!mill) continue;
      g.save();
      g.translate(mill.x, mill.y);
      g.rotate(mill.angle);
      g.lineCap = 'round';
      g.shadowColor = color;
      g.shadowBlur = mill === c.spinner ? 6 : 0;
      for (const a of [0, Math.PI / 2]) {
        g.save();
        g.rotate(a);
        g.strokeStyle = '#1f2937';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-mill.len, 0);
        g.lineTo(mill.len, 0);
        g.stroke();
        g.strokeStyle = color;
        g.lineWidth = 1.8;
        g.stroke();
        g.restore();
      }
      g.restore();
      g.fillStyle = '#1f2937';
      g.beginPath();
      g.arc(mill.x, mill.y, 2.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.arc(mill.x, mill.y, 1.3, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawPortals(g: G, c: Course) {
    const ps = c.portals;
    if (!ps) return;
    for (const [i, [x, y]] of ps.entries()) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(x, y, 0, x, y, PORTAL_R * 2);
      gl.addColorStop(0, hexA(i ? '#fb923c' : '#c084fc', 0.7));
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(x, y, PORTAL_R * 2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = i ? '#fdba74' : '#e9d5ff';
      g.lineWidth = 0.9;
      for (let j = 0; j < 3; j++) {
        g.beginPath();
        g.arc(
          x,
          y,
          PORTAL_R * (0.4 + j * 0.3),
          this.time * (3 + j) * (i ? -1 : 1),
          this.time * (3 + j) * (i ? -1 : 1) + 4,
        );
        g.stroke();
      }
      g.restore();
    }
  }

  private drawTrails(g: G, c: Course) {
    g.save();
    g.lineCap = 'round';
    for (const b of c.balls) {
      const t = this.trails.get(b.id);
      if (!t || t.length < 2) continue;
      const color = this.color(b.id);
      for (let i = 1; i < t.length; i++) {
        const f = i / t.length;
        g.strokeStyle = hexA(color, f * 0.5);
        g.lineWidth = BALL_R * 1.6 * f;
        g.beginPath();
        g.moveTo(t[i - 1]!.x, t[i - 1]!.y);
        g.lineTo(t[i]!.x, t[i]!.y);
        g.stroke();
      }
    }
    g.restore();
  }

  /** Dotted line where the ball will go, coloured by power, and a pull band behind it. */
  private drawAim(g: G, c: Course, current: string | null) {
    if (!this.aim || !current) return;
    const b = c.ball(current);
    if (!b.placed || b.holed) return;
    const power = Math.min(1, Math.hypot(this.aim.x, this.aim.y));
    if (power < 0.02) return;
    const dx = this.aim.x / (Math.hypot(this.aim.x, this.aim.y) || 1);
    const dy = this.aim.y / (Math.hypot(this.aim.x, this.aim.y) || 1);
    const color = power < 0.45 ? '#4ade80' : power < 0.8 ? '#facc15' : '#f87171';
    const len = 8 + power * 42;
    for (let d = 4; d < len; d += 3.2) {
      const f = 1 - d / len;
      g.fillStyle = hexA(color, 0.35 + f * 0.6);
      g.beginPath();
      g.arc(b.x + dx * d, b.y + dy * d, 0.7 + f * 0.5, 0, Math.PI * 2);
      g.fill();
    }
    // The band pulled back behind the ball.
    g.strokeStyle = hexA(color, 0.8);
    g.lineWidth = 1.2;
    g.setLineDash([1.5, 1.5]);
    g.beginPath();
    g.moveTo(b.x, b.y);
    g.lineTo(b.x - dx * power * 16, b.y - dy * power * 16);
    g.stroke();
    g.setLineDash([]);
    // Power ring round the ball.
    g.strokeStyle = color;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(b.x, b.y, BALL_R + 2.5, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
    g.stroke();
  }

  private drawBall(g: G, c: Course, id: string, current: boolean) {
    const b = c.ball(id);
    if (!b.placed) return;
    const color = this.color(id);
    let scale = 1;
    let x = b.x;
    let y = b.y;
    if (b.holed) {
      // Spiral down into the cup, then gone.
      const f = (c.t - b.holedAt) / 0.45;
      if (f >= 1) return;
      scale = 1 - f;
      x = c.hole.cup[0] + Math.cos(f * 12) * (1 - f) * 2;
      y = c.hole.cup[1] + Math.sin(f * 12) * (1 - f) * 2;
    }
    if (b.drownedAt !== null) {
      const f = (c.t - b.drownedAt) / 0.4;
      if (f >= 1) return;
      scale = 1 - f;
    }
    const R = BALL_R * scale;
    if (current && !b.holed) {
      const pulse = 0.5 + Math.sin(this.time * 6) * 0.5;
      g.strokeStyle = hexA(color, 0.4 + pulse * 0.5);
      g.lineWidth = 1;
      g.beginPath();
      g.arc(x, y, R + 3 + pulse * 1.5, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.arc(x + 0.6, y + 0.9, R, 0, Math.PI * 2);
    g.fill();
    const body = g.createRadialGradient(x - R * 0.4, y - R * 0.4, R * 0.1, x, y, R);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.6, '#f1f5f9');
    body.addColorStop(1, '#94a3b8');
    g.fillStyle = body;
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 1.1 * scale;
    g.stroke();
  }

  private drawEffects(g: G) {
    g.save();
    for (const p of this.parts) {
      const f = p.life / p.max;
      if (p.kind === 'confetti') continue;
      if (p.kind === 'streak') {
        g.globalAlpha = 0.4 * Math.sin(f * Math.PI);
        g.strokeStyle = p.color;
        g.lineWidth = 0.5;
        const l = Math.hypot(p.vx, p.vy) || 1;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - (p.vx / l) * p.size, p.y - (p.vy / l) * p.size);
        g.stroke();
        continue;
      }
      g.globalAlpha = p.kind === 'puff' ? f * 0.8 : f;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (p.kind === 'puff' ? 1 + (1 - f) : f + 0.3), 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const f = 1 - r.life / r.max;
      g.globalAlpha = 1 - f;
      g.strokeStyle = r.color;
      g.lineWidth = r.width * (1 - f * 0.6);
      g.beginPath();
      g.arc(r.x, r.y, r.radius * (0.25 + 0.75 * (1 - (1 - f) ** 3)), 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    for (const p of this.parts) {
      if (p.kind !== 'confetti') continue;
      g.save();
      g.globalAlpha = Math.min(1, (p.life / p.max) * 2);
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
      g.restore();
    }
  }

  private drawWords(g: G) {
    for (const w of this.words) {
      const k = 1 - w.life / w.max;
      const pop = k < 0.12 ? 0.5 + (k / 0.12) * 0.8 : 1.3 - Math.min(0.25, (k - 0.12) * 0.5);
      g.save();
      g.translate(w.x, w.y - k * 6);
      g.rotate(w.rot);
      g.scale(pop, pop);
      g.globalAlpha = Math.min(1, (1 - k) * 3);
      g.font = `700 ${w.size}px Kanit, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.strokeStyle = '#000';
      g.lineWidth = w.size * 0.32;
      g.strokeText(w.text, 0, 0);
      g.strokeStyle = w.color;
      g.lineWidth = w.size * 0.14;
      g.strokeText(w.text, 0, 0);
      g.fillStyle = '#fff';
      g.fillText(w.text, 0, 0);
      g.restore();
    }
  }
}

function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
