import { BALL_R, HEAD_LINE, TABLE, type Ball, type Table, type TableEvent } from './sim';

/**
 * Table renderer and every effect. Table units are fitted into the canvas with `layout`;
 * the table's events are fed in each frame. No screen shake (the player asked for none).
 */
type G = CanvasRenderingContext2D;

/** Rail width around the cloth, in table units. */
export const RAIL = 7;

export const BALL_COLOR: Record<number, string> = {
  0: '#f8fafc',
  1: '#facc15',
  2: '#2563eb',
  3: '#dc2626',
  4: '#7c3aed',
  5: '#f97316',
  6: '#16a34a',
  7: '#7f1d1d',
  8: '#111827',
};
export const colorOf = (id: number) => BALL_COLOR[id > 8 ? id - 8 : id] ?? '#fff';

/**
 * Fit the table into the canvas. On a wide screen (landscape) the table turns on its side:
 * the head end (where you break from) on the right, next to the power bar.
 */
export function layout(w: number, h: number) {
  const rot = w > h;
  const tw = rot ? TABLE.H : TABLE.W;
  const th = rot ? TABLE.W : TABLE.H;
  const k = Math.min(w / (tw + RAIL * 2 + 2), h / (th + RAIL * 2 + 2));
  return { k, ox: (w - tw * k) / 2, oy: (h - th * k) / 2, rot };
}

