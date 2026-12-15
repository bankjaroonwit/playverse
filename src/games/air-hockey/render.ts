import {
  BUMPER_R,
  CHAOS_S,
  FAST,
  GOAL_W,
  PADDLE_R,
  RINK,
  type ChaosKind,
  type Rink,
  type RinkEvent,
  type Side,
} from './sim';

/** Each troublemaker's colour. */
export const CHAOS_COLOR: Record<ChaosKind, string> = {
  bumpers: '#f472b6',
  wind: '#7dd3fc',
  giant: '#facc15',
  turbo: '#fb923c',
  ghost: '#c4b5fd',
};

export interface RinkWords {
  goal: string;
  chaos: Record<ChaosKind, string>;
  unstick: string;
  bump: string;
}

/**
 * Neon rink renderer and all the effects. The rink is fitted into the canvas; arena
 * units are converted with `layout`. Effects are fed the sim's events each frame.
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
  kind: 'spark' | 'confetti' | 'glow' | 'wind';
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

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const CONFETTI = ['#ff4d8d', '#ffc93c', '#2ec27e', '#3a86ff', '#8b5cf6', '#ff6b3d'];

export function layout(w: number, h: number) {
  const k = Math.min(w / (RINK.W + 8), h / (RINK.H + 8));
  return { k, ox: (w - RINK.W * k) / 2, oy: (h - RINK.H * k) / 2 };
}

/** Screen point → rink point. */
export function toRink(x: number, y: number, w: number, h: number) {
  const { k, ox, oy } = layout(w, h);
  return { x: (x - ox) / k, y: (y - oy) / k };
}

export class RinkView {
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private words: Word[] = [];
  private trail: { x: number; y: number }[] = [];
  private flash = { color: '#fff', alpha: 0 };
  private impact = 0;
  private impactAt = { x: 0, y: 0 };
  private slowMo = 0;
  private time = 0;
  /** Glow pulse on each paddle after it hits. */
  private pulse: [number, number] = [0, 0];

  constructor(private readonly colors: [string, string]) {}

  /** How fast the sim should run (slow motion after a goal). */
  timeScale() {
    return this.slowMo > 0 ? 0.25 : 1;
  }

