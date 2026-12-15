import { cellRC, type Board, type Link, type Special, type Step } from './logic';

/**
 * Board renderer and the move playback. The rules work a whole turn out up front; the
 * view plays its steps back one beat at a time (hops, climbs, slides, jumps) with every
 * effect, and says when it is done. No screen shake (the player asked for none).
 */
type G = CanvasRenderingContext2D;

export const SPECIAL_ICON: Record<Special, string> = {
  swap: '🔄',
  again: '🎲',
  trap: '🪤',
  rocket: '🚀',
  shield: '🛡️',
  mystery: '❓',
};

const SNAKE_COLORS = [
  '#22c55e',
  '#a855f7',
  '#ef4444',
  '#f59e0b',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#6366f1',
  '#14b8a6',
];
const CELL_A = ['#fef3c7', '#e0f2fe', '#fce7f3', '#dcfce7', '#ede9fe'];
const CONFETTI = ['#ff4d8d', '#ffc93c', '#2ec27e', '#3a86ff', '#8b5cf6', '#ff6b3d'];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export interface Words {
  ladder: string;
  snake: string;
  bounce: string;
  blocked: string;
  again: string;
  trapped: string;
  sixes: string;
  wind: string;
  slither: string;
  bump: string;
  special: Record<Special, string>;
  back: string;
  win: string;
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
  kind: 'spark' | 'puff' | 'confetti' | 'streak';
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
interface Pt {
  x: number;
  y: number;
}

/** One animation beat for one token. */
interface Beat {
  step: Step;
  dur: number;
  t: number;
  who: number;
  from: Pt;
  to: Pt;
  path?: (k: number) => Pt;
  arc: number;
}

/** Point along a snake's body, 0 = head, 1 = tail, in cell units (board size × board size). */
export function snakeAt(size: number, s: Link, k: number, wiggle = 0, phase = 0): Pt {
  const a = center(size, s.from);
  const b = center(size, s.to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const bend = Math.min(1.4, len * 0.22) * (s.from % 2 ? 1 : -1);
  const c1 = { x: a.x + dx * 0.33 + px * bend, y: a.y + dy * 0.33 + py * bend };
  const c2 = { x: a.x + dx * 0.66 - px * bend, y: a.y + dy * 0.66 - py * bend };
  const u = 1 - k;
  const x = u * u * u * a.x + 3 * u * u * k * c1.x + 3 * u * k * k * c2.x + k * k * k * b.x;
  const y = u * u * u * a.y + 3 * u * u * k * c1.y + 3 * u * k * k * c2.y + k * k * k * b.y;
  const w = Math.sin(k * 9 - phase) * wiggle * Math.sin(k * Math.PI);
  return { x: x + px * w, y: y + py * w };
}

/** Centre of a cell in cell units (0 = the start pad below cell 1). */
export function center(size: number, n: number): Pt {
  if (n <= 0) return { x: 0.5, y: size + 0.55 };
  const { row, col } = cellRC(size, n);
  return { x: col + 0.5, y: size - row - 0.5 };
}

export class BoardView {
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private words: Word[] = [];
  private flash = { color: '#fff', alpha: 0 };
  private time = 0;
  private queue: Beat[] = [];
  /** Where each token is drawn, in cell units. */
  private tokens: Pt[];
  /** Cells popping after something happened there. */
  private pops = new Map<number, number>();
  private chomp = new Map<number, number>();
  /** Called as each beat starts (for sounds and haptics). */
  onBeat: ((s: Step) => void) | null = null;
  turn = 0;
  shields: boolean[] = [];
  trapped: boolean[] = [];

  constructor(
    private board: Board,
    private readonly colors: readonly string[],
    private readonly labels: readonly string[],
    private readonly text: Words,
  ) {
    this.tokens = colors.map(() => center(board.size, 0));
  }

  get busy() {
    return this.queue.length > 0;
  }

  /** Queue up a turn's steps. */
  play(steps: readonly Step[]) {
    const size = this.board.size;
    // Track where each token will be as the beats stack up.
    const at = this.tokens.map((p) => ({ ...p }));
    for (const s of steps) {
      const who = 'who' in s ? s.who : -1;
      const from = who >= 0 ? { ...at[who]! } : { x: 0, y: 0 };
      let to = from;
      let dur = 0.3;
      let arc = 0;
      let path: Beat['path'];
      switch (s.kind) {
        case 'hop':
          to = center(size, s.to);
          dur = 0.17;
          arc = 0.45;
          break;
        case 'ladder':
          to = center(size, s.to);
          dur = 0.75;
          break;
        case 'snake': {
          const link = this.board.snakes.find((l) => l.from === s.from && l.to === s.to) ?? {
            from: s.from,
            to: s.to,
          };
          to = center(size, s.to);
          dur = 1;
          path = (k) => snakeAt(size, link, k);
          break;
        }
        case 'jump':
          to = center(size, s.to);
          dur = s.why === 'wind' ? 0.35 : 0.55;
          arc = s.why === 'wind' ? 0.3 : 1.4;
          break;
        case 'win':
          dur = 1.2;
          break;
        case 'special':
          dur = 0.55;
          break;
        case 'bounce':
        case 'again':
        case 'blocked':
          dur = 0.4;
          break;
        default:
          dur = 0.5;
      }
      if (who >= 0) at[who] = to;
      this.queue.push({ step: s, dur, t: -1, who, from, to, path, arc });
    }
  }

  /** Jump the tokens straight to these cells (no animation). */
  place(pos: readonly number[]) {
    this.tokens = pos.map((n) => center(this.board.size, n));
  }

  update(dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000);
    this.time += dt;
    this.flash.alpha = Math.max(0, this.flash.alpha - dt * 1.6);
    const beat = this.queue[0];
    if (beat) {
      if (beat.t < 0) {
        beat.t = 0;
        this.begin(beat);
      }
      beat.t += dt;
      const k = Math.min(1, beat.t / beat.dur);
      if (beat.who >= 0) {
        const e = beat.step.kind === 'ladder' ? k : easeInOut(k);
        const p = beat.path
          ? beat.path(e)
          : { x: lerp(beat.from.x, beat.to.x, e), y: lerp(beat.from.y, beat.to.y, e) };
        p.y -= Math.sin(k * Math.PI) * beat.arc;
        this.tokens[beat.who] = p;
        this.trail(beat, p);
      }
      if (k >= 1) {
        this.end(beat);
        this.queue.shift();
      }
    }
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      const drag = p.kind === 'confetti' ? 0.6 : 3;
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
      w.y -= dt * 0.5;
    }
    this.words = this.words.filter((w) => w.life > 0);
    for (const [k, v] of this.pops)
      if (v - dt <= 0) this.pops.delete(k);
      else this.pops.set(k, v - dt);
    for (const [k, v] of this.chomp)
      if (v - dt <= 0) this.chomp.delete(k);
      else this.chomp.set(k, v - dt);
  }

  /** Effects as a beat starts. */
  private begin(b: Beat) {
    const s = b.step;
    const size = this.board.size;
    const W = this.text;
    this.onBeat?.(s);
    const c = b.who >= 0 ? this.colors[b.who]! : '#fff';
    switch (s.kind) {
      case 'ladder':
        this.word(b.from.x, b.from.y - 0.6, W.ladder, '#fde047', 0.55);
        this.burst(b.from.x, b.from.y, 10, 2.5, '#fde047');
        break;
      case 'snake':
        this.chomp.set(s.from, 0.6);
        this.word(b.from.x, b.from.y - 0.6, W.snake, '#f87171', 0.6);
        this.flash = { color: '#ef4444', alpha: 0.22 };
        this.burst(b.from.x, b.from.y, 12, 3, '#f87171');
        break;
      case 'blocked':
        this.ring(b.from.x, b.from.y, 0.9, '#67e8f9', 0.6, 0.12);
        this.word(b.from.x, b.from.y - 0.6, W.blocked, '#67e8f9', 0.45);
        break;
      case 'bounce':
        this.word(b.from.x, b.from.y - 0.6, W.bounce, '#fb923c', 0.45);
        this.ring(b.from.x, b.from.y, 0.7, '#fb923c', 0.4, 0.08);
        break;
      case 'special': {
        this.pops.set(s.at, 0.6);
        const p = center(size, s.at);
        const label = s.result
          ? `${W.special.mystery} → ${s.result === 'back' ? W.back : W.special[s.result]}`
          : W.special[s.what];
        this.word(p.x, p.y - 0.65, label, '#ffffff', 0.4);
        this.ring(p.x, p.y, 0.9, '#c084fc', 0.5, 0.1);
        this.burst(p.x, p.y, 10, 2.4, '#e9d5ff');
        break;
      }
      case 'jump':
        if (s.why === 'rocket') this.burst(b.from.x, b.from.y + 0.2, 14, 2, '#fb923c', 'puff');
        if (s.why === 'bump') this.word(b.from.x, b.from.y - 0.5, W.bump, '#fde047', 0.45);
        if (s.why === 'swap') this.ring(b.from.x, b.from.y, 0.8, c, 0.4, 0.1);
        break;
      case 'trapped':
      case 'skipped':
        this.word(b.from.x, b.from.y - 0.6, W.trapped, '#fca5a5', 0.45);
        break;
      case 'again':
        this.word(b.from.x, b.from.y - 0.7, W.again, '#4ade80', 0.55);
        this.burst(b.from.x, b.from.y, 8, 2, '#4ade80');
        break;
      case 'sixes':
        this.word(b.from.x, b.from.y - 0.7, W.sixes, '#f87171', 0.45);
        this.flash = { color: '#ef4444', alpha: 0.2 };
        break;
      case 'wind':
        this.word(size / 2, size / 2, W.wind, '#bae6fd', 0.7);
        for (let i = 0; i < 40; i++)
          this.parts.push({
            x: rnd(-1, 0),
            y: rnd(0, size),
            vx: rnd(10, 18),
            vy: rnd(-0.5, 0.5),
            life: 0.9,
            max: 0.9,
            size: 0.06,
            color: '#e0f2fe',
            kind: 'streak',
            rot: 0,
            vr: 0,
            gravity: 0,
          });
        break;
      case 'slither': {
        const a = center(size, s.from.from);
        const z = center(size, s.to.from);
        this.burst(a.x, a.y, 10, 2, '#86efac', 'puff');
        this.burst(z.x, z.y, 10, 2, '#86efac', 'puff');
        this.word(z.x, z.y - 0.7, W.slither, '#86efac', 0.45);
        break;
      }
      case 'win': {
        const p = b.from;
        this.word(p.x, p.y - 0.8, W.win, '#fde047', 0.8);
        this.flash = { color: '#fde047', alpha: 0.5 };
        this.ring(p.x, p.y, 2.5, '#fde047', 0.8, 0.15);
        for (let i = 0; i < 150; i++) {
          const life = rnd(1.4, 2.6);
          this.parts.push({
            x: rnd(0, size),
            y: rnd(-1.5, 0),
            vx: rnd(-1, 1),
            vy: rnd(1.5, 4),
            life,
            max: life,
            size: rnd(0.08, 0.15),
            color: i % 4 === 0 ? c : CONFETTI[i % CONFETTI.length]!,
            kind: 'confetti',
            rot: rnd(0, 6),
            vr: rnd(-8, 8),
            gravity: 2,
          });
        }
        break;
      }
    }
  }

  /** Effects as a beat lands. */
  private end(b: Beat) {
    const s = b.step;
    if (b.who < 0) return;
    const c = this.colors[b.who]!;
    if (s.kind === 'hop') {
      this.burst(b.to.x, b.to.y + 0.25, 4, 1, 'rgba(120,113,108,0.5)', 'puff');
    } else if (s.kind === 'ladder' || s.kind === 'snake' || s.kind === 'jump') {
      this.ring(b.to.x, b.to.y, 0.8, c, 0.45, 0.1);
      this.burst(b.to.x, b.to.y + 0.2, 8, 1.6, 'rgba(120,113,108,0.5)', 'puff');
    }
  }

  /** Sparkles behind a token on the move. */
  private trail(b: Beat, p: Pt) {
    const kind = b.step.kind;
    if (kind === 'ladder' && Math.random() < 0.7)
      this.parts.push({
        x: p.x,
        y: p.y,
        vx: rnd(-0.6, 0.6),
        vy: rnd(-0.6, 0.6),
        life: 0.5,
        max: 0.5,
        size: 0.07,
        color: '#fde047',
        kind: 'spark',
        rot: 0,
        vr: 0,
        gravity: 0,
      });
    if (kind === 'snake' && Math.random() < 0.5)
      this.parts.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        life: 0.4,
        max: 0.4,
        size: 0.09,
        color: '#fca5a5',
        kind: 'spark',
        rot: 0,
        vr: 0,
        gravity: 0,
      });
    if (kind === 'jump' && Math.random() < 0.8)
      this.parts.push({
        x: p.x,
        y: p.y + 0.2,
        vx: rnd(-0.3, 0.3),
        vy: rnd(0.2, 0.8),
        life: 0.4,
        max: 0.4,
        size: 0.1,
        color: b.step.why === 'rocket' ? '#fb923c' : '#e2e8f0',
        kind: 'puff',
        rot: 0,
        vr: 0,
        gravity: 0,
      });
  }

  private word(x: number, y: number, text: string, color: string, size: number) {
    this.words.push({ x, y, text, color, life: 1.1, max: 1.1, size });
  }

  private ring(x: number, y: number, radius: number, color: string, life: number, width: number) {
    this.rings.push({ x, y, life, max: life, radius, color, width });
  }

  private burst(
    x: number,
    y: number,
    n: number,
    speed: number,
    color: string,
    kind: Particle['kind'] = 'spark',
  ) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const v = speed * rnd(0.3, 1);
      const life = kind === 'puff' ? rnd(0.35, 0.6) : rnd(0.3, 0.6);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: kind === 'puff' ? 0.1 : 0.06,
        color,
        kind,
        rot: a,
        vr: 0,
        gravity: 0,
      });
    }
  }

  draw(g: G, w: number, h: number) {
    const size = this.board.size;
    // The board plus a strip below for the start pad.
    const k = Math.min(w / (size + 0.3), h / (size + 1.3));
    const ox = (w - size * k) / 2;
    const oy = (h - (size + 1.1) * k) / 2;
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(ox, oy);
    g.scale(k, k);
    this.drawBoard(g);
    for (const l of this.board.ladders) this.drawLadder(g, l);
    this.board.snakes.forEach((s, i) => this.drawSnake(g, s, i));
    this.drawTokens(g);
    this.drawEffects(g);
    g.restore();
    if (this.flash.alpha > 0.01) {
      g.fillStyle = this.flash.color;
      g.globalAlpha = this.flash.alpha;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }

  private drawBoard(g: G) {
    const size = this.board.size;
    // Frame: a soft drop shadow, a golden wooden border, then the squares.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.roundRect(-0.14, -0.06, size + 0.28, size + 0.3, 0.35);
    g.fill();
    const wood = g.createLinearGradient(0, -0.2, 0, size + 0.2);
    wood.addColorStop(0, '#f59e0b');
    wood.addColorStop(0.5, '#b45309');
    wood.addColorStop(1, '#78350f');
    g.fillStyle = wood;
    g.beginPath();
    g.roundRect(-0.2, -0.2, size + 0.4, size + 0.4, 0.35);
    g.fill();
    g.strokeStyle = '#231942';
    g.lineWidth = 0.06;
    g.stroke();
    g.save();
    g.beginPath();
    g.roundRect(0, 0, size, size, 0.18);
    g.clip();
    for (let n = 1; n <= this.board.last; n++) {
      const { row, col } = cellRC(size, n);
      const x = col;
      const y = size - row - 1;
      const base = CELL_A[(row + col) % CELL_A.length]!;
      g.fillStyle = (row + col) % 2 ? shade(base) : base;
      g.fillRect(x, y, 1, 1);
      // A soft light on each square, darker towards the bottom edge.
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x, y, 1, 0.08);
      g.fillStyle = 'rgba(35,25,66,0.06)';
      g.fillRect(x, y + 0.9, 1, 0.1);
      g.fillStyle = 'rgba(35,25,66,0.5)';
      g.font = '700 0.2px Kanit, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(String(n), x + 0.06, y + 0.04);
      const sp = this.board.specials[n];
      if (sp) {
        const pop = this.pops.get(n) ?? 0;
        const pulse = 1 + Math.sin(this.time * 3 + n) * 0.06 + pop * 0.6;
        g.fillStyle = 'rgba(167,139,250,0.28)';
        g.beginPath();
        g.arc(x + 0.5, y + 0.55, 0.36 * pulse, 0, Math.PI * 2);
        g.fill();
        g.font = `${0.42 * pulse}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        // Emoji take the fill's transparency: draw them fully opaque.
        g.fillStyle = '#000';
        g.fillText(SPECIAL_ICON[sp], x + 0.5, y + 0.57);
      }
    }
    // Thin grid lines over the squares, then the frame's inner edge.
    g.strokeStyle = 'rgba(35,25,66,0.12)';
    g.lineWidth = 0.02;
    for (let i = 1; i < size; i++) {
      line(g, i, 0, i, size);
      line(g, 0, i, size, i);
    }
    g.restore();
    g.strokeStyle = 'rgba(35,25,66,0.5)';
    g.lineWidth = 0.04;
    g.beginPath();
    g.roundRect(0, 0, size, size, 0.18);
    g.stroke();
    // The start pad below the board: tokens wait here in a row.
    const padW = Math.min(size, 0.55 * this.colors.length + 1.6);
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 0.03;
    g.beginPath();
    g.roundRect(0, size + 0.25, padW, 0.62, 0.31);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = '700 0.24px Kanit, sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText('START', padW - 0.15, size + 0.57);
    const fin = center(size, this.board.last);
    g.font = `${0.5 + Math.sin(this.time * 4) * 0.04}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#000';
    g.fillText('🏁', fin.x, fin.y + 0.05);
  }

  private drawLadder(g: G, l: Link) {
    const size = this.board.size;
    const a = center(size, l.from);
    const b = center(size, l.to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = (-dy / len) * 0.17;
    const py = (dx / len) * 0.17;
    g.lineCap = 'round';
    // Shadow, rails, rungs.
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 0.1;
    for (const sgn of [-1, 1])
      line(g, a.x + px * sgn + 0.05, a.y + py * sgn + 0.06, b.x + px * sgn + 0.05, b.y + py * sgn + 0.06);
    const rungs = Math.max(2, Math.floor(len / 0.33));
    g.strokeStyle = '#b45309';
    g.lineWidth = 0.07;
    for (let i = 1; i < rungs; i++) {
      const k = i / rungs;
      const x = a.x + dx * k;
      const y = a.y + dy * k;
      line(g, x - px, y - py, x + px, y + py);
    }
    g.strokeStyle = '#78350f';
    g.lineWidth = 0.1;
    for (const sgn of [-1, 1]) line(g, a.x + px * sgn, a.y + py * sgn, b.x + px * sgn, b.y + py * sgn);
    g.strokeStyle = 'rgba(253,230,138,0.55)';
    g.lineWidth = 0.03;
    for (const sgn of [-1, 1])
      line(g, a.x + px * sgn - 0.02, a.y + py * sgn - 0.02, b.x + px * sgn - 0.02, b.y + py * sgn - 0.02);
    g.lineCap = 'butt';
  }

  private drawSnake(g: G, s: Link, i: number) {
    const size = this.board.size;
    const col = SNAKE_COLORS[i % SNAKE_COLORS.length]!;
    const N = 40;
    const pts: Pt[] = [];
    for (let j = 0; j <= N; j++) pts.push(snakeAt(size, s, j / N, 0.12, this.time * 3 + i));
    // Body from tail to head: circles that thicken towards the head, banded.
    for (let j = N; j >= 0; j--) {
      const k = j / N;
      const r = 0.07 + (1 - k) * 0.13;
      const p = pts[j]!;
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.arc(p.x + 0.04, p.y + 0.05, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = j % 6 < 3 ? col : shade(col, 0.75);
      g.beginPath();
      g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fill();
    }
    // Head.
    const h = pts[0]!;
    const n = pts[2]!;
    const ang = Math.atan2(h.y - n.y, h.x - n.x);
    const open = this.chomp.get(s.from) ?? 0;
    g.save();
    g.translate(h.x, h.y);
    g.rotate(ang);
    g.fillStyle = col;
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 0.025;
    g.beginPath();
    g.ellipse(0.05, 0, 0.27, 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (open > 0) {
      g.fillStyle = '#7f1d1d';
      g.beginPath();
      g.moveTo(0.06, 0);
      g.arc(0.06, 0, 0.22, -0.6 * open * 1.6, 0.6 * open * 1.6);
      g.closePath();
      g.fill();
    }
    for (const sy of [-1, 1]) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(0.1, sy * 0.1, 0.065, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111827';
      g.beginPath();
      g.arc(0.12, sy * 0.1, 0.035, 0, Math.PI * 2);
      g.fill();
    }
    // Flicking tongue.
    if (Math.sin(this.time * 7 + i) > 0.3) {
      g.strokeStyle = '#ef4444';
      g.lineWidth = 0.025;
      g.beginPath();
      g.moveTo(0.3, 0);
      g.lineTo(0.44, 0);
      g.lineTo(0.5, -0.05);
      g.moveTo(0.44, 0);
      g.lineTo(0.5, 0.05);
      g.stroke();
    }
    g.restore();
  }

  private drawTokens(g: G) {
    // Tokens sharing a spot spread out a little.
    const groups = new Map<string, number[]>();
    this.tokens.forEach((p, i) => {
      const key = `${Math.round(p.x * 4)},${Math.round(p.y * 4)}`;
      groups.set(key, [...(groups.get(key) ?? []), i]);
    });
    const order = this.tokens
      .map((_, i) => i)
      .sort((a, b) => (a === this.turn ? 1 : b === this.turn ? -1 : 0));
    for (const i of order) {
      const p = this.tokens[i]!;
      const key = `${Math.round(p.x * 4)},${Math.round(p.y * 4)}`;
      const grp = groups.get(key)!;
      const idx = grp.indexOf(i);
      const spread = grp.length > 1 ? 0.2 : 0;
      const a = (idx / grp.length) * Math.PI * 2;
      const moving = this.queue[0]?.who === i;
      const atStart = !moving && p.y > this.board.size + 0.3;
      const x = atStart ? 0.42 + idx * 0.55 : p.x + (moving ? 0 : Math.cos(a) * spread);
      const y =
        (atStart ? this.board.size + 0.56 : p.y + (moving ? 0 : Math.sin(a) * spread)) -
        (i === this.turn && !this.busy ? Math.abs(Math.sin(this.time * 4)) * 0.1 : 0);
      const r = 0.24;
      const c = this.colors[i]!;
      if (i === this.turn) {
        g.strokeStyle = c;
        g.globalAlpha = 0.5 + Math.sin(this.time * 5) * 0.3;
        g.lineWidth = 0.05;
        g.beginPath();
        g.arc(x, y, r + 0.12, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.ellipse(x + 0.03, y + r * 0.9, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
      g.fill();
      const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, c);
      grad.addColorStop(1, shade(c, 0.6));
      g.fillStyle = grad;
      g.strokeStyle = '#231942';
      g.lineWidth = 0.05;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = '700 0.24px Kanit, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.lineWidth = 0.05;
      g.strokeText(this.labels[i]!, x, y + 0.01);
      g.fillText(this.labels[i]!, x, y + 0.01);
      if (this.shields[i]) {
        g.strokeStyle = '#67e8f9';
        g.lineWidth = 0.04;
        g.beginPath();
        g.arc(x, y, r + 0.06, 0, Math.PI * 2);
        g.stroke();
      }
      if (this.trapped[i]) {
        g.font = '0.22px sans-serif';
        g.fillStyle = '#000';
        g.fillText('🪤', x + r, y - r);
      }
    }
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
      g.globalAlpha = Math.min(1, (p.life / p.max) * 1.5);
      g.fillStyle = p.color;
      if (p.kind === 'confetti') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        g.restore();
      } else if (p.kind === 'streak') {
        g.strokeStyle = p.color;
        g.lineWidth = p.size;
        line(g, p.x, p.y, p.x - 0.6, p.y);
      } else {
        g.beginPath();
        g.arc(p.x, p.y, p.kind === 'puff' ? p.size * (2 - p.life / p.max) : p.size, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    for (const w of this.words) {
      const f = 1 - w.life / w.max;
      const pop = f < 0.15 ? 0.6 + (f / 0.15) * 0.5 : 1.1 - Math.min(0.1, f);
      g.save();
      g.translate(w.x, w.y);
      g.scale(pop, pop);
      g.globalAlpha = Math.min(1, (w.life / w.max) * 2);
      g.font = `800 ${w.size}px Kanit, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = w.size * 0.22;
      g.strokeStyle = '#231942';
      g.strokeText(w.text, 0, 0);
      g.fillStyle = w.color;
      g.fillText(w.text, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  }
}

function line(g: G, x1: number, y1: number, x2: number, y2: number) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

/** A darker (or lighter, k > 1) version of a hex colour. */
function shade(hex: string, k = 0.93) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