export function toTable(x: number, y: number, w: number, h: number) {
  const { k, ox, oy, rot } = layout(w, h);
  if (rot) return { x: TABLE.W - (y - oy) / k, y: (x - ox) / k };
  return { x: (x - ox) / k, y: (y - oy) / k };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'spark' | 'puff' | 'confetti' | 'chalk';
  rot: number;
  vr: number;
  gravity: number;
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
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const CONFETTI = ['#ff4d8d', '#ffc93c', '#2ec27e', '#3a86ff', '#8b5cf6', '#ff6b3d'];

export interface Aim {
  angle: number;
  power: number;
}

export class TableView {
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private words: Word[] = [];
  private trails = new Map<number, { x: number; y: number }[]>();
  private flash = { color: '#fff', alpha: 0 };
  private time = 0;
  private lastClackWord = -1;
  /** Turn applied to text and ball numbers so they read upright when the table is on its side. */
  private upright = 0;
  /** The cue thrusting forward after a shot. */
  private strike: { x: number; y: number; angle: number; power: number; life: number } | null = null;
  aim: Aim | null = null;
  /** Show the aiming guide (ghost ball and deflections). */
  guide = true;
  /** Cue ball in hand: show the hand marker (and the head line on the break). */
  inHand: 'anywhere' | 'behind' | null = null;
  /** Highlight these balls (the ones the shooter may hit). */
  targets: number[] = [];

  feed(events: readonly TableEvent[], t: Table, words: { pot: (id: number) => string; bump: string }) {
    for (const e of events) {
      switch (e.kind) {
        case 'shot': {
          this.strike = { x: e.x, y: e.y, angle: e.angle, power: e.power, life: 0.22 };
          const tx = e.x - Math.cos(e.angle) * (BALL_R + 0.8);
          const ty = e.y - Math.sin(e.angle) * (BALL_R + 0.8);
          this.burst(tx, ty, 6 + Math.round(e.power * 8), 25 + e.power * 40, '#60a5fa', 0.8, 'chalk');
          this.ring(e.x, e.y, 7 + e.power * 8, '#ffffff', 0.3, 1);
          if (e.power > 0.85) this.word(e.x, e.y - 10, 'ป๊อก!!', '#fde047', 8);
          break;
        }
        case 'hit': {
          const p = Math.min(1, e.power / 160);
          this.burst(e.x, e.y, 3 + Math.round(p * 9), 30 + p * 60, '#ffffff', 0.7);
          if (p > 0.35) this.ring(e.x, e.y, 4 + p * 7, '#ffffff', 0.25, 0.8);
          if (p > 0.75 && this.time - this.lastClackWord > 0.5) {
            this.lastClackWord = this.time;
            this.word(e.x, e.y - 8, 'แป๊ก!', '#f8fafc', 6.5);
          }
          break;
        }
        case 'rail': {
          const p = Math.min(1, e.power / 160);
          if (p > 0.15)
            this.burst(e.x, e.y, 2 + Math.round(p * 5), 15 + p * 25, 'rgba(226,232,240,0.7)', 1.1, 'puff');
          break;
        }
        case 'bump':
          this.ring(e.x, e.y, 9, '#f472b6', 0.35, 1.6);
          this.burst(e.x, e.y, 8, 60, '#f9a8d4', 0.8);
          this.word(e.x, e.y - 8, words.bump, '#f9a8d4', 6.5);
          break;
        case 'pot': {
          const c = colorOf(e.id);
          this.ring(e.x, e.y, 10, e.id === 0 ? '#f87171' : c === '#111827' ? '#fde047' : c, 0.5, 2);
          this.ring(e.x, e.y, 16, '#ffffff', 0.6, 0.8);
          this.burst(e.x, e.y, 12, 55, e.id === 8 ? '#fde047' : c === '#f8fafc' ? '#fca5a5' : c, 0.9);
          this.burst(e.x, e.y, 6, 40, '#ffffff', 0.6);
          const wx = Math.max(12, Math.min(TABLE.W - 12, e.x));
          const wy = Math.max(10, Math.min(TABLE.H - 8, e.y + (e.y < TABLE.H / 2 ? 12 : -12)));
          this.word(wx, wy, words.pot(e.id), e.id === 0 ? '#f87171' : '#ffffff', e.id === 8 ? 10 : 8);
          break;
        }
      }
    }
    void t;
  }

  /** Gold flash and confetti for the winner. */
  celebrate(color: string) {
    this.flash = { color: '#fde047', alpha: 0.55 };
    for (let i = 0; i < 140; i++) {
      const life = rnd(1.4, 2.6);
      this.parts.push({
        x: rnd(0, TABLE.W),
        y: rnd(-30, 0),
        vx: rnd(-15, 15),
        vy: rnd(20, 70),
        life,
        max: life,
        size: rnd(1.2, 2.2),
        color: i % 4 === 0 ? color : CONFETTI[i % CONFETTI.length]!,
        kind: 'confetti',
        rot: rnd(0, 6),
        vr: rnd(-8, 8),
        gravity: 30,
      });
    }
  }

  /** A red flash for a foul. */
  foul() {
    this.flash = { color: '#ef4444', alpha: 0.3 };
  }

  word(x: number, y: number, text: string, color: string, size: number, life = 0.9) {
    this.words.push({ x, y, text, color, life, max: life, size });
  }

  private ring(x: number, y: number, radius: number, color: string, life = 0.4, width = 1.2) {
    this.rings.push({ x, y, life, max: life, radius, color, width });
  }

  private burst(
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
      const life = kind === 'puff' ? rnd(0.4, 0.7) : rnd(0.25, 0.5);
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
        gravity: 0,
      });
    }
  }

  update(dtMs: number, t: Table) {
    const dt = Math.min(0.05, dtMs / 1000);
    this.time += dt;
    this.flash.alpha = Math.max(0, this.flash.alpha - dt * 1.5);
    if (this.strike && (this.strike.life -= dt) <= 0) this.strike = null;
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      const drag = p.kind === 'confetti' ? 0.6 : 4;
      p.vx *= Math.exp(-drag * dt);
      p.vy *= Math.exp(-drag * dt * (p.kind === 'confetti' ? 0.2 : 1));
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const w of this.words) {
      w.life -= dt;
      w.y -= dt * 10;
    }
    this.words = this.words.filter((w) => w.life > 0);
    // Trails behind fast balls.
    for (const b of t.balls) {
      const tr = this.trails.get(b.id) ?? [];
      const fast = !b.potted && Math.hypot(b.vx, b.vy) > 70;
      if (fast) tr.unshift({ x: b.x, y: b.y });
      else tr.pop();
      if (tr.length > 9) tr.length = 9;
      this.trails.set(b.id, tr);
    }
  }

  draw(g: G, w: number, h: number, t: Table) {
    const { k, ox, oy, rot } = layout(w, h);
    g.clearRect(0, 0, w, h);
    g.save();
    if (rot) {
      // Table x runs up the screen, table y across it.
      g.translate(ox, oy + TABLE.W * k);
      g.scale(k, k);
      g.rotate(-Math.PI / 2);
    } else {
      g.translate(ox, oy);
      g.scale(k, k);
    }
    this.upright = rot ? Math.PI / 2 : 0;
    this.drawTable(g, t);
    this.drawGuide(g, t);
    // Shadows, then trails, then balls.
    for (const b of t.balls) {
      if (b.potted) continue;
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath();
      g.ellipse(b.x + 0.8, b.y + 1.1, BALL_R, BALL_R * 0.85, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (const b of t.balls) {
      const tr = this.trails.get(b.id);
      if (!tr || tr.length < 2) continue;
      g.lineCap = 'round';
      for (let i = 1; i < tr.length; i++) {
        g.strokeStyle =
          b.id === 0
            ? `rgba(255,255,255,${0.35 * (1 - i / tr.length)})`
            : hexA(colorOf(b.id), 0.4 * (1 - i / tr.length));
        g.lineWidth = BALL_R * 1.6 * (1 - i / tr.length);
        g.beginPath();
        g.moveTo(tr[i - 1]!.x, tr[i - 1]!.y);
        g.lineTo(tr[i]!.x, tr[i]!.y);
        g.stroke();
      }
      g.lineCap = 'butt';
    }
    for (const b of t.balls) {
      if (b.potted) {
        // Dropping into the pocket: shrink and fade.
        const f = (t.t - b.pottedAt) / 0.35;
        if (f < 1) {
          const p = t.pockets[b.pocket]!;
          g.save();
          g.globalAlpha = 1 - f;
          drawBall(
            g,
            b,
            p.x + (b.x - p.x) * (1 - f),
            p.y + (b.y - p.y) * (1 - f),
            BALL_R * (1 - f * 0.6),
            this.upright,
          );
          g.restore();
        }
        continue;
      }
      if (this.targets.includes(b.id)) {
        g.strokeStyle = `rgba(253,224,71,${0.35 + Math.sin(this.time * 5) * 0.2})`;
        g.lineWidth = 0.6;
        g.beginPath();
        g.arc(b.x, b.y, BALL_R + 1.1, 0, Math.PI * 2);
        g.stroke();
      }
      drawBall(g, b, b.x, b.y, BALL_R, this.upright);
    }
    if (this.inHand) {
      const c = t.cue;
      const pulse = 1 + Math.sin(this.time * 6) * 0.15;
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.setLineDash([1.5, 1.5]);
      g.lineWidth = 0.6;
      g.beginPath();
      g.arc(c.x, c.y, (BALL_R + 3) * pulse, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.font = `5px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.save();
      g.translate(c.x, c.y);
      g.rotate(this.upright);
      g.fillText('✋', BALL_R + 4, -BALL_R - 3);
      g.restore();
    }
    this.drawCue(g, t);
    this.drawEffects(g);
    g.restore();
    if (this.flash.alpha > 0.01) {
      g.fillStyle = this.flash.color;
      g.globalAlpha = this.flash.alpha;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }

  private drawTable(g: G, t: Table) {
    const { W, H } = TABLE;
    // Wooden rails.
    const wood = g.createLinearGradient(-RAIL, 0, W + RAIL, 0);
    wood.addColorStop(0, '#5b2c12');
    wood.addColorStop(0.5, '#8b4513');
    wood.addColorStop(1, '#5b2c12');
    g.fillStyle = wood;
    g.beginPath();
    g.roundRect(-RAIL, -RAIL, W + RAIL * 2, H + RAIL * 2, 5);
    g.fill();
    g.strokeStyle = '#2b1206';
    g.lineWidth = 0.8;
    g.stroke();
    // Wood grain.
    g.strokeStyle = 'rgba(255,214,170,0.08)';
    g.lineWidth = 0.4;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(-RAIL + 1 + i, -RAIL);
      g.lineTo(-RAIL + 1 + i, H + RAIL);
      g.moveTo(W + RAIL - 1 - i, -RAIL);
      g.lineTo(W + RAIL - 1 - i, H + RAIL);
      g.stroke();
    }
    // Diamonds on the rails.
    g.fillStyle = '#fde68a';
    for (let i = 1; i < 4; i++) {
      for (const [x, y] of [
        [(W * i) / 4, -RAIL / 2],
        [(W * i) / 4, H + RAIL / 2],
      ] as const)
        diamond(g, x, y);
    }
    for (let i = 1; i < 8; i++) {
      if (i === 4) continue;
      for (const x of [-RAIL / 2, W + RAIL / 2]) diamond(g, x, (H * i) / 8);
    }
    // Cloth: green with a soft light in the middle.
    const cloth = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, H * 0.7);
    cloth.addColorStop(0, '#15803d');
    cloth.addColorStop(1, '#0b5a2a');
    g.fillStyle = cloth;
    g.fillRect(0, 0, W, H);
    // Cushion edge.
    g.strokeStyle = '#0a4d24';
    g.lineWidth = 1.6;
    g.strokeRect(0.8, 0.8, W - 1.6, H - 1.6);
    // Head line and foot spot.
    g.strokeStyle = this.inHand === 'behind' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.12)';
    g.lineWidth = 0.4;
    g.setLineDash([1.5, 1.5]);
    g.beginPath();
    g.moveTo(2, HEAD_LINE);
    g.lineTo(W - 2, HEAD_LINE);
    g.stroke();
    g.setLineDash([]);
    if (this.inHand === 'behind') {
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, HEAD_LINE, W, H - HEAD_LINE);
    }
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath();
    g.arc(W / 2, H * 0.27, 0.7, 0, Math.PI * 2);
    g.fill();
    // Bumpers (troublemaker).
    for (const bp of t.bumpers) {
      const grad = g.createRadialGradient(bp.x - 1, bp.y - 1, 0.5, bp.x, bp.y, bp.r);
      grad.addColorStop(0, '#fbcfe8');
      grad.addColorStop(1, '#db2777');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#831843';
      g.lineWidth = 0.6;
      g.stroke();
    }
    // Pockets: dark holes with leather rims.
    for (const p of t.pockets) {
      g.fillStyle = '#3f1d0b';
      g.beginPath();
      g.arc(p.x, p.y, p.r + 1.2, 0, Math.PI * 2);
      g.fill();
      const hole = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      hole.addColorStop(0, '#000000');
      hole.addColorStop(1, '#1c1917');
      g.fillStyle = hole;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** The aiming guide: a line to the first ball (ghost ball), and where both balls go next. */
  private drawGuide(g: G, t: Table) {
    if (!this.aim || t.moving) return;
    const c = t.cue;
    const dx = Math.cos(this.aim.angle);
    const dy = Math.sin(this.aim.angle);
    const hit = firstContact(t, c.x, c.y, dx, dy);
    const ex = c.x + dx * hit.dist;
    const ey = c.y + dy * hit.dist;
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 0.5;
    g.setLineDash([1.6, 1.4]);
    g.beginPath();
    g.moveTo(c.x, c.y);
    g.lineTo(ex, ey);
    g.stroke();
    g.setLineDash([]);
    if (hit.ball && this.guide) {
      // Ghost cue ball where it touches.
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 0.4;
      g.beginPath();
      g.arc(ex, ey, BALL_R, 0, Math.PI * 2);
      g.stroke();
      const b = hit.ball;
      const nx = (b.x - ex) / (BALL_R * 2);
      const ny = (b.y - ey) / (BALL_R * 2);
      const len = 12 + this.aim.power * 22;
      // Object ball heads along the line of centres; the cue ball glances off at a right angle.
      g.strokeStyle = hexA(colorOf(b.id) === '#111827' ? '#fde047' : colorOf(b.id), 0.9);
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(b.x, b.y);
      g.lineTo(b.x + nx * len, b.y + ny * len);
      g.stroke();
      const dot = dx * nx + dy * ny;
      const tx = dx - dot * nx;
      const ty = dy - dot * ny;
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(ex, ey);
      g.lineTo(ex + tx * len * 0.7, ey + ty * len * 0.7);
      g.stroke();
    } else {
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath();
      g.arc(ex, ey, 0.8, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** The cue stick: drawn back while aiming, thrusting through after the shot. */
  private drawCue(g: G, t: Table) {
    let angle: number;
    let gap: number;
    let x: number;
    let y: number;
    let alpha = 1;
    if (this.aim && !t.moving) {
      angle = this.aim.angle;
      gap = 1.5 + this.aim.power * 16 + Math.sin(this.time * 8) * 0.3 * this.aim.power;
      x = t.cue.x;
      y = t.cue.y;
    } else if (this.strike) {
      const f = 1 - this.strike.life / 0.22;
      angle = this.strike.angle;
      gap = -f * 3;
      x = this.strike.x;
      y = this.strike.y;
      alpha = 1 - f;
    } else return;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tipX = x - dx * (BALL_R + gap);
    const tipY = y - dy * (BALL_R + gap);
    const L = 80;
    g.save();
    g.globalAlpha = alpha;
    g.translate(tipX, tipY);
    g.rotate(angle + Math.PI);
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.moveTo(0, 0.9);
    g.lineTo(L, 2.6);
    g.lineTo(L, 4.2);
    g.lineTo(0, 1.9);
    g.closePath();
    g.fill();
    // Shaft: light maple to a dark butt.
    const wood = g.createLinearGradient(0, 0, L, 0);
    wood.addColorStop(0, '#fde68a');
    wood.addColorStop(0.62, '#d4a373');
    wood.addColorStop(0.64, '#1f2937');
    wood.addColorStop(1, '#7f1d1d');
    g.fillStyle = wood;
    g.beginPath();
    g.moveTo(0, -0.55);
    g.lineTo(L, -1.4);
    g.lineTo(L, 1.4);
    g.lineTo(0, 0.55);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 0.25;
    g.stroke();
    // Ferrule and blue chalked tip.
    g.fillStyle = '#f8fafc';
    g.fillRect(0.6, -0.56, 1.4, 1.12);
    g.fillStyle = '#3b82f6';
    g.fillRect(0, -0.55, 0.7, 1.1);
    g.restore();
  }

  private drawEffects(g: G) {
    for (const r of this.rings) {
      const f = 1 - r.life / r.max;
      g.strokeStyle = r.color;
      g.globalAlpha = 1 - f;
      g.lineWidth = r.width * (1 - f * 0.5);
      g.beginPath();
      g.arc(r.x, r.y, r.radius * (0.3 + 0.7 * f), 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const p of this.parts) {
      const a = Math.min(1, (p.life / p.max) * 1.5);
      g.globalAlpha = a;
      if (p.kind === 'confetti') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        g.restore();
      } else if (p.kind === 'puff' || p.kind === 'chalk') {
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size * (1.6 - (p.life / p.max) * 0.8), 0, Math.PI * 2);
        g.fill();
      } else {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
    }
    g.globalAlpha = 1;
    for (const w of this.words) {
      const f = 1 - w.life / w.max;
      const pop = f < 0.15 ? 0.6 + (f / 0.15) * 0.5 : 1.1 - Math.min(0.1, f);
      g.save();
      g.translate(w.x, w.y);
      g.rotate(this.upright);
      g.scale(pop, pop);
      g.globalAlpha = Math.min(1, (w.life / w.max) * 2);
      g.font = `800 ${w.size}px Kanit, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = w.size * 0.25;
      g.strokeStyle = '#0f172a';
      g.strokeText(w.text, 0, 0);
      g.fillStyle = w.color;
      g.fillText(w.text, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  }
}

/** Ray from the cue ball: how far until it touches a ball (or the cushion). */
export function firstContact(t: Table, x: number, y: number, dx: number, dy: number) {
  let best = Infinity;
  let ball: Ball | null = null;
  for (const b of t.balls) {
    if (b.potted || b.id === 0) continue;
    const fx = b.x - x;
    const fy = b.y - y;
    const along = fx * dx + fy * dy;
    if (along <= 0) continue;
    const off2 = fx * fx + fy * fy - along * along;
    const R2 = (BALL_R * 2) ** 2;
    if (off2 > R2) continue;
    const d = along - Math.sqrt(R2 - off2);
    if (d < best) {
      best = d;
      ball = b;
    }
  }
  // Otherwise the cushion.
  const tx = dx > 0 ? (TABLE.W - BALL_R - x) / dx : dx < 0 ? (BALL_R - x) / dx : Infinity;
  const ty = dy > 0 ? (TABLE.H - BALL_R - y) / dy : dy < 0 ? (BALL_R - y) / dy : Infinity;
  const wall = Math.max(0, Math.min(tx, ty));
  return best < wall ? { dist: best, ball } : { dist: wall, ball: null };
}

/** One pool ball: solid or striped, its number spot rolling round as it moves. */
export function drawBall(g: G, b: Ball, x: number, y: number, r: number, upright = 0) {
  const c = colorOf(b.id);
  const stripe = b.id > 8;
  g.save();
  g.translate(x, y);
  g.rotate(upright);
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.save();
  g.clip();
  g.fillStyle = stripe ? '#f8fafc' : c;
  g.fillRect(-r, -r, r * 2, r * 2);
  // Rolling: the band and the number spot slide round with the distance rolled.
  const ax = b.rx / r;
  const ay = b.ry / r;
  if (stripe) {
    const off = Math.sin(ay) * r * 0.5;
    const thick = r * (0.55 + 0.45 * Math.abs(Math.cos(ay)));
    g.fillStyle = c;
    g.fillRect(-r, off - thick / 2, r * 2, thick);
  }
  if (b.id !== 0) {
    const front = Math.cos(ax) * Math.cos(ay);
    if (front > -0.2) {
      const sx = Math.sin(ax) * r * 0.55;
      const sy = Math.sin(ay) * r * 0.55;
      const s = Math.max(0.3, front);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(
        sx,
        sy,
        r * 0.5 * (0.6 + 0.4 * Math.abs(Math.cos(ax))),
        r * 0.5 * (0.6 + 0.4 * Math.abs(Math.cos(ay))),
        0,
        0,
        Math.PI * 2,
      );
      g.fill();
      if (s > 0.45) {
        g.fillStyle = '#111827';
        g.font = `700 ${r * 0.62}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(b.id), sx, sy + r * 0.04);
      }
    }
  } else {
    // The cue ball's red dot.
    dotOn(
      g,
      Math.sin(ax) * r * 0.55,
      Math.sin(ay) * r * 0.55,
      r * 0.14,
      '#ef4444',
      Math.cos(ax) * Math.cos(ay) > 0,
    );
  }
  // Shading: light from the top left, a darker rim.
  const shade = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  shade.addColorStop(0, 'rgba(255,255,255,0.35)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.38)');
  g.fillStyle = shade;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(-r * 0.35, -r * 0.42, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function dotOn(g: G, x: number, y: number, r: number, color: string, show: boolean) {
  if (!show) return;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function diamond(g: G, x: number, y: number) {
  g.beginPath();
  g.moveTo(x, y - 0.9);
  g.lineTo(x + 0.6, y);
  g.lineTo(x, y + 0.9);
  g.lineTo(x - 0.6, y);
  g.closePath();
  g.fill();
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