  private spark(x: number, y: number, n: number, speed: number, color: string, size = 1.2) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const v = speed * rnd(0.3, 1);
      const life = rnd(0.25, 0.55);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: size * rnd(0.6, 1.3),
        color,
        kind: 'spark',
        rot: a,
        vr: 0,
      });
    }
  }

  private word(x: number, y: number, text: string, color: string, size: number, life = 0.9) {
    this.words.push({ x, y, text, color, life, max: life, size, rot: rnd(-0.18, 0.05) });
  }

  feed(events: readonly RinkEvent[], r: Rink, words: RinkWords) {
    for (const e of events) {
      switch (e.kind) {
        case 'hit': {
          const k = Math.min(1, e.power / FAST);
          const color = this.colors[e.side];
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.35,
            max: 0.35,
            radius: 8 + k * 12,
            color,
            width: 1.5 + k * 2,
          });
          this.spark(e.x, e.y, 6 + Math.round(k * 10), 50 + k * 90, color);
          this.spark(e.x, e.y, 3, 40, '#ffffff', 0.9);
          this.pulse[e.side] = 0.3;
          if (k > 0.85) this.word(e.x, e.y - 10, 'ปั้ก!', color, 7, 0.6);
          break;
        }
        case 'wall': {
          if (e.power < 25) break;
          const k = Math.min(1, e.power / FAST);
          this.spark(e.x, e.y, 3 + Math.round(k * 6), 35 + k * 60, '#a5f3fc', 0.9);
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.25,
            max: 0.25,
            radius: 5 + k * 6,
            color: '#67e8f9',
            width: 1,
          });
          break;
        }
        case 'goal': {
          // The goal mouth the puck went into.
          const gy = e.scorer === 0 ? 0 : RINK.H;
          const color = this.colors[e.scorer];
          this.flash = { color, alpha: 0.55 };
          this.impact = 0.35;
          this.impactAt = { x: e.x, y: gy };
          this.slowMo = 0.5;
          this.rings.push({ x: e.x, y: gy, life: 0.8, max: 0.8, radius: 45, color, width: 4 });
          this.rings.push({ x: e.x, y: gy, life: 1.1, max: 1.1, radius: 70, color: '#ffffff', width: 2 });
          for (let i = 0; i < 70; i++) {
            const a = (e.scorer === 0 ? Math.PI / 2 : -Math.PI / 2) + rnd(-1.1, 1.1);
            const v = rnd(60, 170);
            const life = rnd(1.1, 2);
            this.parts.push({
              x: e.x,
              y: gy,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v,
              life,
              max: life,
              size: rnd(1.6, 2.6),
              color: CONFETTI[i % CONFETTI.length]!,
              kind: 'confetti',
              rot: rnd(0, 6),
              vr: rnd(-10, 10),
            });
          }
          this.spark(e.x, gy, 24, 140, color, 1.6);
          this.word(RINK.W / 2, RINK.H / 2, words.goal, color, 17, 1.4);
          this.trail = [];
          break;
        }
        case 'bump': {
          const color = CHAOS_COLOR.bumpers;
          this.rings.push({ x: e.x, y: e.y, life: 0.4, max: 0.4, radius: 14, color, width: 2.5 });
          this.spark(e.x, e.y, 14, 120, color, 1.3);
          this.spark(e.x, e.y, 4, 60, '#ffffff', 0.9);
          if (Math.random() < 0.5) this.word(e.x, e.y - 9, words.bump, color, 7, 0.6);
          break;
        }
        case 'chaos': {
          const color = CHAOS_COLOR[e.chaos];
          this.flash = { color, alpha: 0.35 };
          this.rings.push({ x: RINK.W / 2, y: RINK.H / 2, life: 0.7, max: 0.7, radius: 60, color, width: 3 });
          this.rings.push({
            x: RINK.W / 2,
            y: RINK.H / 2,
            life: 1,
            max: 1,
            radius: 90,
            color: '#ffffff',
            width: 1.5,
          });
          this.spark(RINK.W / 2, RINK.H / 2, 30, 120, color, 1.5);
          this.word(RINK.W / 2, RINK.H / 2, words.chaos[e.chaos], color, 11, 1.6);
          if (e.chaos === 'bumpers')
            for (const b of r.bumpers) {
              this.rings.push({ x: b.x, y: b.y, life: 0.5, max: 0.5, radius: 16, color, width: 2 });
              this.spark(b.x, b.y, 10, 70, color);
            }
          if (e.chaos === 'giant') this.spark(r.puck.x, r.puck.y, 20, 90, color, 1.5);
          break;
        }
        case 'chaosEnd':
          this.rings.push({
            x: RINK.W / 2,
            y: RINK.H / 2,
            life: 0.4,
            max: 0.4,
            radius: 30,
            color: '#ffffff',
            width: 1,
          });
          break;
        case 'unstick':
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 16, color: '#ffffff', width: 2 });
          this.spark(e.x, e.y, 16, 100, '#a5f3fc', 1.2);
          this.word(e.x, e.y - 8, words.unstick, '#a5f3fc', 7, 0.7);
          break;
        case 'serve':
          this.rings.push({
            x: r.puck.x,
            y: r.puck.y,
            life: 0.6,
            max: 0.6,
            radius: 14,
            color: '#ffffff',
            width: 1.5,
          });
          break;
      }
    }
  }

  /** Confetti raining over the whole rink (the end of the match). */
  celebrate(color: string) {
    for (let i = 0; i < 120; i++) {
      const life = rnd(1.8, 3);
      this.parts.push({
        x: rnd(0, RINK.W),
        y: rnd(-40, 0),
        vx: rnd(-15, 15),
        vy: rnd(30, 70),
        life,
        max: life,
        size: rnd(1.6, 2.8),
        color: i % 3 ? CONFETTI[i % CONFETTI.length]! : color,
        kind: 'confetti',
        rot: rnd(0, 6),
        vr: rnd(-8, 8),
      });
    }
    this.flash = { color, alpha: 0.35 };
  }

  update(dt: number, r: Rink) {
    const s = dt / 1000;
    this.time += s;
    this.slowMo = Math.max(0, this.slowMo - s);
    this.impact = Math.max(0, this.impact - s);
    this.pulse = [Math.max(0, this.pulse[0] - s), Math.max(0, this.pulse[1] - s)];
    this.flash.alpha *= Math.exp(-4 * s);
    // Puck trail.
    if (!r.serving) {
      this.trail.push({ x: r.puck.x, y: r.puck.y });
      if (this.trail.length > 14) this.trail.shift();
    } else this.trail = [];
    // Flames off a very fast puck.
    const sp = Math.hypot(r.puck.vx, r.puck.vy);
    if (r.wind !== 0 && Math.random() < 0.7) {
      const life = rnd(0.5, 0.9);
      this.parts.push({
        x: r.wind > 0 ? rnd(-10, RINK.W * 0.6) : rnd(RINK.W * 0.4, RINK.W + 10),
        y: rnd(0, RINK.H),
        vx: r.wind * rnd(1, 1.8),
        vy: rnd(-4, 4),
        life,
        max: life,
        size: rnd(4, 9),
        color: CHAOS_COLOR.wind,
        kind: 'wind',
        rot: 0,
        vr: 0,
      });
    }
    const turbo = r.chaos?.kind === 'turbo';
    if ((sp > FAST || (turbo && !r.serving)) && Math.random() < 0.8) {
      const life = rnd(0.2, 0.4);
      this.parts.push({
        x: r.puck.x + rnd(-1.5, 1.5),
        y: r.puck.y + rnd(-1.5, 1.5),
        vx: -r.puck.vx * 0.1 + rnd(-10, 10),
        vy: -r.puck.vy * 0.1 + rnd(-10, 10),
        life,
        max: life,
        size: rnd(2, 3.5),
        color: '#ff9f43',
        kind: 'glow',
        rot: 0,
        vr: 0,
      });
    }
    for (const p of this.parts) {
      p.life -= s;
      if (p.kind === 'confetti') {
        p.vy += 60 * s;
        p.vx *= Math.exp(-1.2 * s);
      } else if (p.kind === 'wind') {
        // Streaks keep their speed.
      } else {
        p.vx *= Math.exp(-3 * s);
        p.vy *= Math.exp(-3 * s);
      }
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += p.vr * s;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600);
    for (const ring of this.rings) ring.life -= s;
    this.rings = this.rings.filter((ring) => ring.life > 0);
    for (const w of this.words) w.life -= s;
    this.words = this.words.filter((w) => w.life > 0);
  }

  draw(g: G, w: number, h: number, r: Rink) {
    const { k, ox, oy } = layout(w, h);
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(ox, oy);
    g.scale(k, k);
    this.drawRink(g, r);
    this.drawBumpers(g, r);
    this.drawTrail(g, r);
    this.drawPuck(g, r);
    for (const side of [0, 1] as const) this.drawPaddle(g, r, side);
    this.drawEffects(g);
    this.drawImpact(g);
    this.drawWords(g);
    g.restore();
    if (this.flash.alpha > 0.01) {
      g.globalAlpha = this.flash.alpha;
      g.fillStyle = this.flash.color;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }

  private drawRink(g: G, r: Rink) {
    // Ice.
    const ice = g.createLinearGradient(0, 0, 0, RINK.H);
    ice.addColorStop(0, '#0b1240');
    ice.addColorStop(0.5, '#141c5c');
    ice.addColorStop(1, '#0b1240');
    g.fillStyle = ice;
    roundRect(g, 0, 0, RINK.W, RINK.H, 8);
    g.fill();
    // Faint grid.
    g.strokeStyle = 'rgba(255,255,255,0.04)';
    g.lineWidth = 0.4;
    for (let x = 10; x < RINK.W; x += 10) line(g, x, 0, x, RINK.H);
    for (let y = 10; y < RINK.H; y += 10) line(g, 0, y, RINK.W, y);
    // Neon markings: centre line, centre circle, goal creases (each in its side's colour).
    const glowLine = (draw: () => void, color: string, width: number) => {
      g.save();
      g.shadowColor = color;
      g.shadowBlur = 6;
      g.strokeStyle = color;
      g.lineWidth = width;
      draw();
      g.restore();
    };
    const pulse = 0.75 + Math.sin(this.time * 3) * 0.15;
    glowLine(() => line(g, 0, RINK.H / 2, RINK.W, RINK.H / 2), `rgba(255,255,255,${0.5 * pulse})`, 0.8);
    glowLine(
      () => {
        g.beginPath();
        g.arc(RINK.W / 2, RINK.H / 2, 14, 0, Math.PI * 2);
        g.stroke();
      },
      `rgba(255,255,255,${0.45 * pulse})`,
      0.8,
    );
    for (const side of [0, 1] as const) {
      const gy = side === 0 ? RINK.H : 0;
      const color = this.colors[side];
      glowLine(
        () => {
          g.beginPath();
          g.arc(RINK.W / 2, gy, GOAL_W / 2 + 4, side === 0 ? Math.PI : 0, side === 0 ? Math.PI * 2 : Math.PI);
          g.stroke();
        },
        color,
        1,
      );
      // Goal mouth glow.
      const gm = g.createRadialGradient(RINK.W / 2, gy, 0, RINK.W / 2, gy, GOAL_W * 0.7);
      gm.addColorStop(0, hexA(color, 0.35 + (r.serving ? 0 : 0.1)));
      gm.addColorStop(1, hexA(color, 0));
      g.fillStyle = gm;
      g.fillRect(RINK.W / 2 - GOAL_W, side === 0 ? gy - GOAL_W : gy, GOAL_W * 2, GOAL_W);
      g.fillStyle = '#000';
      g.fillRect(RINK.W / 2 - GOAL_W / 2, side === 0 ? gy - 1 : gy - 0.5, GOAL_W, 1.5);
    }
    // Boards (they glow in the troublemaker's colour while it runs).
    glowLine(
      () => {
        roundRect(g, 0, 0, RINK.W, RINK.H, 8);
        g.stroke();
      },
      r.chaos ? CHAOS_COLOR[r.chaos.kind] : '#67e8f9',
      r.chaos ? 1.4 + Math.sin(this.time * 10) * 0.4 : 1.4,
    );
    // How long the troublemaker has left: a bar shrinking along the centre line.
    if (r.chaos) {
      const left = Math.max(0, (r.chaos.until - r.t) / CHAOS_S);
      glowLine(
        () => line(g, RINK.W / 2 - 40 * left, RINK.H / 2, RINK.W / 2 + 40 * left, RINK.H / 2),
        CHAOS_COLOR[r.chaos.kind],
        1.6,
      );
    }
  }

  private drawBumpers(g: G, r: Rink) {
    if (!r.chaos || r.bumpers.length === 0) return;
    const color = CHAOS_COLOR.bumpers;
    const age = r.t - r.chaos.startedAt;
    const left = r.chaos.until - r.t;
    // Pop in, wobble, and shrink away at the end.
    const grow = Math.min(1, age / 0.25) * Math.min(1, left / 0.3);
    for (const b of r.bumpers) {
      const hit = Math.max(0, 1 - (r.t - b.hitAt) / 0.25);
      const rad = BUMPER_R * (grow * (1 + Math.sin(this.time * 8 + b.x) * 0.05) + hit * 0.35);
      if (rad <= 0.1) continue;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const glow = g.createRadialGradient(b.x, b.y, rad * 0.5, b.x, b.y, rad * 2.4);
      glow.addColorStop(0, hexA(color, 0.6 + hit * 0.4));
      glow.addColorStop(1, hexA(color, 0));
      g.fillStyle = glow;
      g.beginPath();
      g.arc(b.x, b.y, rad * 2.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
      g.fillStyle = hit > 0 ? '#ffffff' : '#831843';
      g.strokeStyle = color;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(b.x, b.y, rad, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = color;
      g.beginPath();
      g.arc(b.x, b.y, rad * 0.45, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawTrail(g: G, r: Rink) {
    const n = this.trail.length;
    if (n < 2) return;
    const fast = r.chaos?.kind === 'turbo' ? 1 : Math.min(1, Math.hypot(r.puck.vx, r.puck.vy) / FAST);
    g.save();
    g.globalAlpha = this.ghostAlpha(r);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (let i = 1; i < n; i++) {
      const a = this.trail[i - 1]!;
      const b = this.trail[i]!;
      const k = i / n;
      g.strokeStyle = fast > 0.9 ? `rgba(255,159,67,${k * 0.6})` : `rgba(165,243,252,${k * 0.45})`;
      g.lineWidth = r.puckR * 2 * k;
      line(g, a.x, a.y, b.x, b.y);
    }
    g.restore();
  }

  private drawPuck(g: G, r: Rink) {
    const p = r.puck;
    const PUCK_R = r.puckR;
    const sp = r.chaos?.kind === 'turbo' ? 1 : Math.min(1, Math.hypot(p.vx, p.vy) / FAST);
    g.save();
    if (r.serving) g.globalAlpha = 0.6 + Math.sin(this.time * 12) * 0.3;
    else g.globalAlpha = this.ghostAlpha(r);
    // Glow grows with speed.
    const glow = g.createRadialGradient(p.x, p.y, PUCK_R * 0.5, p.x, p.y, PUCK_R * (2 + sp * 2));
    glow.addColorStop(0, sp > 0.9 ? 'rgba(255,159,67,0.7)' : 'rgba(165,243,252,0.6)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(p.x, p.y, PUCK_R * (2 + sp * 2), 0, Math.PI * 2);
    g.fill();
    const body = g.createRadialGradient(p.x - 1.2, p.y - 1.2, 0.3, p.x, p.y, PUCK_R);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.5, '#e2e8f0');
    body.addColorStop(1, '#64748b');
    g.fillStyle = body;
    g.strokeStyle = '#0f172a';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(p.x, p.y, PUCK_R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(15,23,42,0.4)';
    g.beginPath();
    g.arc(p.x, p.y, PUCK_R * 0.55, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  /** The ghost puck fades in and out. */
  private ghostAlpha(r: Rink) {
    if (r.chaos?.kind !== 'ghost') return 1;
    return 0.08 + 0.92 * Math.max(0, Math.sin(this.time * 4.5)) ** 3;
  }

  private drawPaddle(g: G, r: Rink, side: Side) {
    const pd = r.paddles[side];
    const color = this.colors[side];
    const pulse = this.pulse[side] / 0.3;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(
      pd.x,
      pd.y,
      PADDLE_R * 0.6,
      pd.x,
      pd.y,
      PADDLE_R * (1.8 + pulse * 0.8),
    );
    glow.addColorStop(0, hexA(color, 0.55 + pulse * 0.3));
    glow.addColorStop(1, hexA(color, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.arc(pd.x, pd.y, PADDLE_R * (1.8 + pulse * 0.8), 0, Math.PI * 2);
    g.fill();
    g.restore();
    const body = g.createRadialGradient(pd.x - 2, pd.y - 2.5, 0.5, pd.x, pd.y, PADDLE_R);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.35, color);
    body.addColorStop(1, shade(color));
    g.fillStyle = body;
    g.strokeStyle = '#0f172a';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(pd.x, pd.y, PADDLE_R * (1 + pulse * 0.08), 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // The handle knob.
    g.fillStyle = shade(color);
    g.strokeStyle = '#0f172a';
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(pd.x, pd.y, PADDLE_R * 0.42, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.arc(pd.x - 1, pd.y - 1.2, PADDLE_R * 0.14, 0, Math.PI * 2);
    g.fill();
  }

  private drawEffects(g: G) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const ring of this.rings) {
      const f = 1 - ring.life / ring.max;
      g.globalAlpha = 1 - f;
      g.strokeStyle = ring.color;
      g.lineWidth = ring.width * (1 - f * 0.6);
      g.beginPath();
      g.arc(ring.x, ring.y, ring.radius * (0.25 + 0.75 * (1 - (1 - f) ** 3)), 0, Math.PI * 2);
      g.stroke();
    }
    for (const p of this.parts) {
      if (p.kind !== 'wind') continue;
      const f = p.life / p.max;
      g.globalAlpha = 0.35 * Math.sin(f * Math.PI);
      g.strokeStyle = p.color;
      g.lineWidth = 0.6;
      line(g, p.x, p.y, p.x - Math.sign(p.vx) * p.size, p.y);
    }
    for (const p of this.parts) {
      if (p.kind === 'confetti' || p.kind === 'wind') continue;
      const f = p.life / p.max;
      g.globalAlpha = f;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (p.kind === 'glow' ? 1 + (1 - f) : f + 0.3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // Confetti is drawn normally (solid colours).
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

  /** Manga impact frame on a goal: black flash with white streaks bursting from the goal. */
  private drawImpact(g: G) {
    if (this.impact <= 0) return;
    const k = 1 - this.impact / 0.35;
    if (k > 0.5) return;
    g.save();
    g.beginPath();
    roundRect(g, 0, 0, RINK.W, RINK.H, 8);
    g.clip();
    g.fillStyle = k < 0.25 ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.8)';
    g.fillRect(0, 0, RINK.W, RINK.H);
    g.fillStyle = k < 0.25 ? '#fff' : '#000';
    const { x, y } = this.impactAt;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + (i % 3) * 0.05;
      const len = 90 + (i % 5) * 25;
      const wd = 0.01 + (i % 4) * 0.006;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a - wd) * len, y + Math.sin(a - wd) * len);
      g.lineTo(x + Math.cos(a + wd) * len, y + Math.sin(a + wd) * len);
      g.closePath();
      g.fill();
    }
    g.restore();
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

function line(g: G, x1: number, y1: number, x2: number, y2: number) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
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

/** A darker version of a #rrggbb colour. */
function shade(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  const d = (v: number) => Math.round(v * 0.55);
  return `rgb(${d((n >> 16) & 255)},${d((n >> 8) & 255)},${d(n & 255)})`;
}
