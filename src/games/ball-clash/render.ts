import { ARENA, SUDDEN_S, type Battle, type BattleEvent, type Fighter } from './sim';

/**
 * Draws a battle on a canvas: the arena, the balls with their ability states, hooks,
 * and short-lived effects (sparks, rings, floating numbers) fed by battle events.
 * Purely cosmetic, so it uses Math.random.
 */
export const SIDE_COLORS = ['#ff6fa5', '#3ddcff'] as const;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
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

interface Floater {
  x: number;
  y: number;
  life: number;
  max: number;
  text: string;
  color: string;
  size: number;
  box?: boolean;
}

export class ArenaView {
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private floats: Floater[] = [];
  private shake = 0;
  private time = 0;
  private flash: { side: 0 | 1; life: number }[] = [];

  /** Turn sim events into effects. */
  feed(events: readonly BattleEvent[], b: Battle) {
    for (const e of events) {
      switch (e.kind) {
        case 'bump':
          this.sparks(e.x, e.y, Math.min(14, 4 + e.power / 20), '#fff6c2', 60 + e.power * 0.5);
          break;
        case 'hit': {
          const f = b.f[e.side];
          this.floats.push({
            x: e.x + (Math.random() - 0.5) * 6,
            y: e.y - f.def.radius - 2,
            life: 0.9,
            max: 0.9,
            text: `-${Math.round(e.dmg)}`,
            color: e.big ? '#ffd23f' : '#ff5470',
            size: e.big ? 9 : 6.5,
          });
          this.flash.push({ side: e.side, life: 0.12 });
          this.shake = Math.max(this.shake, e.big ? 3.2 : Math.min(2, e.dmg / 8));
          break;
        }
        case 'crit':
          this.floats.push({
            x: e.x,
            y: e.y - 16,
            life: 0.8,
            max: 0.8,
            text: 'คริ!',
            color: '#ffd23f',
            size: 8,
          });
          break;
        case 'wall':
          if (e.power > 60) this.sparks(e.x, e.y, 5, '#9fdcff', 40);
          break;
        case 'explode':
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 32, color: '#ff8c3a', width: 4 });
          this.sparks(e.x, e.y, 26, '#ff6a2a', 140);
          this.sparks(e.x, e.y, 14, '#ffd23f', 100);
          this.shake = 4.5;
          break;
        case 'heal':
          this.floats.push({
            x: e.x,
            y: e.y - 14,
            life: 0.9,
            max: 0.9,
            text: `+${Math.round(e.amount)}`,
            color: '#3ddc97',
            size: 6.5,
          });
          break;
        case 'shell-break':
          this.sparks(e.x, e.y, 18, '#8d5a3b', 90, 160);
          this.sparks(e.x, e.y, 10, '#e9f7ff', 70, 160);
          this.floats.push({ x: e.x, y: e.y - 18, life: 1, max: 1, text: '🥥 แตก!', color: '#fff', size: 7 });
          break;
        case 'shockwave':
          this.rings.push({ x: e.x, y: e.y, life: 0.55, max: 0.55, radius: 55, color: '#3ddc97', width: 3 });
          if (e.dmg > 0) this.shake = 3.5;
          break;
        case 'dash':
          break;
        case 'stun':
          this.floats.push({ x: e.x, y: e.y - 16, life: 0.8, max: 0.8, text: '💫', color: '#fff', size: 9 });
          this.shake = 2.5;
          break;
        case 'freeze':
          this.sparks(e.x, e.y, 16, '#cdefff', 70);
          this.floats.push({
            x: e.x,
            y: e.y - 18,
            life: 0.9,
            max: 0.9,
            text: '❄️ แข็ง!',
            color: '#cdefff',
            size: 7,
          });
          break;
        case 'math':
          this.floats.push({
            x: e.x,
            y: e.y,
            life: 1.1,
            max: 1.1,
            text: e.dmg > 0 ? e.text : `${e.text} วืด!`,
            color: '#fff',
            size: 6,
            box: true,
          });
          break;
        case 'yank':
          this.sparks(e.x, e.y, 8, '#f4a261', 60);
          break;
        case 'cheer':
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.45,
            max: 0.45,
            radius: 9,
            color: SIDE_COLORS[e.side],
            width: 2,
          });
          break;
        case 'ko': {
          const f = b.f[e.side];
          this.sparks(e.x, e.y, 40, f.def.color, 160, 120);
          this.sparks(e.x, e.y, 20, '#ffffff', 120, 120);
          this.rings.push({ x: e.x, y: e.y, life: 0.7, max: 0.7, radius: 45, color: '#fff', width: 4 });
          this.shake = 6;
          break;
        }
      }
    }
  }

  private sparks(x: number, y: number, n: number, color: string, speed: number, gravity = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.8);
      const life = 0.25 + Math.random() * 0.35;
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: 0.8 + Math.random() * 1.4,
        color,
        gravity,
      });
    }
  }

  update(dtMs: number, b: Battle) {
    const dt = Math.min(0.05, dtMs / 1000);
    this.time += dt;
    // Trails behind dashing rockets and hot chilis.
    for (const f of b.f) {
      if (b.t < f.dashUntil && Math.random() < 0.9) {
        this.parts.push({
          x: f.x - (f.vx / 60) * 2,
          y: f.y - (f.vy / 60) * 2,
          vx: -f.vx * 0.1 + (Math.random() - 0.5) * 20,
          vy: -f.vy * 0.1 + (Math.random() - 0.5) * 20,
          life: 0.35,
          max: 0.35,
          size: 2 + Math.random() * 2,
          color: Math.random() < 0.5 ? '#ffb13d' : '#ff5a2a',
          gravity: 0,
        });
      }
      if (f.def.id === 'chili' && f.heat >= 3 && Math.random() < 0.25 * f.heat * dt * 30) {
        this.parts.push({
          x: f.x + (Math.random() - 0.5) * f.def.radius,
          y: f.y - f.def.radius * 0.6,
          vx: (Math.random() - 0.5) * 10,
          vy: -25 - Math.random() * 20,
          life: 0.4,
          max: 0.4,
          size: 1 + Math.random() * 1.5,
          color: '#ff7b2a',
          gravity: 0,
        });
      }
    }
    for (const p of this.parts) {
      p.life -= dt;
      p.vx *= Math.exp(-3 * dt);
      p.vy = p.vy * Math.exp(-3 * dt) + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= 14 * dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    for (const f of this.flash) f.life -= dt;
    this.flash = this.flash.filter((f) => f.life > 0);
    this.shake *= Math.exp(-9 * dt);
  }

  draw(g: CanvasRenderingContext2D, w: number, h: number, b: Battle) {
    const pad = 4;
    const k = Math.min((w - pad * 2) / ARENA.W, (h - pad * 2) / ARENA.H);
    const ox = (w - ARENA.W * k) / 2 + (Math.random() - 0.5) * this.shake * k * 0.6;
    const oy = (h - ARENA.H * k) / 2 + (Math.random() - 0.5) * this.shake * k * 0.6;
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(ox, oy);
    g.scale(k, k);

    // Arena floor.
    const hot = Math.max(0, Math.min(1, (b.t - SUDDEN_S) / 4));
    const floor = g.createLinearGradient(0, 0, 0, ARENA.H);
    floor.addColorStop(0, '#1b2350');
    floor.addColorStop(1, '#141a3a');
    g.fillStyle = floor;
    roundRect(g, 0, 0, ARENA.W, ARENA.H, 6);
    g.fill();
    if (hot > 0) {
      g.fillStyle = `rgba(255,70,40,${0.12 * hot * (0.7 + 0.3 * Math.sin(this.time * 6))})`;
      roundRect(g, 0, 0, ARENA.W, ARENA.H, 6);
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 0.4;
    for (let x = 10; x < ARENA.W; x += 10) line(g, x, 0, x, ARENA.H);
    for (let y = 10; y < ARENA.H; y += 10) line(g, 0, y, ARENA.W, y);
    // Halfway line: each player's tap half.
    g.setLineDash([3, 3]);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 0.6;
    line(g, 4, ARENA.H / 2, ARENA.W - 4, ARENA.H / 2);
    g.setLineDash([]);
    // Glowing rim.
    g.shadowColor = hot > 0 ? '#ff5a2a' : '#4cc9ff';
    g.shadowBlur = 6;
    g.strokeStyle = hot > 0 ? '#ff8a5c' : '#5fd0ff';
    g.lineWidth = 1.6;
    roundRect(g, 0.8, 0.8, ARENA.W - 1.6, ARENA.H - 1.6, 6);
    g.stroke();
    g.shadowBlur = 0;

    // Hooks and their lines.
    for (const hk of b.hooks) {
      const owner = b.f[hk.owner];
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = 0.6;
      line(g, owner.x, owner.y, hk.x, hk.y);
      g.fillStyle = '#f4a261';
      g.beginPath();
      g.arc(hk.x, hk.y, 2, 0, Math.PI * 2);
      g.fill();
      g.font = '6px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🪝', hk.x, hk.y);
    }

    for (const r of this.rings) {
      const f = 1 - r.life / r.max;
      g.strokeStyle = r.color;
      g.globalAlpha = 1 - f;
      g.lineWidth = r.width * (1 - f * 0.6);
      g.beginPath();
      g.arc(r.x, r.y, r.radius * (0.25 + 0.75 * f), 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }

    for (const f of b.f) if (f.hp > 0 || !b.over) this.drawBall(g, f, b);

    for (const p of this.parts) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const fl of this.floats) {
      const a = Math.min(1, fl.life / (fl.max * 0.4));
      g.globalAlpha = a;
      g.font = `bold ${fl.size}px Mitr, Kanit, sans-serif`;
      if (fl.box) {
        const tw = g.measureText(fl.text).width + 5;
        g.fillStyle = '#1d6fe0';
        roundRect(g, fl.x - tw / 2, fl.y - fl.size * 0.75, tw, fl.size * 1.5, 2.5);
        g.fill();
      }
      g.lineWidth = 1.4;
      g.strokeStyle = 'rgba(20,16,40,0.85)';
      g.strokeText(fl.text, fl.x, fl.y);
      g.fillStyle = fl.color;
      g.fillText(fl.text, fl.x, fl.y);
    }
    g.globalAlpha = 1;
    g.restore();
  }

  private drawBall(g: CanvasRenderingContext2D, f: Fighter, b: Battle) {
    const r = f.def.radius;
    const t = b.t;
    g.save();
    g.translate(f.x, f.y);
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(1.2, r * 0.9, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    // Hot chili glow.
    if (f.def.id === 'chili' && f.heat > 0) {
      g.shadowColor = '#ff5a1f';
      g.shadowBlur = 3 + f.heat * 3;
    }
    // Owner ring.
    g.strokeStyle = SIDE_COLORS[f.side];
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, 0, r + 1.6, 0, Math.PI * 2);
    g.stroke();
    // Body.
    const body = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    body.addColorStop(0, lighten(f.def.color, 0.45));
    body.addColorStop(0.7, f.def.color);
    body.addColorStop(1, lighten(f.def.color, -0.35));
    g.fillStyle = body;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    const flash = this.flash.find((x) => x.side === f.side);
    if (flash) {
      g.fillStyle = `rgba(255,255,255,${(flash.life / 0.12) * 0.6})`;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
    }
    // Coconut shell: a brown rim that cracks as it wears.
    if (f.def.id === 'coconut' && f.shell > 0) {
      g.strokeStyle = '#5b3520';
      g.lineWidth = 1 + (f.shell / 30) * 2;
      g.beginPath();
      g.arc(0, 0, r - 0.8, 0, Math.PI * 2);
      g.stroke();
      if (f.shell < 15) {
        g.strokeStyle = '#f3e3c8';
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(-r * 0.6, -r * 0.5);
        g.lineTo(-r * 0.2, -r * 0.1);
        g.lineTo(-r * 0.4, r * 0.3);
        g.stroke();
      }
    }
    // Emoji and HP.
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${r * 0.95}px sans-serif`;
    g.fillText(f.def.emoji, 0, -r * 0.22);
    g.font = `bold ${r * 0.62}px Mitr, Kanit, sans-serif`;
    g.lineWidth = 1.2;
    g.strokeStyle = 'rgba(20,16,40,0.8)';
    const hp = String(Math.max(0, Math.ceil(f.hp)));
    g.strokeText(hp, 0, r * 0.52);
    g.fillStyle = '#fff';
    g.fillText(hp, 0, r * 0.52);
    // Gloss.
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(-r * 0.38, -r * 0.5, r * 0.32, r * 0.18, -0.6, 0, Math.PI * 2);
    g.fill();

    // Chill: frosty tint; frozen: an ice cube around the ball.
    if (t < f.frozenUntil) {
      g.fillStyle = 'rgba(190,235,255,0.55)';
      g.strokeStyle = '#e8f8ff';
      g.lineWidth = 1;
      roundRect(g, -r - 2, -r - 2, r * 2 + 4, r * 2 + 4, 3);
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      line(g, -r, -r * 0.4, -r * 0.4, -r);
    } else if (f.chill > 0 && t < f.chillUntil) {
      g.fillStyle = `rgba(150,220,255,${0.2 * f.chill})`;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
    }
    // Turtle in its shell: a green dome.
    if (t < f.hideUntil) {
      g.fillStyle = 'rgba(40,140,80,0.85)';
      g.strokeStyle = '#d6ffe4';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(0, 0, r + 1, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(214,255,228,0.7)';
      g.lineWidth = 0.7;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        line(g, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, Math.cos(a) * r, Math.sin(a) * r);
      }
      g.beginPath();
      g.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      g.stroke();
      g.font = `bold ${r * 0.6}px Mitr, Kanit, sans-serif`;
      g.fillStyle = '#fff';
      g.fillText(String(Math.round(f.stored)), 0, 0);
    }
    // Stunned rocket: little stars circling.
    if (t < f.stunUntil) {
      g.font = `${r * 0.6}px sans-serif`;
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        g.fillText('⭐', Math.cos(a) * r * 1.1, -r - 2 + Math.sin(a) * r * 0.35);
      }
    }
    g.restore();
  }
}

function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Lighten (k > 0) or darken (k < 0) a #rrggbb colour. */
function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)),
  );
  return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
}

/** Map a point on the canvas (CSS pixels) back to arena units, as draw() lays it out. */
export function toArena(px: number, py: number, w: number, h: number): { x: number; y: number } {
  const pad = 4;
  const k = Math.min((w - pad * 2) / ARENA.W, (h - pad * 2) / ARENA.H);
  const ox = (w - ARENA.W * k) / 2;
  const oy = (h - ARENA.H * k) / 2;
  return { x: (px - ox) / k, y: (py - oy) / k };
}
