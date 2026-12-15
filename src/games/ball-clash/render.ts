import { IDLE_LOOK, drawBallArt } from './art';
import type { BallId } from './balls';
import {
  ARENA,
  TIME_LIMIT_S,
  JUMP_S,
  WAVE_CHARGE,
  WAVE_HALF_WIDTH,
  WEB_LEASH,
  MUSHROOM_R,
  STRIKE_R,
  AIM_S,
  CRACKER_R,
  SLIME_R,
  SNAKE_BODY_R,
  VORTEX_R,
  type Battle,
  type BattleEvent,
  type Fighter,
  type HazardKind,
} from './sim';

/** Each arena troublemaker's colour (flash, glow, words). */
export const HAZARD_COLOR: Record<HazardKind, string> = {
  vortex: '#a855f7',
  lightning: '#facc15',
  ice: '#7dd3fc',
  mushroom: '#f87171',
};
import { SIDE_COLORS, THEME } from './theme';

/**
 * Draws a battle on a canvas: the arena, aim arrows before launch, the balls with
 * their ability states, projectiles and spore patches, and the effects.
 *
 * Game-feel techniques used (all drawn here, no assets): hit-stop on heavy hits and
 * slow motion on the knockout, squash-and-stretch on impact, motion ghosts, impact
 * stars, screen shake and flashes, and a signature hit effect per ball (flames,
 * slashes, claw marks, glass shards, blood drops, ice shards, dust, digits…).
 * Purely cosmetic, so it uses Math.random.
 */
export { SIDE_COLORS };

type PKind =
  | 'dot'
  | 'spark'
  | 'shard'
  | 'smoke'
  | 'flame'
  | 'bubble'
  | 'glyph'
  | 'drop'
  | 'chip'
  | 'home'
  | 'sparkle'
  | 'glow';

/** Kinds drawn with additive blending, so overlapping light really glows. */
const ADDITIVE = new Set<PKind>(['spark', 'flame', 'sparkle', 'glow', 'home']);

interface Particle {
  kind: PKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  rot: number;
  vr: number;
  grow: number;
  glyph?: string;
  /** For 'home' particles: the side they fly to. */
  to?: 0 | 1;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  radius: number;
  color: string;
  width: number;
  hex?: boolean;
}

interface Floater {
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  text: string;
  color: string;
  size: number;
  box?: string;
  sub?: string;
}

interface Mark {
  kind: 'slash' | 'claw' | 'star' | 'crack' | 'arrow' | 'zap';
  /** Zap: where the bolt ends. */
  x2?: number;
  y2?: number;
  x: number;
  y: number;
  angle: number;
  size: number;
  color: string;
  life: number;
  max: number;
}

export interface AimState {
  angles: [number, number];
  ready: [boolean, boolean];
}

const PAD = 3;
const GHOSTS = 7;

function layout(w: number, h: number) {
  const k = Math.min((w - PAD * 2) / ARENA.W, (h - PAD * 2) / ARENA.H);
  return { k, ox: (w - ARENA.W * k) / 2, oy: (h - ARENA.H * k) / 2 };
}

/** Map a point on the canvas (CSS pixels) back to arena units, as draw() lays it out. */
export function toArena(px: number, py: number, w: number, h: number): { x: number; y: number } {
  const { k, ox, oy } = layout(w, h);
  return { x: (px - ox) / k, y: (py - oy) / k };
}

/** Straight path from a point along an angle, reflecting off the walls (for the aim preview). */
export function aimPath(
  x: number,
  y: number,
  a: number,
  r: number,
  length: number,
): { x: number; y: number }[] {
  const pts = [{ x, y }];
  let vx = Math.cos(a);
  let vy = Math.sin(a);
  let left = length;
  for (let bounce = 0; bounce < 3 && left > 0; bounce++) {
    const tx = vx > 0 ? (ARENA.W - r - x) / vx : vx < 0 ? (r - x) / vx : Infinity;
    const ty = vy > 0 ? (ARENA.H - r - y) / vy : vy < 0 ? (r - y) / vy : Infinity;
    const t = Math.min(tx, ty, left);
    x += vx * t;
    y += vy * t;
    left -= t;
    pts.push({ x, y });
    if (t === tx) vx = -vx;
    if (t === ty) vy = -vy;
  }
  return pts;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** A damage or heal number: whole numbers as they are, anything else to one decimal. */
const num = (n: number) => (Math.abs(n - Math.round(n)) < 0.05 ? `${Math.round(n)}` : n.toFixed(1));
const pick = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;

export class ArenaView {
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private floats: Floater[] = [];
  private marks: Mark[] = [];
  private shake = 0;
  private time = 0;
  private flashHit: [number, number] = [0, 0];
  private screen = { color: '#ffffff', alpha: 0 };
  private hitStop = 0;
  private slowMo = 0;
  /** Anime-style overlays: converging focus lines, and black-and-white impact frames. */
  private anime: {
    kind: 'focus' | 'impact' | 'word';
    x: number;
    y: number;
    life: number;
    max: number;
    seed: number;
    /** Word: the sound written on the page, manga style. */
    text?: string;
    color?: string;
  }[] = [];
  /** Short-lived strokes: a sword cut, a stretched arm, an energy wave. */
  private strokes: {
    kind: 'iai' | 'arm' | 'wave';
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    max: number;
  }[] = [];
  /** Sniper shots (a bright tracer) and portals opening, drawn for a moment. */
  private tracers: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    max: number;
    hit: boolean;
  }[] = [];
  private gates: { x: number; y: number; life: number; max: number; color: string }[] = [];
  /** Lightning bolts from the arena troublemaker, drawn for a moment as they land. */
  private zaps: { x: number; y: number; life: number; max: number; seed: number }[] = [];
  /** Fading copies of a ball left behind by a sidestep. */
  private afterimages: {
    id: BallId;
    x: number;
    y: number;
    r: number;
    facing: number;
    life: number;
    max: number;
  }[] = [];
  private squash: { amt: number; angle: number }[] = [
    { amt: 0, angle: 0 },
    { amt: 0, angle: 0 },
  ];
  private ghosts: { x: number; y: number }[][] = [[], []];
  private ghostTick = 0;
  /** Delayed HP for the white "damage trail" on the bars. */
  readonly trail: [number, number] = [0, 0];

  /** How fast the sim should run this frame (hit-stop freezes it, the knockout slows it). */
  timeScale(): number {
    if (this.hitStop > 0) return 0.04;
    if (this.slowMo > 0) return 0.3;
    return 1;
  }

  private p(o: Partial<Particle> & { x: number; y: number }) {
    const life = o.life ?? rnd(0.3, 0.6);
    this.parts.push({
      kind: 'dot',
      vx: 0,
      vy: 0,
      size: 1,
      color: '#fff',
      gravity: 0,
      drag: 3,
      rot: rnd(0, Math.PI * 2),
      vr: 0,
      grow: 0,
      max: life,
      ...o,
      life,
    });
  }

  private burst(x: number, y: number, n: number, speed: number, o: Partial<Particle>) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * rnd(0.35, 1);
      this.p({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vr: rnd(-12, 12), ...o });
    }
  }

  private float(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    extra: Partial<Floater> = {},
  ) {
    this.floats.push({ x, y, vy: -16, life: 1, max: 1, text, color, size, ...extra });
  }

  private impactStar(x: number, y: number, size: number, color: string) {
    this.marks.push({ kind: 'star', x, y, angle: rnd(0, Math.PI), size, color, life: 0.16, max: 0.16 });
  }

  /** A big word for a troublemaker showing up, in the middle of the arena. */
  announce(text: string, color: string) {
    this.word(ARENA.W / 2, ARENA.H / 2, text, color);
  }

  /** A short line of text floating up from a spot (e.g. what a mushroom gave). */
  label(x: number, y: number, text: string, color: string) {
    this.float(x, y - 8, text, color, 6.5);
  }

  /** A manga sound word slammed onto the arena. */
  private word(x: number, y: number, text: string, color: string) {
    this.anime.push({ kind: 'word', x, y, life: 0.75, max: 0.75, seed: Math.random() * 1000, text, color });
  }

  /** A soft bright bloom of light (drawn additively). */
  private flash(x: number, y: number, size: number, color: string, life = 0.25) {
    this.p({ kind: 'glow', x, y, size, color, life, drag: 0, grow: size * 1.5 });
  }

  /** Little four-point stars that twinkle as they drift. */
  private sparkles(x: number, y: number, n: number, color: string, spread = 50) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const v = rnd(0.3, 1) * spread;
      this.p({
        kind: 'sparkle',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: rnd(1.4, 2.6),
        color,
        life: rnd(0.5, 0.9),
        drag: 3,
        vr: rnd(-4, 4),
      });
    }
  }

  private squashOf(side: 0 | 1, angle: number, amt: number) {
    this.squash[side] = { amt: Math.max(this.squash[side]!.amt, amt), angle };
  }

  /** Each ball's own way of landing a hit. */
  private signatureHit(e: Extract<BattleEvent, { kind: 'hit' }>, b: Battle) {
    const foe = b.f[e.side];
    const by = e.by;
    const x = foe.x;
    const y = foe.y;
    const r = foe.r;
    switch (e.src) {
      case 'blade':
        this.marks.push({
          kind: 'slash',
          x,
          y,
          angle: rnd(-0.6, 0.6) + Math.PI / 4,
          size: r * 2.6,
          color: '#eaf6ff',
          life: 0.22,
          max: 0.22,
        });
        this.burst(x, y, 6, 70, { kind: 'spark', color: '#ffffff', size: 1, life: 0.25 });
        return;
      case 'bolt':
        this.marks.push({
          kind: 'arrow',
          x,
          y,
          angle: rnd(0, Math.PI * 2),
          size: r,
          color: '#ffd166',
          life: 0.45,
          max: 0.45,
        });
        this.burst(x, y, 7, 60, { kind: 'chip', color: '#a0522d', size: 1.2, gravity: 120, life: 0.5 });
        return;
      case 'clone':
        this.burst(x, y, 12, 80, {
          kind: 'shard',
          color: pick(['#e9f2ff', '#bcd0ee', '#ffffff']),
          size: 2,
          gravity: 60,
          life: 0.6,
        });
        return;
      case 'bubble':
        this.burst(x, y, 10, 50, { kind: 'drop', color: '#bdefff', size: 1.2, gravity: 140, life: 0.5 });
        return;
      case 'hook':
        this.burst(x, y, 8, 70, { kind: 'spark', color: '#ffd2a8', size: 1, life: 0.3 });
        return;
      case 'boomerang':
        this.burst(x, y, 7, 60, {
          kind: 'chip',
          color: pick(['#f59e0b', '#14b8a6']),
          size: 1.2,
          gravity: 90,
          life: 0.5,
        });
        return;
      case 'zap':
        this.burst(x, y, 10, 70, {
          kind: 'spark',
          color: pick(['#fde047', '#bfdbfe']),
          size: 0.9,
          life: 0.35,
        });
        return;
      case 'thorns':
        for (let i = 0; i < 6; i++) {
          const a = rnd(0, Math.PI * 2);
          this.p({
            kind: 'shard',
            x,
            y,
            vx: Math.cos(a) * 60,
            vy: Math.sin(a) * 60,
            size: 1.4,
            color: '#a3b13a',
            life: 0.4,
            rot: a,
          });
        }
        return;
      case 'laser':
      case 'meteor':
        return;
      case 'echo':
        this.rings.push({ x, y, life: 0.5, max: 0.5, radius: r * 2.6, color: '#fde047', width: 2 });
        this.rings.push({ x, y, life: 0.7, max: 0.7, radius: r * 3.6, color: '#fef08a', width: 1 });
        return;
      case 'iai':
      case 'punch':
      case 'wave':
        return;
      case 'counter':
        this.marks.push({
          kind: 'slash',
          x,
          y,
          angle: rnd(0, Math.PI),
          size: r * 2.6,
          color: '#f0abfc',
          life: 0.25,
          max: 0.25,
        });
        this.flash(x, y, 9, 'rgba(232,121,249,0.9)', 0.25);
        this.word(x + 8, y - 28, 'ฉัวะ!', '#f472b6');
        return;
      case 'tree':
        this.burst(x, y, 8, 55, {
          kind: 'chip',
          color: pick(['#65a30d', '#84cc16', '#a3e635']),
          size: 1.6,
          life: 0.6,
          gravity: 60,
        });
        return;
      case 'shock':
        this.rings.push({
          x: b.f[foe.side === 0 ? 1 : 0].x,
          y: b.f[foe.side === 0 ? 1 : 0].y,
          life: 0.6,
          max: 0.6,
          radius: 55,
          color: '#4ade80',
          width: 3,
          hex: true,
        });
        return;
      case 'slam':
        this.wallCrack(x, y, r);
        this.burst(x, y, 10, 50, {
          kind: 'smoke',
          color: 'rgba(200,190,230,0.5)',
          size: 3,
          grow: 8,
          life: 0.7,
          drag: 4,
        });
        return;
      default:
        break;
    }
    if (e.src !== 'bump' || !by) return;
    switch (by) {
      case 'shark':
        this.marks.push({
          kind: 'claw',
          x,
          y,
          angle: rnd(-0.5, 0.5),
          size: r * 1.6,
          color: '#f8fafc',
          life: 0.25,
          max: 0.25,
        });
        break;
      case 'raccoon':
        this.sparkles(x, y, 3, '#fbbf24', 40);
        break;
      case 'bell':
        this.rings.push({ x, y, life: 0.35, max: 0.35, radius: r * 2, color: '#fde047', width: 1.5 });
        break;
      case 'chili':
        this.burst(x, y, 10, 60, { kind: 'flame', color: '#ff7b2a', size: 2.2, life: 0.45, gravity: -60 });
        this.burst(x, y, 8, 90, { kind: 'spark', color: '#ffd166', size: 0.9, gravity: 80, life: 0.5 });
        break;
      case 'dagger':
        this.marks.push({
          kind: 'slash',
          x,
          y,
          angle: rnd(0, Math.PI),
          size: r * 2.4,
          color: '#ffffff',
          life: 0.2,
          max: 0.2,
        });
        break;
      case 'rocket':
        this.burst(x, y, 8, 50, {
          kind: 'smoke',
          color: 'rgba(230,220,255,0.55)',
          size: 2.5,
          grow: 9,
          life: 0.7,
          drag: 3,
        });
        break;
      case 'coconut':
        this.burst(x, y, 9, 70, {
          kind: 'chip',
          color: pick(['#8d5a3b', '#6b3f22']),
          size: 1.4,
          gravity: 140,
          life: 0.6,
        });
        break;
      case 'turtle':
        this.burst(x, y, 6, 50, { kind: 'chip', color: '#2a9d55', size: 1.3, gravity: 100, life: 0.5 });
        break;
      case 'brick':
        this.burst(x, y, 10, 45, {
          kind: 'smoke',
          color: 'rgba(210,180,160,0.55)',
          size: 3,
          grow: 10,
          life: 0.8,
          drag: 4,
        });
        this.burst(x, y, 8, 80, {
          kind: 'chip',
          color: pick(['#b5532c', '#d97a4f']),
          size: 1.8,
          gravity: 160,
          life: 0.7,
        });
        this.shake = Math.max(this.shake, 3);
        break;
      case 'math':
        for (let i = 0; i < 7; i++) {
          const a = rnd(0, Math.PI * 2);
          this.p({
            kind: 'glyph',
            glyph: pick(['1', '2', '3', '7', '9', '+', '×', '−', '=']),
            x,
            y,
            vx: Math.cos(a) * 50,
            vy: Math.sin(a) * 50,
            size: 4,
            color: pick(['#93c5fd', '#ffd166', '#ffffff']),
            life: 0.7,
            drag: 4,
          });
        }
        break;
      case 'mirror':
        this.burst(x, y, 6, 60, { kind: 'shard', color: '#dfe9fb', size: 1.6, gravity: 60, life: 0.5 });
        break;
      case 'blackhole':
        this.burst(x, y, 8, 40, { kind: 'dot', color: '#c4a7ff', size: 1, life: 0.5 });
        break;
      case 'bubble':
        this.burst(x, y, 6, 40, { kind: 'bubble', color: '#bdefff', size: 1.5, life: 0.6, gravity: -30 });
        break;
      case 'mosquito':
        break; // its blood drops come from the heal event
      case 'mushroom':
        this.burst(x, y, 6, 30, { kind: 'bubble', color: '#a3e635', size: 1.3, life: 0.7, gravity: -25 });
        break;
      case 'ice':
        this.burst(x, y, 8, 70, {
          kind: 'shard',
          color: pick(['#e0f7ff', '#a5e9ff']),
          size: 1.7,
          gravity: 80,
          life: 0.55,
        });
        this.burst(x, y, 4, 30, { kind: 'glyph', glyph: '❄', color: '#e0f7ff', size: 4, life: 0.7 });
        break;
      case 'gacha':
        this.burst(x, y, 10, 70, {
          kind: 'chip',
          color: pick(['#ff6fa5', '#ffd166', '#4ade80', '#60a5fa']),
          size: 1.3,
          gravity: 90,
          life: 0.7,
        });
        break;
      case 'cat':
        this.marks.push({
          kind: 'claw',
          x,
          y,
          angle: rnd(-0.5, 0.5),
          size: r * 1.8,
          color: '#ffffff',
          life: 0.35,
          max: 0.35,
        });
        break;
      case 'egg':
        this.rings.push({
          x,
          y: y + r * 0.8,
          life: 0.4,
          max: 0.4,
          radius: r * 2.2,
          color: 'rgba(255,255,255,0.6)',
          width: 1.5,
        });
        this.burst(x, y + r * 0.6, 6, 40, {
          kind: 'smoke',
          color: 'rgba(220,210,190,0.5)',
          size: 2,
          grow: 7,
          life: 0.6,
        });
        break;
    }
  }

  private wallCrack(x: number, y: number, r: number) {
    const cx = x < r + 1 ? 0 : x > ARENA.W - r - 1 ? ARENA.W : x;
    const cy = y < r + 1 ? 0 : y > ARENA.H - r - 1 ? ARENA.H : y;
    this.marks.push({
      kind: 'crack',
      x: cx,
      y: cy,
      angle: 0,
      size: 9,
      color: '#ffffff',
      life: 1.2,
      max: 1.2,
    });
  }

  feed(events: readonly BattleEvent[], b: Battle) {
    for (const e of events) {
      switch (e.kind) {
        case 'bump': {
          const p = Math.min(1, e.power / 120);
          this.impactStar(e.x, e.y, 6 + p * 10, '#fff6c2');
          this.burst(e.x, e.y, 4 + Math.round(p * 8), 50 + e.power * 0.5, {
            kind: 'spark',
            color: '#fff6c2',
            size: 0.9,
            life: 0.3,
          });
          this.flash(e.x, e.y, 5 + p * 7, 'rgba(255,240,200,0.9)', 0.18);
          if (p > 0.4) this.sparkles(e.x, e.y, 2 + Math.round(p * 3), '#fff6c2', 45);
          const [a, c] = b.f;
          const ang = Math.atan2(c.y - a.y, c.x - a.x);
          this.squashOf(0, ang, 0.18 + p * 0.25);
          this.squashOf(1, ang, 0.18 + p * 0.25);
          break;
        }
        case 'hit': {
          const f = b.f[e.side];
          this.signatureHit(e, b);
          if (e.dmg < 0.05) break;
          this.float(
            f.x + rnd(-4, 4),
            f.y - f.r - 3,
            num(e.dmg),
            e.big ? THEME.gold : '#ff5e7e',
            e.big ? 9.5 : 7,
          );
          this.flashHit[e.side] = 0.12;
          this.shake = Math.max(this.shake, e.big ? 2.8 : Math.min(1.6, e.dmg));
          if (e.big) this.hitStop = Math.max(this.hitStop, 0.07);
          break;
        }
        case 'crit':
          this.float(e.x, e.y - 19, 'CRIT!', THEME.gold, 6.5, { box: '#e11d48' });
          this.impactStar(e.x, e.y, 18, THEME.gold);
          this.flash(e.x, e.y, 12, 'rgba(255,209,102,0.9)', 0.25);
          this.sparkles(e.x, e.y, 6, THEME.gold, 70);
          this.hitStop = Math.max(this.hitStop, 0.09);
          break;
        case 'wall': {
          const f = b.f[e.side];
          if (e.power > 55) {
            this.burst(e.x, e.y, 5, 35, { kind: 'spark', color: '#9fdcff', size: 0.8, life: 0.25 });
            const ang = e.x <= f.r + 0.5 || e.x >= ARENA.W - f.r - 0.5 ? 0 : Math.PI / 2;
            this.squashOf(e.side, ang, Math.min(0.3, e.power / 300));
          }
          break;
        }
        case 'explode':
          this.flash(e.x, e.y, 10, 'rgba(255,255,255,1)', 0.15);
          this.flash(e.x, e.y, 18, 'rgba(255,140,40,0.9)', 0.45);
          this.sparkles(e.x, e.y, 8, '#ffd166', 90);
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 36, color: '#ffb347', width: 4 });
          this.p({
            kind: 'smoke',
            x: e.x,
            y: e.y,
            size: 6,
            grow: 40,
            color: 'rgba(255,170,60,0.85)',
            life: 0.35,
            drag: 0,
          });
          this.burst(e.x, e.y, 14, 40, {
            kind: 'smoke',
            color: 'rgba(90,70,90,0.55)',
            size: 3,
            grow: 12,
            life: 1,
            drag: 2.5,
            gravity: -15,
          });
          this.burst(e.x, e.y, 22, 140, { kind: 'flame', color: '#ff6a2a', size: 2.2, life: 0.5 });
          this.burst(e.x, e.y, 16, 120, {
            kind: 'spark',
            color: THEME.gold,
            size: 1,
            gravity: 120,
            life: 0.8,
          });
          this.screen = { color: '#ffb347', alpha: 0.35 };
          this.shake = 4.5;
          this.hitStop = Math.max(this.hitStop, 0.12);
          break;
        case 'heal': {
          const f = b.f[e.side];
          if (f.def.id === 'mosquito') {
            const foe = b.f[e.side === 0 ? 1 : 0];
            for (let i = 0; i < 6; i++)
              this.p({
                kind: 'home',
                to: e.side,
                x: foe.x + rnd(-3, 3),
                y: foe.y + rnd(-3, 3),
                vx: rnd(-40, 40),
                vy: rnd(-40, 40),
                size: 1.3,
                color: '#e11d48',
                life: 0.8,
                drag: 1,
              });
          } else {
            for (let i = 0; i < 6; i++)
              this.p({
                kind: 'glyph',
                glyph: '+',
                x: e.x + rnd(-6, 6),
                y: e.y + rnd(-4, 4),
                vy: -25,
                size: 4.5,
                color: '#4ade80',
                life: 0.8,
                drag: 1,
              });
          }
          this.sparkles(e.x, e.y, 4, '#86efac', 30);
          this.float(e.x, e.y - 15, `+${num(e.amount)}`, '#4ade80', 6.5);
          break;
        }
        case 'shell-break':
          for (const dir of [-1, 1])
            this.p({
              kind: 'shard',
              x: e.x + dir * 3,
              y: e.y,
              vx: dir * 60,
              vy: -50,
              gravity: 200,
              size: 5,
              color: '#6b3f22',
              vr: dir * 10,
              life: 0.9,
              drag: 1,
            });
          this.burst(e.x, e.y, 16, 80, {
            kind: 'drop',
            color: '#f1f5f9',
            size: 1.3,
            gravity: 180,
            life: 0.7,
          });
          this.float(e.x, e.y - 20, 'เปลือกแตก!', '#ffffff', 6.5);
          this.hitStop = Math.max(this.hitStop, 0.08);
          break;
        case 'hide':
          this.rings.push({
            x: b.f[e.side].x,
            y: b.f[e.side].y,
            life: 0.4,
            max: 0.4,
            radius: 16,
            color: '#86efac',
            width: 2,
            hex: true,
          });
          break;
        case 'shockwave':
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.6,
            max: 0.6,
            radius: 54,
            color: '#4ade80',
            width: 3.5,
            hex: true,
          });
          this.rings.push({ x: e.x, y: e.y, life: 0.45, max: 0.45, radius: 36, color: '#bbf7d0', width: 2 });
          this.burst(e.x, e.y, 12, 70, {
            kind: 'smoke',
            color: 'rgba(200,255,220,0.35)',
            size: 2.5,
            grow: 8,
            life: 0.6,
          });
          if (e.dmg > 0) {
            this.shake = 3.5;
            this.hitStop = Math.max(this.hitStop, 0.08);
          }
          break;
        case 'dash':
          this.rings.push({
            x: b.f[e.side].x,
            y: b.f[e.side].y,
            life: 0.3,
            max: 0.3,
            radius: 14,
            color: '#c4b5fd',
            width: 2,
          });
          break;
        case 'stun':
          this.float(e.x, e.y - 18, 'มึน!', THEME.gold, 7);
          this.wallCrack(e.x, e.y, b.f[e.side].r);
          this.shake = 2.4;
          break;
        case 'freeze':
          this.burst(e.x, e.y, 16, 75, {
            kind: 'shard',
            color: pick(['#e0f7ff', '#a5e9ff', '#ffffff']),
            size: 1.8,
            life: 0.7,
            gravity: 40,
          });
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 22, color: '#bae6fd', width: 2.5 });
          this.float(e.x, e.y - 20, 'แข็ง!', '#e0f7ff', 7);
          this.screen = { color: '#bae6fd', alpha: 0.18 };
          break;
        case 'math':
          this.floats.push({
            x: e.x,
            y: e.y,
            vy: -12,
            life: 1.3,
            max: 1.3,
            text: e.text,
            color: '#ffffff',
            size: 6,
            box: '#1d4ed8',
            sub: e.dmg > 0 ? undefined : 'วืด!',
          });
          break;
        case 'cast': {
          const f = b.f[e.side];
          if (e.what === 'clone')
            this.burst(f.x, f.y, 8, 40, { kind: 'spark', color: '#e9f2ff', size: 0.9, life: 0.4 });
          if (e.what === 'bolt')
            this.burst(f.x, f.y, 4, 30, {
              kind: 'smoke',
              color: 'rgba(255,255,255,0.4)',
              size: 1.5,
              grow: 5,
              life: 0.4,
            });
          break;
        }
        case 'yank':
          this.float(e.x, e.y - 18, 'กระชาก!', '#ffd2a8', 6.5);
          this.burst(e.x, e.y, 8, 60, { kind: 'spark', color: '#ffd2a8', size: 1, life: 0.3 });
          break;
        case 'slam':
          this.float(e.x, e.y - 18, 'ชนกำแพง!', THEME.gold, 6.5);
          this.shake = 3;
          break;
        case 'pop':
          if (e.what === 'quill' || e.what === 'seed')
            this.burst(e.x, e.y, 4, 40, {
              kind: 'chip',
              color: e.what === 'quill' ? '#78350f' : '#1f2937',
              size: 0.9,
              gravity: 80,
              life: 0.35,
            });
          else if (e.what === 'bubble')
            this.burst(e.x, e.y, 8, 40, {
              kind: 'drop',
              color: '#bdefff',
              size: 1,
              gravity: 120,
              life: 0.45,
            });
          else if (e.what === 'clone')
            this.burst(e.x, e.y, 10, 60, {
              kind: 'shard',
              color: '#dfe9fb',
              size: 1.6,
              gravity: 60,
              life: 0.5,
            });
          break;
        case 'trap':
          this.float(e.x, e.y - 18, 'ติดฟอง!', '#bdefff', 6.5);
          break;
        case 'blade':
          break;
        case 'gacha': {
          const f = b.f[e.side];
          const label: Record<string, string> = {
            dash: 'พุ่ง!',
            heal: 'ฟื้น!',
            freeze: 'แช่แข็ง!',
            bolt: 'ยิงศร!',
            blast: 'ตูม!',
          };
          this.floats.push({
            x: f.x,
            y: f.y - 19,
            vy: -10,
            life: 1.1,
            max: 1.1,
            text: label[e.roll]!,
            color: '#ffffff',
            size: 6,
            box: '#db2777',
            sub: '🎰',
          });
          this.burst(f.x, f.y - 8, 12, 60, {
            kind: 'chip',
            color: pick(['#ff6fa5', '#ffd166', '#4ade80', '#60a5fa']),
            size: 1.2,
            gravity: 100,
            life: 0.8,
          });
          break;
        }
        case 'hatch':
          for (let i = 0; i < 8; i++)
            this.p({
              kind: 'shard',
              x: e.x,
              y: e.y,
              vx: rnd(-70, 70),
              vy: rnd(-90, -20),
              gravity: 220,
              size: rnd(2.5, 4),
              color: '#f6ecd3',
              vr: rnd(-12, 12),
              life: 0.9,
              drag: 1,
            });
          this.rings.push({ x: e.x, y: e.y, life: 0.7, max: 0.7, radius: 40, color: '#4ade80', width: 4 });
          this.float(e.x, e.y - 22, 'ฟักแล้ว! 🦖', '#4ade80', 8);
          this.shake = 4;
          this.hitStop = Math.max(this.hitStop, 0.1);
          break;
        case 'revive':
          this.rings.push({ x: e.x, y: e.y, life: 0.8, max: 0.8, radius: 28, color: THEME.gold, width: 3 });
          for (let i = 0; i < 6; i++)
            this.p({
              kind: 'glyph',
              glyph: '🐾',
              x: e.x + rnd(-8, 8),
              y: e.y + rnd(-4, 4),
              vy: -22,
              size: 4.5,
              color: '#fff',
              life: 1,
              drag: 1,
            });
          this.float(e.x, e.y - 22, `ฟื้นคืนชีพ! (${e.lives})`, THEME.gold, 6.5);
          this.screen = { color: '#fff3c4', alpha: 0.25 };
          break;
        case 'cheer':
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.45,
            max: 0.45,
            radius: 10,
            color: SIDE_COLORS[e.side],
            width: 2,
          });
          break;
        case 'zap':
          this.marks.push({
            kind: 'zap',
            x: e.x1,
            y: e.y1,
            x2: e.x2,
            y2: e.y2,
            angle: 0,
            size: 1,
            color: '#fde047',
            life: 0.25,
            max: 0.25,
          });
          this.screen = { color: '#bfdbfe', alpha: 0.22 };
          this.hitStop = Math.max(this.hitStop, 0.06);
          break;
        case 'polarity': {
          const f = b.f[e.side];
          this.rings.push({
            x: f.x,
            y: f.y,
            life: 0.5,
            max: 0.5,
            radius: 30,
            color: e.polarity === 'pull' ? '#60a5fa' : '#f87171',
            width: 2,
          });
          this.float(
            f.x,
            f.y - 18,
            e.polarity === 'pull' ? 'ดูด!' : 'ผลัก!',
            e.polarity === 'pull' ? '#93c5fd' : '#fca5a5',
            6,
          );
          break;
        }
        case 'phase': {
          const f = b.f[e.side];
          this.burst(f.x, f.y, 10, 30, {
            kind: 'smoke',
            color: 'rgba(221,214,254,0.45)',
            size: 2,
            grow: 7,
            life: 0.7,
            gravity: -20,
          });
          this.float(f.x, f.y - 18, 'ทะลุ!', '#ddd6fe', 6);
          break;
        }
        case 'poison':
          this.burst(e.x, e.y, 5, 30, {
            kind: 'bubble',
            color: '#c084fc',
            size: 1.3,
            life: 0.6,
            gravity: -25,
          });
          break;
        case 'laser': {
          const f = b.f[e.side];
          this.flash(f.x, f.y, 10, 'rgba(255,80,80,0.9)', 0.3);
          break;
        }
        case 'spin': {
          const f = b.f[e.side];
          this.rings.push({ x: f.x, y: f.y, life: 0.4, max: 0.4, radius: 20, color: '#e2e8f0', width: 2 });
          this.burst(f.x, f.y, 8, 40, {
            kind: 'smoke',
            color: 'rgba(226,232,240,0.4)',
            size: 2,
            grow: 6,
            life: 0.5,
          });
          break;
        }
        case 'rewind':
          this.rings.push({ x: e.x, y: e.y, life: 0.7, max: 0.7, radius: 26, color: '#93c5fd', width: 2.5 });
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            this.p({
              kind: 'home',
              to: e.side,
              x: e.x + Math.cos(a) * 26,
              y: e.y + Math.sin(a) * 26,
              vx: -Math.sin(a) * 60,
              vy: Math.cos(a) * 60,
              size: 1.2,
              color: '#bfdbfe',
              life: 0.9,
              drag: 0.5,
            });
          }
          this.float(e.x, e.y - 20, `⏪ +${num(e.amount)}`, '#bfdbfe', 6.5);
          this.screen = { color: '#bfdbfe', alpha: 0.15 };
          break;
        case 'meteor':
          this.flash(e.x, e.y, 10, 'rgba(255,255,255,1)', 0.15);
          this.flash(e.x, e.y, 20, 'rgba(129,140,248,0.9)', 0.4);
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 24, color: '#a5b4fc', width: 3 });
          this.burst(e.x, e.y, 14, 90, { kind: 'flame', color: '#818cf8', size: 2, life: 0.5 });
          this.burst(e.x, e.y, 10, 70, {
            kind: 'chip',
            color: pick(['#4c1d95', '#1e1b4b', '#a5b4fc']),
            size: 1.5,
            gravity: 140,
            life: 0.7,
          });
          this.sparkles(e.x, e.y, 6, '#fde047', 70);
          this.wallCrack(e.x, e.y, 0);
          this.shake = Math.max(this.shake, 3);
          break;
        case 'puff': {
          const f = b.f[e.side];
          this.rings.push({
            x: f.x,
            y: f.y,
            life: 0.35,
            max: 0.35,
            radius: 22,
            color: '#fde68a',
            width: 2.5,
          });
          this.burst(f.x, f.y, 8, 40, {
            kind: 'bubble',
            color: '#bae6fd',
            size: 1.4,
            life: 0.6,
            gravity: -25,
          });
          break;
        }
        case 'swish':
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.3,
            max: 0.3,
            radius: 8 + e.stacks * 2,
            color: '#fb923c',
            width: 1.5,
          });
          this.sparkles(e.x, e.y, e.stacks, '#fdba74', 35);
          break;
        case 'mask': {
          const foe = b.f[e.side === 0 ? 1 : 0];
          this.screen = { color: '#a855f7', alpha: 0.25 };
          for (const f of [b.f[e.side], foe]) {
            this.flash(f.x, f.y, 14, 'rgba(192,132,252,0.9)', 0.4);
            this.rings.push({
              x: f.x,
              y: f.y,
              life: 0.6,
              max: 0.6,
              radius: 26,
              color: '#c084fc',
              width: 2.5,
            });
          }
          this.sparkles(e.x, e.y, 8, '#fde68a', 60);
          this.float(e.x, e.y - 22, '🎭 สลับเลือด!', '#e9d5ff', 7.5);
          this.hitStop = Math.max(this.hitStop, 0.12);
          break;
        }
        case 'swap':
          for (const [x, y] of [
            [e.x1, e.y1],
            [e.x2, e.y2],
          ] as const) {
            this.flash(x, y, 12, 'rgba(129,140,248,0.9)', 0.35);
            this.burst(x, y, 8, 35, {
              kind: 'smoke',
              color: 'rgba(196,181,253,0.55)',
              size: 2.5,
              grow: 7,
              life: 0.6,
            });
            this.sparkles(x, y, 4, '#fde68a', 40);
          }
          this.float(e.x2, e.y2 - 20, 'สลับที่!', '#c7d2fe', 6.5);
          break;
        case 'backstab':
          this.float(e.x, e.y - 20, 'ลอบกัด ×2!', '#f8fafc', 7, { box: '#334155' });
          this.flash(e.x, e.y, 10, 'rgba(226,232,240,0.9)', 0.25);
          this.shake = Math.max(this.shake, 2.5);
          break;
        case 'steal':
          for (let i = 0; i < 5; i++)
            this.p({
              kind: 'home',
              to: e.side,
              x: e.x + rnd(-5, 5),
              y: e.y + rnd(-5, 5),
              vx: rnd(-40, 40),
              vy: rnd(-40, 40),
              size: 1.3,
              color: '#fbbf24',
              life: 0.8,
              drag: 0.5,
            });
          this.float(e.x, e.y - 18, `ขโมย! ${e.stacks}/5`, '#fde68a', 6);
          break;
        case 'echo':
          this.float(e.x, e.y - 18, '🔔 ก้อง!', '#fef08a', 6);
          break;
        case 'beat': {
          const f = b.f[e.side];
          this.rings.push({
            x: f.x,
            y: f.y,
            life: 0.3,
            max: 0.3,
            radius: f.r + 6,
            color: '#f87171',
            width: 1.5,
          });
          this.float(f.x + rnd(-6, 6), f.y - 16, '♪'.repeat(e.beats), '#fecaca', 5.5);
          break;
        }
        case 'foresee': {
          // The eye opens: a glint, focus lines rushing in, and the screen dims for a beat.
          const f = b.f[e.side];
          this.anime.push({
            kind: 'focus',
            x: f.x,
            y: f.y,
            life: 0.45,
            max: 0.45,
            seed: Math.random() * 1000,
          });
          this.impactStar(f.x, f.y, 14, '#ffffff');
          this.flash(f.x, f.y, 8, 'rgba(240,171,252,1)', 0.3);
          this.screen = { color: '#1e0b3a', alpha: 0.35 };
          this.word(f.x, f.y - 22, 'กิ้ง!', '#c084fc');
          break;
        }
        case 'stance': {
          const f = b.f[e.side];
          this.impactStar(f.x - f.r * 0.6, f.y - f.r * 0.6, 8, '#ffffff');
          break;
        }
        case 'iai': {
          // One cut: the line across the screen, a quick impact frame and the word.
          const dx = e.x2 - e.x1;
          const dy = e.y2 - e.y1;
          const d = Math.hypot(dx, dy) || 1;
          this.strokes.push({
            kind: 'iai',
            x1: e.x1 - (dx / d) * 30,
            y1: e.y1 - (dy / d) * 30,
            x2: e.x2 + (dx / d) * 30,
            y2: e.y2 + (dy / d) * 30,
            life: 0.35,
            max: 0.35,
          });
          const mx = (e.x1 + e.x2) / 2;
          const my = (e.y1 + e.y2) / 2;
          this.anime.push({
            kind: 'impact',
            x: mx,
            y: my,
            life: 0.22,
            max: 0.22,
            seed: Math.random() * 1000,
          });
          this.word(mx, my - 20, 'ฉับ!!', '#f87171');
          this.sparkles(mx, my, 6, '#ffffff', 70);
          this.slowMo = Math.max(this.slowMo, 0.25);
          this.shake = Math.max(this.shake, 3);
          break;
        }
        case 'punch':
          this.strokes.push({ kind: 'arm', x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, life: 0.28, max: 0.28 });
          this.impactStar(e.x2, e.y2, 12, '#fde047');
          this.word(e.x2, e.y2 - 18, 'ผัวะ!', '#fb923c');
          this.shake = Math.max(this.shake, 2.5);
          break;
        case 'charge': {
          const f = b.f[e.side];
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            this.p({
              kind: 'home',
              to: e.side,
              x: f.x + Math.cos(a) * 30,
              y: f.y + Math.sin(a) * 30,
              vx: -Math.sin(a) * 30,
              vy: Math.cos(a) * 30,
              size: 1.2,
              color: '#a5f3fc',
              life: 1.2,
              drag: 0.5,
            });
          }
          this.anime.push({ kind: 'focus', x: f.x, y: f.y, life: 1.1, max: 1.1, seed: Math.random() * 1000 });
          this.word(f.x, f.y - 20, 'ฮึ่บ...', '#67e8f9');
          break;
        }
        case 'wave': {
          this.strokes.push({
            kind: 'wave',
            x1: e.x,
            y1: e.y,
            x2: e.x + Math.cos(e.angle) * 220,
            y2: e.y + Math.sin(e.angle) * 220,
            life: 0.55,
            max: 0.55,
          });
          this.screen = { color: '#e0f2fe', alpha: 0.45 };
          this.shake = Math.max(this.shake, 5);
          if (e.hit) {
            const foe = b.f[e.side === 0 ? 1 : 0];
            this.anime.push({
              kind: 'impact',
              x: foe.x,
              y: foe.y,
              life: 0.3,
              max: 0.3,
              seed: Math.random() * 1000,
            });
            this.word(foe.x, foe.y - 20, 'ตูม!!', '#38bdf8');
          } else this.word(e.x, e.y - 20, 'ฟิ้ว—', '#7dd3fc');
          break;
        }
        case 'barrier': {
          const f = b.f[e.side];
          this.rings.push({
            x: f.x,
            y: f.y,
            life: 0.4,
            max: 0.4,
            radius: f.r + 10,
            color: '#67e8f9',
            width: 2,
            hex: true,
          });
          break;
        }
        case 'web':
          this.rings.push({ x: e.x, y: e.y, life: 0.4, max: 0.4, radius: 16, color: '#e5e7eb', width: 1.5 });
          this.word(e.x, e.y - 18, 'ติดใย!', '#e5e7eb');
          break;
        case 'web-snap':
          this.burst(e.x, e.y, 10, 60, { kind: 'spark', color: '#f3f4f6', size: 0.8, life: 0.35 });
          this.word(e.x, e.y - 18, 'ผึง!', '#d1d5db');
          break;
        case 'ink': {
          // A big inky splash that clings to the victim.
          for (let i = 0; i < 14; i++) {
            const a = rnd(0, Math.PI * 2);
            this.p({
              kind: 'smoke',
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * rnd(10, 45),
              vy: Math.sin(a) * rnd(10, 45),
              size: rnd(2.5, 4.5),
              grow: 5,
              color: 'rgba(30,10,50,0.75)',
              life: rnd(0.6, 1.1),
              drag: 3,
            });
          }
          this.anime.push({
            kind: 'impact',
            x: e.x,
            y: e.y,
            life: 0.2,
            max: 0.2,
            seed: Math.random() * 1000,
          });
          this.word(e.x, e.y - 20, 'ปึ้ก! ใบ้!', '#c084fc');
          break;
        }
        case 'jump': {
          const f = b.f[e.side];
          this.burst(f.x, f.y + f.r * 0.8, 8, 45, {
            kind: 'smoke',
            color: 'rgba(253,186,116,0.5)',
            size: 2.4,
            grow: 6,
            life: 0.5,
          });
          this.word(f.x, f.y - 20, 'ฮึบ!', '#fdba74');
          break;
        }
        case 'stomp':
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 22, color: '#fdba74', width: 3 });
          this.burst(e.x, e.y, 12, 70, {
            kind: 'chip',
            color: pick(['#a16207', '#78350f', '#fdba74']),
            size: 1.5,
            gravity: 140,
            life: 0.6,
          });
          this.shake = Math.max(this.shake, 5);
          if (e.hit) {
            this.anime.push({
              kind: 'impact',
              x: e.x,
              y: e.y,
              life: 0.28,
              max: 0.28,
              seed: Math.random() * 1000,
            });
            this.word(e.x, e.y - 22, 'ตึ้ง!!', '#fb923c');
          } else this.word(e.x, e.y - 22, 'ตุบ', '#fdba74');
          break;
        case 'reflect':
          this.flash(e.x, e.y, 7, 'rgba(165,243,252,0.95)', 0.2);
          this.burst(e.x, e.y, 6, 60, { kind: 'spark', color: '#a5f3fc', size: 0.9, life: 0.3 });
          this.word(e.x, e.y - 14, 'กิ๊ง!', '#22d3ee');
          break;
        case 'dodge': {
          // Impact frame, a trail of afterimages and a beat of slow motion, like a sidestep in anime.
          const f = b.f[e.side];
          const sp = Math.hypot(f.vx, f.vy) || 1;
          for (let i = 1; i <= 4; i++)
            this.afterimages.push({
              id: f.def.id,
              x: e.x - (f.vx / sp) * i * 5 + (f.vy / sp) * i * 2.5,
              y: e.y - (f.vy / sp) * i * 5 - (f.vx / sp) * i * 2.5,
              r: f.r,
              facing: Math.atan2(f.vy, f.vx),
              life: 0.25 + i * 0.07,
              max: 0.25 + i * 0.07,
            });
          this.anime.push({
            kind: 'impact',
            x: e.x,
            y: e.y,
            life: 0.32,
            max: 0.32,
            seed: Math.random() * 1000,
          });
          this.slowMo = Math.max(this.slowMo, 0.35);
          this.shake = Math.max(this.shake, 3);
          this.sparkles(e.x, e.y, 5, '#f5d0fe', 50);
          this.word(e.x, e.y - 18, 'ฟึ่บ!!', '#a78bfa');
          break;
        }
        case 'grow':
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 14, color: '#a3e635', width: 2 });
          this.burst(e.x, e.y, 10, 40, {
            kind: 'chip',
            color: pick(['#65a30d', '#84cc16', '#a16207']),
            size: 1.4,
            life: 0.6,
            gravity: 50,
          });
          this.sparkles(e.x, e.y, 3, '#d9f99d', 30);
          break;
        case 'tree-hit':
          this.burst(e.x, e.y, 5, 40, {
            kind: 'chip',
            color: pick(['#65a30d', '#84cc16']),
            size: 1.3,
            life: 0.5,
            gravity: 60,
          });
          if (b.f[e.side].def.id === 'sprout') this.flash(e.x, e.y, 7, 'rgba(190,242,100,0.9)', 0.25);
          break;
        case 'timeup': {
          const f = b.f[e.side];
          this.screen = { color: '#ffffff', alpha: 0.4 };
          this.word(ARENA.W / 2, ARENA.H / 2 - 20, 'หมดเวลา!', '#fde047');
          this.sparkles(f.x, f.y, 12, '#fde047', 70);
          this.rings.push({ x: f.x, y: f.y, life: 0.8, max: 0.8, radius: 36, color: '#fde047', width: 3 });
          break;
        }
        case 'dice': {
          const f = b.f[e.side];
          const c = e.face === 1 ? '#ef4444' : e.face >= 5 ? '#fde047' : '#ffffff';
          this.float(f.x, f.y - f.r - 6, `🎲 ${e.face}`, c, e.face >= 5 ? 8 : 6.5);
          this.sparkles(f.x, f.y, e.face >= 5 ? 8 : 3, c, 40);
          if (e.face === 6) this.word(f.x, f.y - 22, 'หก!!', '#fde047');
          break;
        }
        case 'dice-hit':
          if (e.face === 1) {
            const f = b.f[e.side];
            this.burst(f.x, f.y, 8, 50, {
              kind: 'smoke',
              color: 'rgba(120,120,140,0.6)',
              size: 2,
              grow: 4,
              life: 0.5,
            });
            this.word(f.x, f.y - 20, 'ซวย!', '#f87171');
          } else {
            this.impactStar(e.x, e.y, 6 + e.face * 2.5, '#fde047');
            this.sparkles(e.x, e.y, e.face, '#fde047', 60);
            if (e.face >= 5) this.word(e.x, e.y - 20, `x${e.face}!`, '#fde047');
          }
          break;
        case 'flip':
          if (e.heads) {
            this.float(e.x, e.y, '👑 หัว!', '#fde047', 6.5);
            this.sparkles(e.x, e.y + 6, 6, '#fde047', 50);
            this.flash(e.x, e.y + 6, 10, 'rgba(253,224,71,0.9)', 0.25);
          } else this.float(e.x, e.y, '🌙 ก้อย', '#cbd5e1', 6);
          for (let i = 0; i < 3; i++)
            this.p({
              kind: 'sparkle',
              x: e.x,
              y: e.y + 4,
              vx: rnd(-20, 20),
              vy: rnd(-60, -30),
              gravity: 120,
              size: 1.4,
              color: '#facc15',
              life: 0.6,
            });
          break;
        case 'aim': {
          const f = b.f[e.side];
          this.word(f.x, f.y - 20, 'เล็ง…', '#f87171');
          break;
        }
        case 'snipe':
          this.tracers.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, life: 0.35, max: 0.35, hit: e.hit });
          this.flash(e.x1, e.y1, 10, 'rgba(255,240,200,1)', 0.15);
          this.burst(e.x1, e.y1, 6, 50, {
            kind: 'smoke',
            color: 'rgba(200,200,210,0.5)',
            size: 1.6,
            grow: 4,
            life: 0.5,
          });
          if (e.hit) {
            this.flash(e.x2, e.y2, 16, 'rgba(255,80,80,0.95)', 0.3);
            this.burst(e.x2, e.y2, 14, 110, { kind: 'spark', color: '#fecaca', size: 1, life: 0.4 });
            this.anime.push({
              kind: 'impact',
              x: e.x2,
              y: e.y2,
              life: 0.25,
              max: 0.25,
              seed: Math.random() * 1000,
            });
            this.word(e.x2, e.y2 - 20, 'เป้ง!!', '#f87171');
            this.hitStop = Math.max(this.hitStop, 0.1);
          } else {
            this.burst(e.x2, e.y2, 6, 50, {
              kind: 'chip',
              color: '#94a3b8',
              size: 1,
              gravity: 100,
              life: 0.4,
            });
            this.word(e.x2, e.y2 - 14, 'วืด', '#cbd5e1');
          }
          break;
        case 'quills':
          this.rings.push({ x: e.x, y: e.y, life: 0.35, max: 0.35, radius: 22, color: '#fbbf24', width: 2 });
          this.word(e.x, e.y - 20, 'ฟึ่บ!', '#fbbf24');
          break;
        case 'tail-bite':
          this.burst(e.x, e.y, 8, 50, { kind: 'spark', color: '#86efac', size: 0.9, life: 0.35 });
          this.flash(e.x, e.y, 9, 'rgba(134,239,172,0.85)', 0.2);
          this.word(e.x, e.y - 16, 'ฉก!', '#4ade80');
          break;
        case 'cracker-drop':
          this.burst(e.x, e.y, 3, 20, { kind: 'spark', color: '#fde047', size: 0.8, life: 0.3 });
          break;
        case 'cracker':
          this.flash(e.x, e.y, 12, 'rgba(255,255,255,1)', 0.12);
          this.flash(e.x, e.y, 20, 'rgba(251,146,60,0.85)', 0.3);
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.4,
            max: 0.4,
            radius: CRACKER_R * 1.8,
            color: '#fb923c',
            width: 2.5,
          });
          this.burst(e.x, e.y, 14, 100, {
            kind: 'spark',
            color: pick(['#fde047', '#f87171', '#fb923c']),
            size: 1,
            life: 0.4,
          });
          this.burst(e.x, e.y, 8, 60, {
            kind: 'chip',
            color: pick(['#dc2626', '#facc15']),
            size: 1.3,
            gravity: 120,
            life: 0.7,
          });
          this.burst(e.x, e.y, 4, 30, {
            kind: 'smoke',
            color: 'rgba(120,113,108,0.55)',
            size: 2.5,
            grow: 5,
            life: 0.8,
            drag: 2,
          });
          this.word(e.x, e.y - 16, e.hit ? 'ปัง!!' : 'ปุ!', e.hit ? '#fb923c' : '#fdba74');
          break;
        case 'split':
          this.flash(e.x, e.y, 22, 'rgba(248,113,113,0.95)', 0.35);
          this.rings.push({ x: e.x, y: e.y, life: 0.5, max: 0.5, radius: 40, color: '#f87171', width: 3 });
          this.burst(e.x, e.y, 18, 120, {
            kind: 'drop',
            color: pick(['#ef4444', '#fca5a5']),
            size: 1.6,
            gravity: 140,
            life: 0.7,
          });
          this.burst(e.x, e.y, 10, 90, {
            kind: 'chip',
            color: pick(['#16a34a', '#14532d']),
            size: 2,
            gravity: 160,
            life: 0.8,
          });
          this.anime.push({
            kind: 'impact',
            x: e.x,
            y: e.y,
            life: 0.3,
            max: 0.3,
            seed: Math.random() * 1000,
          });
          this.word(e.x, e.y - 22, 'โพละ!!', '#f87171');
          break;
        case 'shell-block':
          this.sparkles(e.x, e.y, 3, '#fde68a', 30);
          this.float(e.x, e.y - 14, '🐚 กันได้', '#fde68a', 5.5);
          break;
        case 'curse':
          this.flash(e.x, e.y, 10, 'rgba(168,85,247,0.85)', 0.25);
          this.burst(e.x, e.y, 5, 40, {
            kind: 'smoke',
            color: 'rgba(88,28,135,0.6)',
            size: 2,
            grow: 4,
            life: 0.6,
            drag: 2,
          });
          if (e.dmg >= 2) this.float(e.x, e.y - 16, `📌 -${num(e.dmg)}`, '#c084fc', 6);
          break;
        case 'portal':
          for (const [x, y] of [
            [e.x1, e.y1],
            [e.x2, e.y2],
          ] as const) {
            this.gates.push({ x, y, life: 0.6, max: 0.6, color: '#a78bfa' });
            this.sparkles(x, y, 8, '#c4b5fd', 50);
            this.flash(x, y, 16, 'rgba(167,139,250,0.9)', 0.3);
          }
          this.word(e.x2, e.y2 - 22, 'วาร์ป!', '#c4b5fd');
          break;
        case 'hazard': {
          const c = HAZARD_COLOR[e.hazard];
          this.screen = { color: c, alpha: 0.28 };
          this.flash(e.x, e.y, 22, hexA(c, 0.9), 0.45);
          this.rings.push({ x: e.x, y: e.y, life: 0.6, max: 0.6, radius: 34, color: c, width: 3 });
          this.rings.push({ x: e.x, y: e.y, life: 0.9, max: 0.9, radius: 52, color: '#ffffff', width: 1.5 });
          this.sparkles(e.x, e.y, 10, c, 70);
          if (e.hazard === 'ice')
            for (let i = 0; i < 26; i++)
              this.p({
                kind: 'sparkle',
                x: rnd(0, ARENA.W),
                y: rnd(0, ARENA.H),
                vx: 0,
                vy: rnd(-8, 8),
                size: rnd(1, 2.2),
                color: pick(['#e0f2fe', '#7dd3fc', '#ffffff']),
                life: rnd(0.6, 1.4),
              });
          break;
        }
        case 'hazard-end':
          this.screen = { color: HAZARD_COLOR[e.hazard], alpha: 0.1 };
          break;
        case 'strike-call':
          this.sparkles(e.x, e.y, 4, '#fde047', 30);
          break;
        case 'strike': {
          this.zaps.push({ x: e.x, y: e.y, life: 0.35, max: 0.35, seed: Math.random() * 1000 });
          this.flash(e.x, e.y, 14, 'rgba(255,255,255,1)', 0.2);
          this.flash(e.x, e.y, 26, 'rgba(250,204,21,0.85)', 0.45);
          this.rings.push({
            x: e.x,
            y: e.y,
            life: 0.45,
            max: 0.45,
            radius: STRIKE_R * 2.2,
            color: '#fde047',
            width: 3,
          });
          this.burst(e.x, e.y, 16, 110, { kind: 'spark', color: '#fef08a', size: 1.1, life: 0.45 });
          this.burst(e.x, e.y, 6, 40, { kind: 'smoke', color: '#57534e', size: 3, life: 0.8, drag: 2 });
          this.screen = { color: '#fef9c3', alpha: e.hit ? 0.45 : 0.25 };
          if (e.hit) this.hitStop = Math.max(this.hitStop, 0.08);
          break;
        }
        case 'boon': {
          const c = e.boon === 'heal' ? '#4ade80' : e.boon === 'haste' ? '#fb923c' : '#fde047';
          this.flash(e.x, e.y, 18, hexA(c, 0.9), 0.4);
          this.rings.push({ x: e.x, y: e.y, life: 0.6, max: 0.6, radius: 28, color: c, width: 3 });
          this.burst(e.x, e.y, 10, 60, {
            kind: 'chip',
            color: pick(['#ef4444', '#ffffff', '#fca5a5']),
            size: 1.6,
            gravity: 80,
            life: 0.7,
          });
          this.sparkles(e.x, e.y, 10, c, 80);
          break;
        }
        case 'ko': {
          const f = b.f[e.side];
          for (let i = 0; i < 16; i++)
            this.p({
              kind: 'shard',
              x: e.x,
              y: e.y,
              vx: rnd(-110, 110),
              vy: rnd(-110, 110),
              gravity: 90,
              size: rnd(2, 4.5),
              color: pick([f.def.color, '#ffffff']),
              vr: rnd(-14, 14),
              life: 1.3,
              drag: 1.5,
            });
          this.burst(e.x, e.y, 24, 140, { kind: 'spark', color: '#ffffff', size: 1.1, life: 0.8 });
          this.rings.push({ x: e.x, y: e.y, life: 0.8, max: 0.8, radius: 50, color: '#ffffff', width: 5 });
          this.flash(e.x, e.y, 16, 'rgba(255,255,255,1)', 0.4);
          this.sparkles(e.x, e.y, 14, '#ffffff', 120);
          this.sparkles(e.x, e.y, 8, f.def.color, 90);
          this.screen = { color: '#ffffff', alpha: 0.6 };
          this.shake = 6;
          this.slowMo = 0.9;
          break;
        }
        default:
          break;
      }
    }
  }

  update(dtMs: number, b: Battle) {
    const dt = Math.min(0.05, dtMs / 1000);
    this.time += dt;
    this.hitStop = Math.max(0, this.hitStop - dt);
    this.slowMo = Math.max(0, this.slowMo - dt);
    const sim = dt * this.timeScale();
    for (const z of this.zaps) z.life -= dt;
    this.zaps = this.zaps.filter((z) => z.life > 0);
    for (const z of this.tracers) z.life -= dt;
    this.tracers = this.tracers.filter((z) => z.life > 0);
    for (const z of this.gates) z.life -= dt;
    this.gates = this.gates.filter((z) => z.life > 0);
    for (const f of b.f)
      if (b.t < f.hasteUntil && Math.random() < 0.6)
        this.p({
          kind: 'flame',
          x: f.x - (f.vx / (Math.hypot(f.vx, f.vy) || 1)) * f.r,
          y: f.y - (f.vy / (Math.hypot(f.vx, f.vy) || 1)) * f.r,
          vx: -f.vx * 0.2 + rnd(-10, 10),
          vy: -f.vy * 0.2 + rnd(-10, 10),
          size: rnd(1.2, 2.2),
          color: pick(['#fb923c', '#fde047']),
          life: 0.35,
        });
    for (const f of b.f) {
      const i = f.side;
      this.trail[i] =
        this.trail[i] === 0
          ? f.hp
          : Math.max(f.hp, this.trail[i] - (this.trail[i] - f.hp) * Math.min(1, 2.5 * dt) - 4 * dt);
      this.squash[i]!.amt *= Math.exp(-12 * dt);
      this.ambient(f, b, sim);
    }
    // Motion ghosts.
    if ((this.ghostTick += dt) > 0.025) {
      this.ghostTick = 0;
      for (const f of b.f) {
        const g = this.ghosts[f.side]!;
        g.unshift({ x: f.x, y: f.y });
        if (g.length > GHOSTS) g.pop();
      }
    }
    for (const p of this.parts) {
      p.life -= sim;
      if (p.kind === 'home' && p.to !== undefined) {
        const t = b.f[p.to];
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d) * 600 * sim;
        p.vy += (dy / d) * 600 * sim;
        if (d < t.r) p.life = 0;
      }
      p.vx *= Math.exp(-p.drag * sim);
      p.vy = p.vy * Math.exp(-p.drag * sim) + p.gravity * sim;
      p.x += p.vx * sim;
      p.y += p.vy * sim;
      p.rot += p.vr * sim;
      p.size += p.grow * sim;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const m of this.marks) m.life -= dt;
    this.marks = this.marks.filter((m) => m.life > 0);
    for (const f of this.floats) {
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.exp(-2 * dt);
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    this.flashHit = [Math.max(0, this.flashHit[0] - dt), Math.max(0, this.flashHit[1] - dt)];
    this.screen.alpha *= Math.exp(-6 * dt);
    this.shake *= Math.exp(-9 * dt);
    for (const a of this.anime) a.life -= dt;
    this.anime = this.anime.filter((a) => a.life > 0);
    for (const st of this.strokes) st.life -= dt;
    this.strokes = this.strokes.filter((st) => st.life > 0);
    for (const a of this.afterimages) a.life -= dt;
    this.afterimages = this.afterimages.filter((a) => a.life > 0);
  }

  /** Each ball's idle effects: flames, smoke, frost, spirals, bubbles, spores… */
  private ambient(f: Fighter, b: Battle, dt: number) {
    if (dt <= 0 || !b.launched) return;
    const chance = (perSec: number) => Math.random() < perSec * dt;
    const foe = b.f[f.side === 0 ? 1 : 0];
    // Samurai in her stance: cherry petals drift past.
    if (f.def.id === 'samurai' && f.stance && chance(7))
      this.p({
        kind: 'chip',
        x: f.x + rnd(-f.r * 2, f.r * 2),
        y: f.y - f.r * 1.6,
        vx: rnd(8, 20),
        vy: rnd(10, 22),
        vr: rnd(-6, 6),
        size: rnd(1, 1.6),
        color: pick(['#fbcfe8', '#f9a8d4', '#fce7f3']),
        life: 1.1,
        drag: 0.5,
      });
    // Energy fighter charging: an aura flaring up, and grit lifting off the floor.
    if (f.def.id === 'wave' && b.t < f.chargeUntil) {
      for (let i = 0; i < 2; i++) {
        const a = rnd(0, Math.PI * 2);
        this.p({
          kind: 'flame',
          x: f.x + Math.cos(a) * f.r * 0.9,
          y: f.y + Math.sin(a) * f.r * 0.9,
          vx: Math.cos(a) * 10,
          vy: -35 + Math.sin(a) * 10,
          size: rnd(1.5, 2.6),
          color: pick(['#67e8f9', '#e0f2fe', '#38bdf8']),
          life: 0.4,
        });
      }
      if (chance(10))
        this.p({
          kind: 'chip',
          x: f.x + rnd(-f.r * 1.5, f.r * 1.5),
          y: f.y + f.r,
          vy: -rnd(15, 30),
          size: rnd(0.8, 1.4),
          color: '#94a3b8',
          life: 0.8,
          drag: 0.3,
        });
    }
    // Seer seeing ahead: sparkles circle it.
    if (f.def.id === 'seer' && f.foresight && chance(10)) {
      const a = this.time * 4 + rnd(0, 0.5);
      this.p({
        kind: 'sparkle',
        x: f.x + Math.cos(a) * f.r * 1.4,
        y: f.y + Math.sin(a) * f.r * 1.4,
        vx: -Math.sin(a) * 20,
        vy: Math.cos(a) * 20,
        size: rnd(0.8, 1.4),
        color: pick(['#e9d5ff', '#f0abfc']),
        life: 0.6,
      });
    }
    if (b.t < f.dashUntil) {
      for (let i = 0; i < 2; i++)
        this.p({
          kind: 'flame',
          x: f.x - (f.vx / 60) * 2,
          y: f.y - (f.vy / 60) * 2,
          vx: -f.vx * 0.15 + rnd(-15, 15),
          vy: -f.vy * 0.15 + rnd(-15, 15),
          size: rnd(1.8, 3),
          color: '#ffb13d',
          life: 0.35,
        });
      if (chance(25))
        this.p({
          kind: 'smoke',
          x: f.x,
          y: f.y,
          size: 2,
          grow: 8,
          color: 'rgba(220,215,240,0.4)',
          life: 0.8,
          drag: 2,
        });
    }
    switch (f.def.id) {
      case 'chili':
        if (f.heat > 0 && chance(f.heat * 9))
          this.p({
            kind: 'flame',
            x: f.x + rnd(-1, 1) * f.r * 0.6,
            y: f.y - f.r * 0.5,
            vx: rnd(-8, 8),
            vy: rnd(-35, -20),
            size: rnd(1.2, 2.4),
            color: f.heat >= 4 ? '#fde047' : '#ff7b2a',
            life: 0.45,
            drag: 1,
          });
        break;
      case 'ice':
        if (chance(10))
          this.p({
            kind: 'glyph',
            glyph: pick(['❄', '·', '✦']),
            x: f.x + rnd(-f.r, f.r),
            y: f.y + rnd(-f.r, f.r),
            size: rnd(2.5, 4),
            color: '#e0f7ff',
            life: 0.8,
            drag: 2,
          });
        break;
      case 'blackhole':
        for (let i = 0; i < 2; i++) {
          if (!chance(14)) continue;
          const a = rnd(0, Math.PI * 2);
          const d = rnd(20, 32);
          this.p({
            kind: 'home',
            to: f.side,
            x: f.x + Math.cos(a) * d,
            y: f.y + Math.sin(a) * d,
            vx: -Math.sin(a) * 45,
            vy: Math.cos(a) * 45,
            size: rnd(0.6, 1.1),
            color: pick(['#c4b5fd', '#f0abfc', '#ffffff']),
            life: 1,
            drag: 0.5,
          });
        }
        if (Math.hypot(foe.x - f.x, foe.y - f.y) < f.r + foe.r + 22 && chance(16))
          this.p({
            kind: 'home',
            to: f.side,
            x: foe.x,
            y: foe.y,
            vx: rnd(-20, 20),
            vy: rnd(-20, 20),
            size: 1,
            color: '#a78bfa',
            life: 0.9,
            drag: 0.5,
          });
        break;
      case 'bubble':
        if (chance(5))
          this.p({
            kind: 'bubble',
            x: f.x + rnd(-f.r, f.r),
            y: f.y + f.r * 0.5,
            vy: -18,
            vx: rnd(-6, 6),
            size: rnd(0.8, 1.6),
            color: '#bdefff',
            life: 1,
            drag: 0.5,
          });
        break;
      case 'mushroom':
        if (chance(6))
          this.p({
            kind: 'dot',
            x: f.x + rnd(-f.r, f.r),
            y: f.y - f.r * 0.6,
            vy: -10,
            vx: rnd(-8, 8),
            size: 0.8,
            color: '#d9f99d',
            life: 1.2,
            drag: 0.5,
          });
        break;
      case 'mirror':
        if (chance(4))
          this.p({
            kind: 'glyph',
            glyph: '✦',
            x: f.x + rnd(-f.r, f.r),
            y: f.y + rnd(-f.r, f.r),
            size: 3.5,
            color: '#ffffff',
            life: 0.5,
            drag: 2,
          });
        break;
      case 'mosquito':
        if (chance(10))
          this.p({
            kind: 'spark',
            x: f.x,
            y: f.y,
            vx: -f.vx * 0.4,
            vy: -f.vy * 0.4,
            size: 0.6,
            color: 'rgba(220,240,255,0.7)',
            life: 0.25,
          });
        break;
      case 'egg':
        if (!f.hatched && b.t > 5 && chance(6))
          this.p({
            kind: 'chip',
            x: f.x + rnd(-f.r, f.r) * 0.7,
            y: f.y,
            vx: rnd(-20, 20),
            vy: -20,
            gravity: 100,
            size: 0.8,
            color: '#f6ecd3',
            life: 0.6,
          });
        break;
      case 'turtle':
        if (b.t < f.hideUntil && chance(8))
          this.p({
            kind: 'glyph',
            glyph: '⬡',
            x: f.x + rnd(-f.r, f.r),
            y: f.y + rnd(-f.r, f.r),
            size: 3,
            color: '#bbf7d0',
            life: 0.5,
            drag: 2,
          });
        break;
    }
    if (b.t < f.poisonUntil && chance(10))
      this.p({
        kind: 'bubble',
        x: f.x + rnd(-f.r, f.r),
        y: f.y,
        vy: -20,
        size: rnd(0.8, 1.4),
        color: '#c084fc',
        life: 0.7,
        drag: 0.5,
      });
    if (f.def.id === 'slime' && chance(3))
      this.p({
        kind: 'drop',
        x: f.x + rnd(-f.r, f.r) * 0.8,
        y: f.y + f.r * 0.6,
        vy: 10,
        gravity: 60,
        size: 1,
        color: '#4ade80',
        life: 0.6,
      });
    if (f.def.id === 'bomb' && chance(18)) {
      const fuse = Math.max(0, f.cd) / 5;
      this.p({
        kind: 'spark',
        x: f.x + f.r * (0.55 + fuse * 0.4),
        y: f.y - f.r * (1.05 + fuse * 0.35),
        vx: rnd(-40, 40),
        vy: rnd(-50, 10),
        size: 0.6,
        color: '#fde047',
        life: 0.25,
      });
    }
    // Poisoned by spores: little green bubbles rise off the victim.
    if (f.def.id === 'mushroom') {
      const inSpores = b.spores.some(
        (z) => b.t - z.born > 0.4 && Math.hypot(foe.x - z.x, foe.y - z.y) < z.r + foe.r * 0.5,
      );
      if (inSpores && chance(12))
        this.p({
          kind: 'bubble',
          x: foe.x + rnd(-foe.r, foe.r),
          y: foe.y,
          vy: -20,
          size: rnd(0.8, 1.5),
          color: '#a3e635',
          life: 0.8,
          drag: 0.5,
        });
    }
  }

  draw(g: CanvasRenderingContext2D, w: number, h: number, b: Battle, aim: AimState | null) {
    const { k, ox, oy } = layout(w, h);
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(
      ox + (Math.random() - 0.5) * this.shake * k * 0.5,
      oy + (Math.random() - 0.5) * this.shake * k * 0.5,
    );
    g.scale(k, k);

    this.drawArena(g, b, aim !== null);
    this.drawSpores(g, b);
    this.drawGround(g, b);
    this.drawTrees(g, b);

    // Black hole pull radius.
    for (const f of b.f) {
      if (f.def.id !== 'blackhole' || !b.launched) continue;
      const grad = g.createRadialGradient(f.x, f.y, f.r, f.x, f.y, f.r + 24);
      grad.addColorStop(0, 'rgba(124,58,237,0.28)');
      grad.addColorStop(1, 'rgba(124,58,237,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(f.x, f.y, f.r + 24, 0, Math.PI * 2);
      g.fill();
    }

    // Magnet field: dashed rings flowing in (pull) or out (push).
    for (const f of b.f) {
      if (f.def.id !== 'magnet' || !b.launched) continue;
      const pull = f.polarity === 'pull';
      g.strokeStyle = pull ? 'rgba(96,165,250,0.35)' : 'rgba(248,113,113,0.35)';
      g.lineWidth = 0.7;
      g.setLineDash([1.5, 3]);
      for (let i = 0; i < 3; i++) {
        const k = (((this.time * (pull ? -0.6 : 0.6) + i / 3) % 1) + 1) % 1;
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.arc(f.x, f.y, f.r + 4 + k * 40, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.setLineDash([]);
    }

    this.drawHazards(g, b);
    this.drawShots(g, b);
    this.drawSights(g, b);
    this.drawMeteors(g, b);

    for (const m of this.marks) if (m.kind === 'crack') this.drawMark(g, m);

    for (const r of this.rings) {
      const f = 1 - r.life / r.max;
      g.strokeStyle = r.color;
      // Soft wide glow first, then the crisp ring.
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = (1 - f) * 0.25;
      g.lineWidth = r.width * 3;
      const gr = r.radius * (0.25 + 0.75 * easeOut(f));
      g.beginPath();
      g.arc(r.x, r.y, gr, 0, Math.PI * 2);
      g.stroke();
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1 - f;
      g.lineWidth = r.width * (1 - f * 0.6);
      const rad = r.radius * (0.25 + 0.75 * easeOut(f));
      g.beginPath();
      if (r.hex) {
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          g.lineTo(r.x + Math.cos(a) * rad, r.y + Math.sin(a) * rad);
        }
      } else g.arc(r.x, r.y, rad, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }

    if (aim) this.drawAim(g, b, aim);

    for (const a of this.afterimages) {
      g.save();
      g.translate(a.x, a.y);
      g.globalAlpha = (a.life / a.max) * 0.45;
      drawBallArt(g, a.id, a.r, { ...IDLE_LOOK, t: this.time, facing: a.facing });
      // Purple tint over the ball only (a circle, so the arena underneath stays clean).
      g.fillStyle = 'rgba(167,139,250,0.55)';
      g.beginPath();
      g.arc(0, 0, a.r, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    for (const f of b.f) if (f.hp > 0 || !b.over) this.drawGhosts(g, f, b);
    for (const f of b.f) if (f.hp > 0 || !b.over) this.drawFighter(g, f, b);
    this.drawBeams(g, b);
    this.drawShields(g, b);
    this.drawStrokes(g);

    for (const m of this.marks) if (m.kind !== 'crack') this.drawMark(g, m);
    this.drawParticles(g);
    this.drawAnime(g);
    this.drawFloats(g);
    g.restore();

    if (this.screen.alpha > 0.01) {
      g.fillStyle = this.screen.color;
      g.globalAlpha = this.screen.alpha;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }

  private drawArena(g: CanvasRenderingContext2D, b: Battle, aiming: boolean) {
    // The last ten seconds: the rim pulses, so everyone sees time running out.
    const late = b.launched && !b.over && b.t > TIME_LIMIT_S - 10 ? 0.5 + 0.5 * Math.sin(this.time * 8) : 0;
    const floor = g.createLinearGradient(0, 0, 0, ARENA.H);
    floor.addColorStop(0, THEME.floorTop);
    floor.addColorStop(0.5, THEME.floorBottom);
    floor.addColorStop(1, THEME.floorTop);
    g.fillStyle = floor;
    g.beginPath();
    g.roundRect(0, 0, ARENA.W, ARENA.H, 7);
    g.fill();
    g.save();
    g.beginPath();
    g.roundRect(0, 0, ARENA.W, ARENA.H, 7);
    g.clip();
    // Team halves.
    for (const side of [0, 1] as const) {
      const grad = g.createLinearGradient(0, side === 0 ? ARENA.H : 0, 0, ARENA.H / 2);
      grad.addColorStop(0, `${SIDE_COLORS[side]}1a`);
      grad.addColorStop(1, `${SIDE_COLORS[side]}00`);
      g.fillStyle = grad;
      g.fillRect(0, side === 0 ? ARENA.H / 2 : 0, ARENA.W, ARENA.H / 2);
    }
    // Hex floor pattern.
    g.strokeStyle = 'rgba(255,255,255,0.025)';
    g.lineWidth = 0.4;
    const s = 6;
    for (let row = 0; row * s * 1.5 < ARENA.H + s; row++)
      for (let col = 0; col * s * 1.732 < ARENA.W + s; col++) {
        const cx = col * s * 1.732 + (row % 2 ? s * 0.866 : 0);
        const cy = row * s * 1.5;
        g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          g.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
        }
        g.stroke();
      }
    g.restore();
    // Centre line and circle.
    g.setLineDash([3, 3]);
    g.strokeStyle = aiming ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.14)';
    g.lineWidth = 0.6;
    line(g, 4, ARENA.H / 2, ARENA.W - 4, ARENA.H / 2);
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,0.1)';
    g.beginPath();
    g.arc(ARENA.W / 2, ARENA.H / 2, 14, 0, Math.PI * 2);
    g.stroke();
    // Rim: gold, glowing (pulsing white in the last seconds).
    const rim = g.createLinearGradient(0, 0, ARENA.W, ARENA.H);
    rim.addColorStop(0, late > 0 ? '#fff7d6' : THEME.gold);
    rim.addColorStop(1, THEME.goldDeep);
    g.shadowColor = late > 0 ? 'rgba(255,240,200,0.9)' : 'rgba(244,165,42,0.5)';
    g.shadowBlur = 2 + late * 5;
    g.strokeStyle = rim;
    g.globalAlpha = 0.55 + late * 0.45;
    g.lineWidth = 1.1;
    g.beginPath();
    g.roundRect(0.9, 0.9, ARENA.W - 1.8, ARENA.H - 1.8, 7);
    g.stroke();
    g.globalAlpha = 1;
    g.shadowBlur = 0;
  }

  /**
   * Anime-style overlays. Focus lines: thin streaks rushing in towards a point.
   * Impact frame: for a split second the arena turns black with white bursting
   * streaks, flips to white with black streaks, then a white flash fades it back.
   */
  private drawAnime(g: CanvasRenderingContext2D) {
    if (!this.anime.length) return;
    g.save();
    g.beginPath();
    g.rect(0, 0, ARENA.W, ARENA.H);
    g.clip();
    // Impact frames first, then focus lines, then the lettering on top.
    const order = { impact: 0, focus: 1, word: 2 } as const;
    for (const a of [...this.anime].sort((p, q) => order[p.kind] - order[q.kind])) {
      const k = 1 - a.life / a.max;
      let s = a.seed;
      const rand = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };
      if (a.kind === 'focus') this.focusLines(g, a.x, a.y, k, rand);
      else if (a.kind === 'impact') this.impactFrame(g, a.x, a.y, k, rand);
      else this.soundWord(g, a.x, a.y, k, a.text ?? '', a.color ?? '#ffffff', rand);
    }
    g.restore();
  }

  /** Manga focus lines (集中線): wedges thick at the edge, tapering to points around the target. */
  private focusLines(g: CanvasRenderingContext2D, x: number, y: number, k: number, rand: () => number) {
    const fade = 1 - k;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2 + rand() * 0.1;
      const outer = 140;
      const inner = 14 + (1 - easeOut(k)) * 50 + rand() * 22;
      const w = (0.6 + rand() * 2.2) / outer;
      g.globalAlpha = fade * (0.45 + rand() * 0.45);
      g.beginPath();
      g.moveTo(x + Math.cos(ang - w) * outer, y + Math.sin(ang - w) * outer);
      g.lineTo(x + Math.cos(ang + w) * outer, y + Math.sin(ang + w) * outer);
      g.lineTo(x + Math.cos(ang) * inner, y + Math.sin(ang) * inner);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  }

  /**
   * Manga impact frame: a solid black flash (ベタフラ) with a white starburst and streaks,
   * one negative frame, then screentone dots that fade away.
   */
  private impactFrame(g: CanvasRenderingContext2D, x: number, y: number, k: number, rand: () => number) {
    const full = () => g.fillRect(-20, -20, ARENA.W + 40, ARENA.H + 40);
    if (k < 0.38) {
      const negative = k >= 0.2;
      g.fillStyle = negative ? '#ffffff' : '#000000';
      g.globalAlpha = 0.92;
      full();
      g.globalAlpha = 1;
      g.fillStyle = negative ? '#000000' : '#ffffff';
      // Streaks bursting out from the point of impact.
      for (let i = 0; i < 40; i++) {
        const ang = rand() * Math.PI * 2;
        const len = 50 + rand() * 110;
        const w = 0.006 + rand() * 0.02;
        g.beginPath();
        g.moveTo(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4);
        g.lineTo(x + Math.cos(ang - w) * len, y + Math.sin(ang - w) * len);
        g.lineTo(x + Math.cos(ang + w) * len, y + Math.sin(ang + w) * len);
        g.closePath();
        g.fill();
      }
      // A jagged starburst at the centre.
      g.beginPath();
      const spikes = 14;
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i / (spikes * 2)) * Math.PI * 2;
        const rr = i % 2 ? 5 + rand() * 3 : 13 + rand() * 9;
        g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      g.closePath();
      g.fill();
      return;
    }
    // Screentone: halftone dots, biggest near the impact, shrinking as they fade.
    const fade = 1 - (k - 0.38) / 0.62;
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.55 * fade;
    for (let gy = 0; gy <= ARENA.H; gy += 4) {
      for (let gx = (gy / 4) % 2 ? 2 : 0; gx <= ARENA.W; gx += 4) {
        const rr = Math.max(0, 1.5 - Math.hypot(gx - x, gy - y) / 55) * fade;
        if (rr < 0.15) continue;
        g.beginPath();
        g.arc(gx, gy, rr, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  /** Manga sound lettering (描き文字): a big tilted word that slams in and shakes. */
  private soundWord(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    k: number,
    text: string,
    color: string,
    rand: () => number,
  ) {
    const pop = k < 0.12 ? 0.5 + (k / 0.12) * 0.8 : 1.3 - Math.min(0.2, (k - 0.12) * 0.6);
    const jitter = k < 0.3 ? (rand() - 0.5) * 1.5 : 0;
    g.save();
    g.translate(Math.min(ARENA.W - 22, Math.max(22, x)) + jitter, Math.max(14, y) + jitter);
    g.rotate(-0.18 + rand() * 0.1);
    g.scale(pop, pop);
    g.globalAlpha = Math.min(1, (1 - k) * 2.5);
    g.font = `700 13px ${THEME.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#000000';
    g.lineWidth = 4.5;
    g.strokeText(text, 0, 0);
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.strokeText(text, 0, 0);
    g.fillStyle = '#ffffff';
    g.fillText(text, 0, 0);
    g.restore();
  }

  /** Barrier hex shields, the energy wave's aim line while it charges, webs and ink. */
  private drawShields(g: CanvasRenderingContext2D, b: Battle) {
    for (const f of b.f) {
      if (b.t < f.webUntil) {
        // Strands from the anchor to the pinned ball, and a little web at the anchor.
        g.save();
        g.strokeStyle = 'rgba(243,244,246,0.85)';
        g.lineWidth = 0.5;
        for (let i = -1; i <= 1; i++) {
          g.beginPath();
          g.moveTo(f.webX + i * 1.5, f.webY);
          g.quadraticCurveTo((f.webX + f.x) / 2 + i * 2, (f.webY + f.y) / 2 + 3, f.x, f.y);
          g.stroke();
        }
        g.strokeStyle = 'rgba(229,231,235,0.5)';
        for (let k = 1; k <= 2; k++) {
          g.beginPath();
          g.arc(f.webX, f.webY, (WEB_LEASH * k) / 2.5, 0, Math.PI * 2);
          g.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.beginPath();
          g.moveTo(f.webX, f.webY);
          g.lineTo(f.webX + Math.cos(a) * WEB_LEASH * 0.85, f.webY + Math.sin(a) * WEB_LEASH * 0.85);
          g.stroke();
        }
        g.restore();
      }
      if (b.t < f.silenceUntil) {
        // Ink drips around a silenced ball.
        g.save();
        g.fillStyle = 'rgba(30,10,50,0.55)';
        for (let i = 0; i < 5; i++) {
          const a = this.time * 1.5 + i * 1.26;
          g.beginPath();
          g.arc(f.x + Math.cos(a) * f.r * 0.9, f.y + Math.sin(a) * f.r * 0.9, f.r * 0.35, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      if (b.t < f.chargeUntil) {
        const k = 1 - (f.chargeUntil - b.t) / WAVE_CHARGE;
        g.save();
        g.beginPath();
        g.rect(0, 0, ARENA.W, ARENA.H);
        g.clip();
        g.strokeStyle = `rgba(125,211,252,${0.25 + k * 0.5})`;
        g.lineWidth = 0.6 + k * 1.2;
        g.setLineDash([3, 3]);
        g.lineDashOffset = -this.time * 30;
        g.beginPath();
        g.moveTo(f.x, f.y);
        g.lineTo(f.x + Math.cos(f.waveAngle) * 200, f.y + Math.sin(f.waveAngle) * 200);
        g.stroke();
        g.restore();
      }
      if (b.t >= f.barrierUntil) continue;
      const rad = f.r + 6 + Math.sin(this.time * 12) * 0.4;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(34,211,238,0.12)';
      g.strokeStyle = 'rgba(165,243,252,0.9)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2 + this.time * 0.8;
        g.lineTo(f.x + Math.cos(a) * rad, f.y + Math.sin(a) * rad);
      }
      g.fill();
      g.stroke();
      g.restore();
    }
  }

  /** Sword cuts, stretched arms and energy waves. */
  private drawStrokes(g: CanvasRenderingContext2D) {
    if (!this.strokes.length) return;
    g.save();
    g.beginPath();
    g.rect(0, 0, ARENA.W, ARENA.H);
    g.clip();
    for (const st of this.strokes) {
      const k = 1 - st.life / st.max;
      const fade = 1 - k;
      g.save();
      g.lineCap = 'round';
      if (st.kind === 'iai') {
        // A razor-thin white cut that flashes and thins away.
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = `rgba(254,202,202,${fade * 0.6})`;
        g.lineWidth = 4 * fade;
        g.beginPath();
        g.moveTo(st.x1, st.y1);
        g.lineTo(st.x2, st.y2);
        g.stroke();
        g.strokeStyle = `rgba(255,255,255,${fade})`;
        g.lineWidth = 1.2 * fade + 0.2;
        g.stroke();
      } else if (st.kind === 'arm') {
        // The rubber arm shoots out and snaps back.
        const reach = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6;
        const x = st.x1 + (st.x2 - st.x1) * reach;
        const y = st.y1 + (st.y2 - st.y1) * reach;
        g.strokeStyle = '#1d1537';
        g.lineWidth = 4.2;
        g.beginPath();
        g.moveTo(st.x1, st.y1);
        g.lineTo(x, y);
        g.stroke();
        g.strokeStyle = '#fbbf24';
        g.lineWidth = 2.6;
        g.stroke();
        g.fillStyle = '#dc2626';
        g.strokeStyle = '#1d1537';
        g.lineWidth = 0.8;
        g.beginPath();
        g.arc(x, y, 3.6, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      } else {
        // The energy wave: a wide glowing beam with a white-hot core.
        const w = WAVE_HALF_WIDTH * 2 * (k < 0.15 ? k / 0.15 : 1) * (0.6 + 0.4 * fade);
        g.globalCompositeOperation = 'lighter';
        for (const [width, color] of [
          [w * 1.8, `rgba(14,165,233,${0.35 * fade})`],
          [w, `rgba(56,189,248,${0.8 * fade})`],
          [w * 0.45, `rgba(255,255,255,${fade})`],
        ] as const) {
          g.strokeStyle = color;
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(st.x1, st.y1);
          g.lineTo(st.x2, st.y2);
          g.stroke();
        }
      }
      g.restore();
    }
    g.restore();
  }

  /** Sprout's trees: they pop up, sway, and shrink away when their time is up. */
  private drawTrees(g: CanvasRenderingContext2D, b: Battle) {
    for (const t of b.trees) {
      const grow = easeOut(Math.min(1, (b.t - t.born) / 0.35));
      const fade = Math.min(1, (t.until - b.t) / 0.5);
      const k = grow * (0.6 + 0.4 * fade);
      if (k <= 0) continue;
      g.save();
      g.translate(t.x, t.y);
      g.scale(k, k);
      g.globalAlpha = 0.5 + 0.5 * fade;
      // Shadow, trunk ring, then a leafy canopy of three blobs.
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.ellipse(1, 2, t.r * 1.1, t.r * 0.9, 0, 0, Math.PI * 2);
      g.fill();
      const sway = Math.sin(this.time * 2 + t.x) * 0.6;
      for (const [dx, dy, rr, c] of [
        [-2.2, 1, 0.72, '#4d7c0f'],
        [2.2, 0.8, 0.7, '#3f6212'],
        [sway, -1.6, 0.8, '#65a30d'],
      ] as const) {
        g.fillStyle = c;
        g.strokeStyle = '#1d1537';
        g.lineWidth = 0.7;
        g.beginPath();
        g.arc(dx, dy, t.r * rr, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.fillStyle = 'rgba(217,249,157,0.6)';
      g.beginPath();
      g.arc(sway - 1.5, -3, t.r * 0.22, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  private drawSpores(g: CanvasRenderingContext2D, b: Battle) {
    for (const z of b.spores) {
      const age = b.t - z.born;
      const fade = Math.min(1, age / 0.4) * Math.min(1, (z.until - b.t) / 1);
      for (let i = 0; i < 3; i++) {
        const a = this.time * 0.6 + i * 2.1 + z.born;
        const cx = z.x + Math.cos(a) * z.r * 0.25;
        const cy = z.y + Math.sin(a) * z.r * 0.25;
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, z.r * 0.85);
        grad.addColorStop(0, `rgba(190,120,240,${0.35 * fade})`);
        grad.addColorStop(1, 'rgba(132,204,22,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cy, z.r * 0.85, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = `rgba(217,249,157,${0.8 * fade})`;
      for (let i = 0; i < 5; i++) {
        const a = this.time * 0.9 + i * 1.3 + z.born;
        g.beginPath();
        g.arc(z.x + Math.cos(a) * z.r * 0.6, z.y + Math.sin(a * 1.3) * z.r * 0.6, 0.55, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  /** On the floor: snail slime, firecrackers with lit fuses, the snake's body. */
  private drawGround(g: CanvasRenderingContext2D, b: Battle) {
    for (const z of b.slimes) {
      const age = b.t - z.born;
      const a = Math.min(1, age / 0.3) * Math.min(1, (z.until - b.t) / 1);
      const grad = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, SLIME_R);
      grad.addColorStop(0, `rgba(190,242,100,${0.35 * a})`);
      grad.addColorStop(0.7, `rgba(163,230,53,${0.22 * a})`);
      grad.addColorStop(1, 'rgba(163,230,53,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(z.x, z.y, SLIME_R, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = `rgba(255,255,255,${0.35 * a})`;
      g.beginPath();
      g.arc(z.x - 2, z.y - 2, 1, 0, Math.PI * 2);
      g.fill();
    }
    for (const c of b.crackers) {
      const k = Math.min(1, (b.t - c.from) / (c.at - c.from));
      // Still flying in: an arc from the thrower.
      const fly = Math.min(1, (b.t - c.from) / 0.3);
      if (fly < 1) {
        const x = c.fromX + (c.x - c.fromX) * fly;
        const y = c.fromY + (c.y - c.fromY) * fly - Math.sin(fly * Math.PI) * 12;
        g.fillStyle = '#dc2626';
        g.beginPath();
        g.arc(x, y, 1.6, 0, Math.PI * 2);
        g.fill();
        this.p({
          kind: 'spark',
          x,
          y,
          vx: rnd(-10, 10),
          vy: rnd(-10, 10),
          size: 0.6,
          color: '#fde047',
          life: 0.2,
        });
        continue;
      }
      // Warning ring that fills as the fuse burns.
      g.strokeStyle = `rgba(251,146,60,${0.25 + k * 0.45})`;
      g.lineWidth = 0.6;
      g.setLineDash([1.5, 1.5]);
      g.beginPath();
      g.arc(c.x, c.y, CRACKER_R, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.save();
      g.translate(c.x, c.y);
      g.rotate(0.5);
      g.fillStyle = '#dc2626';
      g.strokeStyle = THEME.ink;
      g.lineWidth = 0.4;
      g.fillRect(-1.2, -2.6, 2.4, 5.2);
      g.strokeRect(-1.2, -2.6, 2.4, 5.2);
      g.fillStyle = '#facc15';
      g.fillRect(-1.2, -0.4, 2.4, 0.8);
      // The fuse burns down to the cracker.
      const fl = 2.5 * (1 - k);
      g.strokeStyle = '#78350f';
      g.lineWidth = 0.4;
      line(g, 0, -2.6, 0, -2.6 - fl);
      g.restore();
      if (Math.random() < 0.6) {
        const fx = c.x + Math.sin(0.5) * (2.6 + 2.5 * (1 - k));
        const fy = c.y - Math.cos(0.5) * (2.6 + 2.5 * (1 - k));
        this.p({
          kind: 'spark',
          x: fx,
          y: fy,
          vx: rnd(-25, 25),
          vy: rnd(-30, 5),
          size: 0.6,
          color: '#fde047',
          life: 0.2,
        });
      }
    }
    for (const f of b.f) {
      if (f.def.id !== 'snake' || f.trail.length < 4) continue;
      // Body from tail to head, getting thicker towards the head.
      const n = f.trail.length / 2;
      for (let i = n - 1; i >= 1; i--) {
        const x = f.trail[i * 2]!;
        const y = f.trail[i * 2 + 1]!;
        const k = 1 - i / n;
        const rr = SNAKE_BODY_R * (0.55 + 0.45 * k);
        g.fillStyle = i % 3 === 0 ? '#14532d' : '#16a34a';
        g.strokeStyle = THEME.ink;
        g.lineWidth = 0.35;
        g.beginPath();
        g.arc(x, y, rr, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        if (i % 3 === 1) {
          g.fillStyle = '#facc15';
          g.beginPath();
          g.arc(x, y, rr * 0.35, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }

  /** Sniper laser sights, shot tracers and portal rings. */
  private drawSights(g: CanvasRenderingContext2D, b: Battle) {
    for (const f of b.f) {
      if (f.def.id !== 'sniper' || f.aimUntil <= b.t) continue;
      const locked = b.t >= f.aimLockAt;
      const dx = f.aimX - f.x;
      const dy = f.aimY - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const ex = f.x + (dx / d) * 200;
      const ey = f.y + (dy / d) * 200;
      const blink = locked ? Math.floor(b.t * 30) % 2 === 0 : true;
      g.strokeStyle = locked ? `rgba(255,60,60,${blink ? 1 : 0.55})` : 'rgba(255,80,80,0.6)';
      g.lineWidth = locked ? 1.3 : 0.7;
      line(g, f.x, f.y, ex, ey);
      // Red dot on the target.
      g.globalCompositeOperation = 'lighter';
      const dot = g.createRadialGradient(f.aimX, f.aimY, 0, f.aimX, f.aimY, 4);
      dot.addColorStop(0, 'rgba(255,60,60,1)');
      dot.addColorStop(1, 'rgba(255,60,60,0)');
      g.fillStyle = dot;
      g.beginPath();
      g.arc(f.aimX, f.aimY, 4, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    for (const z of this.tracers) {
      const a = z.life / z.max;
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = `rgba(255,200,120,${0.5 * a})`;
      g.lineWidth = 3.5 * a;
      line(g, z.x1, z.y1, z.x2, z.y2);
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = 1;
      line(g, z.x1, z.y1, z.x2, z.y2);
      g.globalCompositeOperation = 'source-over';
    }
    for (const p of this.gates) {
      const k = p.life / p.max;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(this.time * 6);
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = hexA(p.color, k * (0.9 - i * 0.25));
        g.lineWidth = 1.4 - i * 0.3;
        g.beginPath();
        g.ellipse(0, 0, 13 * (1 - i * 0.22), 13 * (1 - i * 0.22) * 0.85, i, 0.3, Math.PI * 2 - 0.3);
        g.stroke();
      }
      g.restore();
    }
  }

  private drawShots(g: CanvasRenderingContext2D, b: Battle) {
    for (const s of b.shots) {
      const owner = b.f[s.owner];
      if (s.kind === 'hook') {
        // Fishing line with a slight sag.
        const mx = (owner.x + s.x) / 2;
        const my = (owner.y + s.y) / 2 + 4;
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.lineWidth = 0.45;
        g.beginPath();
        g.moveTo(owner.x, owner.y);
        g.quadraticCurveTo(mx, my, s.x, s.y);
        g.stroke();
        g.strokeStyle = '#e9ecf2';
        g.lineWidth = 1.1;
        g.beginPath();
        g.arc(s.x, s.y + 1, 1.6, 0, Math.PI);
        g.moveTo(s.x - 1.6, s.y + 1);
        g.lineTo(s.x - 1.6, s.y - 2);
        g.stroke();
      } else if (s.kind === 'bolt') {
        const a = Math.atan2(s.vy, s.vx);
        g.save();
        g.translate(s.x, s.y);
        g.rotate(a);
        const trail = g.createLinearGradient(-14, 0, 0, 0);
        trail.addColorStop(0, 'rgba(255,209,102,0)');
        trail.addColorStop(1, 'rgba(255,209,102,0.6)');
        g.strokeStyle = trail;
        g.lineWidth = 1.6;
        line(g, -14, 0, -2, 0);
        g.strokeStyle = '#8b5a2b';
        g.lineWidth = 1.1;
        line(g, -6, 0, 2, 0);
        g.fillStyle = '#e9ecf2';
        g.beginPath();
        g.moveTo(4.5, 0);
        g.lineTo(1, -1.7);
        g.lineTo(1, 1.7);
        g.closePath();
        g.fill();
        g.fillStyle = '#ef4444';
        g.fillRect(-7, -1.3, 2, 2.6);
        g.restore();
      } else if (s.kind === 'boomerang') {
        g.save();
        g.translate(s.x, s.y);
        g.rotate(this.time * 18);
        g.fillStyle = '#f59e0b';
        g.strokeStyle = THEME.ink;
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(-4, -1);
        g.quadraticCurveTo(0, -4, 4, -1);
        g.quadraticCurveTo(4.3, 0.4, 3, 0.6);
        g.quadraticCurveTo(0, -1.2, -3, 0.6);
        g.quadraticCurveTo(-4.3, 0.4, -4, -1);
        g.fill();
        g.stroke();
        g.restore();
      } else if (s.kind === 'quill' || s.kind === 'seed') {
        const a = Math.atan2(s.vy, s.vx);
        g.save();
        g.translate(s.x, s.y);
        g.rotate(a);
        if (s.kind === 'quill') {
          g.strokeStyle = 'rgba(251,191,36,0.35)';
          g.lineWidth = 1.2;
          line(g, -7, 0, -2, 0);
          g.fillStyle = '#78350f';
          g.beginPath();
          g.moveTo(3, 0);
          g.lineTo(-3, -0.7);
          g.lineTo(-3, 0.7);
          g.closePath();
          g.fill();
        } else {
          g.fillStyle = '#111827';
          g.beginPath();
          g.ellipse(0, 0, 1.6, 1, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.5)';
          g.beginPath();
          g.arc(0.4, -0.3, 0.35, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      } else if (s.kind === 'bubble') {
        const wob = Math.sin(this.time * 6 + s.x) * 0.5;
        const grad = g.createRadialGradient(s.x - 1.5, s.y - 1.5, 0.5, s.x, s.y, s.r);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.7, 'rgba(165,233,255,0.25)');
        grad.addColorStop(1, 'rgba(96,165,250,0.5)');
        g.fillStyle = grad;
        g.strokeStyle = 'rgba(220,245,255,0.95)';
        g.lineWidth = 0.5;
        g.beginPath();
        g.ellipse(s.x, s.y, s.r + wob, s.r - wob, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      } else {
        g.save();
        g.translate(s.x, s.y);
        g.globalAlpha = 0.6 + Math.sin(this.time * 12) * 0.15;
        g.shadowColor = '#dbeafe';
        g.shadowBlur = 4;
        drawBallArt(g, owner.def.id, s.r, { ...this.look(owner, b), facing: Math.atan2(s.vy, s.vx) });
        g.restore();
      }
    }
  }

  private drawMark(g: CanvasRenderingContext2D, m: Mark) {
    const f = 1 - m.life / m.max;
    g.save();
    g.translate(m.x, m.y);
    g.rotate(m.angle);
    g.globalAlpha = Math.min(1, (m.life / m.max) * 1.6);
    if (m.kind === 'star') {
      const s = m.size * (0.6 + f * 0.6);
      g.fillStyle = m.color;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rr = i % 2 ? s * 0.25 : s * (0.7 + (i % 4 === 0 ? 0.3 : 0));
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    } else if (m.kind === 'slash') {
      const len = m.size * (0.5 + easeOut(f) * 0.6);
      const grad = g.createLinearGradient(-len, 0, len, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, m.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-len, 0);
      g.quadraticCurveTo(0, -1.6 * (1 - f), len, 0);
      g.quadraticCurveTo(0, 1.6 * (1 - f), -len, 0);
      g.fill();
    } else if (m.kind === 'claw') {
      g.strokeStyle = m.color;
      g.lineCap = 'round';
      g.lineWidth = 1.1 * (1 - f * 0.5);
      for (const off of [-2.4, 0, 2.4]) {
        g.beginPath();
        g.moveTo(off - m.size * 0.3, -m.size * 0.5);
        g.quadraticCurveTo(off + 0.8, 0, off + m.size * 0.3, m.size * 0.5);
        g.stroke();
      }
      g.lineCap = 'butt';
    } else if (m.kind === 'crack') {
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 0.6;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + i;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * m.size * 0.5, Math.sin(a) * m.size * 0.5);
        g.lineTo(Math.cos(a + 0.3) * m.size, Math.sin(a + 0.3) * m.size);
        g.stroke();
      }
    } else if (m.kind === 'zap') {
      g.restore();
      g.save();
      g.globalAlpha = Math.min(1, (m.life / m.max) * 1.6);
      const x2 = m.x2 ?? m.x;
      const y2 = m.y2 ?? m.y;
      const pts: [number, number][] = [[m.x, m.y]];
      const n = 7;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const nx = -(y2 - m.y);
        const ny = x2 - m.x;
        const len = Math.hypot(nx, ny) || 1;
        const off = rnd(-6, 6);
        pts.push([m.x + (x2 - m.x) * t + (nx / len) * off, m.y + (y2 - m.y) * t + (ny / len) * off]);
      }
      pts.push([x2, y2]);
      for (const [w, c] of [
        [3, 'rgba(147,197,253,0.6)'],
        [1.2, '#fde047'],
        [0.5, '#ffffff'],
      ] as const) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineJoin = 'round';
        g.beginPath();
        pts.forEach(([px, py]) => g.lineTo(px, py));
        g.stroke();
      }
    } else if (m.kind === 'arrow') {
      g.strokeStyle = '#8b5a2b';
      g.lineWidth = 1;
      line(g, m.size * 0.3, 0, m.size * 1.4, 0);
      g.fillStyle = '#ef4444';
      g.fillRect(m.size * 1.2, -1, 1.6, 2);
    }
    g.restore();
  }

  private drawParticles(g: CanvasRenderingContext2D) {
    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      g.globalCompositeOperation = ADDITIVE.has(p.kind) ? 'lighter' : 'source-over';
      g.globalAlpha = p.kind === 'smoke' ? a * 0.9 : a;
      g.fillStyle = p.color;
      g.strokeStyle = p.color;
      switch (p.kind) {
        case 'spark': {
          const sp = Math.hypot(p.vx, p.vy);
          const len = Math.min(7, sp * 0.05) + 0.6;
          const ex = p.x - (p.vx / (sp || 1)) * len;
          const ey = p.y - (p.vy / (sp || 1)) * len;
          g.lineCap = 'round';
          g.globalAlpha = a * 0.35;
          g.lineWidth = p.size * 3;
          line(g, p.x, p.y, ex, ey);
          g.globalAlpha = a;
          g.lineWidth = p.size;
          line(g, p.x, p.y, ex, ey);
          g.lineCap = 'butt';
          break;
        }
        case 'glow': {
          const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(0.1, p.size));
          gr.addColorStop(0, p.color);
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(p.x, p.y, Math.max(0.1, p.size), 0, Math.PI * 2);
          g.fill();
          break;
        }
        case 'sparkle': {
          const tw = 0.6 + Math.sin((p.max - p.life) * 25 + p.rot * 3) * 0.4;
          const s = p.size * tw;
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.globalAlpha = a * 0.35;
          g.beginPath();
          g.arc(0, 0, s * 1.2, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = a;
          g.beginPath();
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4;
            const rr = i % 2 ? s * 0.22 : s;
            g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          }
          g.closePath();
          g.fill();
          g.restore();
          break;
        }
        case 'shard':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.beginPath();
          g.moveTo(0, -p.size);
          g.lineTo(p.size * 0.6, p.size * 0.7);
          g.lineTo(-p.size * 0.6, p.size * 0.5);
          g.closePath();
          g.fill();
          g.restore();
          break;
        case 'chip':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
          g.restore();
          break;
        case 'flame': {
          const t = 1 - a;
          g.fillStyle = t < 0.3 ? '#fff3b0' : t < 0.6 ? p.color : '#a83232';
          g.beginPath();
          g.arc(p.x, p.y, p.size * (1 - t * 0.6), 0, Math.PI * 2);
          g.fill();
          break;
        }
        case 'bubble':
          g.lineWidth = 0.4;
          g.beginPath();
          g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          g.stroke();
          break;
        case 'glyph':
          g.font = `700 ${p.size}px ${THEME.font}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(p.glyph ?? '•', p.x, p.y);
          break;
        case 'drop':
          g.beginPath();
          g.ellipse(p.x, p.y, p.size * 0.7, p.size, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, Math.PI * 2);
          g.fill();
          break;
        default:
          g.beginPath();
          g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          g.fill();
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  private drawFloats(g: CanvasRenderingContext2D) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const fl of this.floats) {
      const age = fl.max - fl.life;
      const a = Math.min(1, fl.life / (fl.max * 0.35));
      const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.7 : 1.3 - Math.min(0.3, (age - 0.12) * 2);
      g.globalAlpha = a;
      g.font = `700 ${fl.size * pop}px ${THEME.font}`;
      if (fl.box) {
        const tw = g.measureText(fl.text).width + 6;
        g.fillStyle = fl.box;
        g.strokeStyle = THEME.ink;
        g.lineWidth = 0.8;
        g.beginPath();
        g.roundRect(fl.x - tw / 2, fl.y - fl.size * 0.85, tw, fl.size * 1.7, 2.5);
        g.fill();
        g.stroke();
      }
      g.lineJoin = 'round';
      g.lineWidth = fl.box ? 1 : 2;
      g.strokeStyle = THEME.ink;
      g.strokeText(fl.text, fl.x, fl.y);
      g.fillStyle = fl.color;
      g.fillText(fl.text, fl.x, fl.y);
      if (fl.sub) {
        g.font = `700 ${fl.size * 0.8}px ${THEME.font}`;
        g.strokeText(fl.sub, fl.x, fl.y - fl.size * 1.4);
        g.fillStyle = '#fca5a5';
        g.fillText(fl.sub, fl.x, fl.y - fl.size * 1.4);
      }
    }
    g.globalAlpha = 1;
  }

  private drawAim(g: CanvasRenderingContext2D, b: Battle, aim: AimState) {
    for (const f of b.f) {
      const a = aim.angles[f.side];
      const color = SIDE_COLORS[f.side];
      const pts = aimPath(f.x, f.y, a, f.r, 120);
      g.setLineDash([2.5, 2.5]);
      g.lineDashOffset = -this.time * 12;
      g.strokeStyle = color;
      g.globalAlpha = aim.ready[f.side] ? 0.95 : 0.6;
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(pts[0]!.x, pts[0]!.y);
      for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
      g.stroke();
      g.setLineDash([]);
      for (const p of pts.slice(1, -1)) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
        g.fill();
      }
      const ax = f.x + Math.cos(a) * (f.r + 9);
      const ay = f.y + Math.sin(a) * (f.r + 9);
      g.save();
      g.translate(ax, ay);
      g.rotate(a);
      g.fillStyle = color;
      g.strokeStyle = THEME.ink;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(5, 0);
      g.lineTo(-2.5, -3.8);
      g.lineTo(-1, 0);
      g.lineTo(-2.5, 3.8);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      g.globalAlpha = 1;
      if (aim.ready[f.side]) {
        g.fillStyle = '#22c55e';
        g.beginPath();
        g.arc(f.x + f.r * 0.85, f.y - f.r * 0.85, 3.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.font = `700 4.5px ${THEME.font}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('✓', f.x + f.r * 0.85, f.y - f.r * 0.85 + 0.2);
      }
    }
  }

  private look(f: Fighter, b: Battle) {
    const foe = b.f[f.side === 0 ? 1 : 0];
    const moving = Math.hypot(f.vx, f.vy) > 5;
    const facing =
      f.def.id === 'crossbow' || !moving ? Math.atan2(foe.y - f.y, foe.x - f.x) : Math.atan2(f.vy, f.vx);
    return {
      // Before launch the clock stands still; keep idle animations moving anyway.
      t: b.launched ? b.t : this.time % 3,
      facing,
      heat: f.heat,
      shell: f.shell,
      hiding: b.t < f.hideUntil,
      stored: f.stored,
      hatched: f.hatched,
      lives: f.lives,
      bladeAngle: f.bladeAngle,
      gacha: f.gacha,
      dashing: b.t < f.dashUntil,
      polarity: f.polarity,
      phasing: b.t < f.phaseUntil,
      // Bomb fuse: how much is left before it goes off.
      fuse: f.def.id === 'bomb' ? Math.max(0, f.cd) / 5 : 1,
      puffed: b.t < f.puffUntil,
      spinning: b.t < f.spinUntil,
      stacks: f.bounces,
      masked: f.masked,
      beats: f.beats,
      steals: f.steals,
      foresight: f.foresight,
      stance: f.stance,
      charging: f.chargeUntil > b.t ? 1 - (f.chargeUntil - b.t) / WAVE_CHARGE : 0,
      shielded: b.t < f.barrierUntil,
      jump: f.jumpUntil > b.t ? 1 - (f.jumpUntil - b.t) / JUMP_S : 0,
      face: f.face,
      coin: f.coin,
      aiming: f.aimUntil > b.t ? 1 - (f.aimUntil - b.t) / AIM_S : 0,
      split: f.split,
    };
  }

  /** A tapered comet tail behind fast balls, glowing in the ball's colour. */
  private drawGhosts(g: CanvasRenderingContext2D, f: Fighter, b: Battle) {
    const speed = Math.hypot(f.vx, f.vy);
    if (!b.launched || speed < f.speed * 1.15) return;
    const pts = this.ghosts[f.side]!;
    if (pts.length < 3) return;
    const strength = Math.min(1, (speed / f.speed - 1.15) * 1.2);
    const tail = [{ x: f.x, y: f.y }, ...pts.slice(1)];
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    tail.forEach((p, i) => {
      const q = tail[Math.min(tail.length - 1, i + 1)]!;
      const o = tail[Math.max(0, i - 1)]!;
      const dx = q.x - o.x;
      const dy = q.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      const w = f.r * 0.9 * (1 - i / tail.length);
      left.push([p.x - (dy / d) * w, p.y + (dx / d) * w]);
      right.push([p.x + (dy / d) * w, p.y - (dx / d) * w]);
    });
    const end = tail[tail.length - 1]!;
    const grad = g.createLinearGradient(f.x, f.y, end.x, end.y);
    grad.addColorStop(0, hexA(f.def.color, 0.55 * strength));
    grad.addColorStop(1, hexA(f.def.color, 0));
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = grad;
    g.beginPath();
    left.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i]![0], right[i]![1]);
    g.closePath();
    g.fill();
    // Bright core streak.
    const core = g.createLinearGradient(f.x, f.y, end.x, end.y);
    core.addColorStop(0, `rgba(255,255,255,${0.45 * strength})`);
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = core;
    g.lineWidth = f.r * 0.35;
    g.lineCap = 'round';
    g.beginPath();
    tail.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
    g.lineCap = 'butt';
    g.globalCompositeOperation = 'source-over';
  }

  /** Laser beams and the tornado's spinning wind. */
  private drawBeams(g: CanvasRenderingContext2D, b: Battle) {
    for (const f of b.f) {
      if (f.def.id === 'laser' && b.t < f.laserUntil) {
        const ex = Math.cos(f.laserAngle);
        const ey = Math.sin(f.laserAngle);
        const tx = ex > 0 ? (ARENA.W - f.x) / ex : ex < 0 ? -f.x / ex : Infinity;
        const ty = ey > 0 ? (ARENA.H - f.y) / ey : ey < 0 ? -f.y / ey : Infinity;
        const len = Math.min(tx, ty);
        const x1 = f.x + ex * f.r;
        const y1 = f.y + ey * f.r;
        const x2 = f.x + ex * len;
        const y2 = f.y + ey * len;
        const flick = 0.85 + Math.sin(this.time * 60) * 0.15;
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        for (const [w, c] of [
          [7, 'rgba(239,68,68,0.18)'],
          [3.5, 'rgba(248,113,113,0.55)'],
          [1.4, 'rgba(255,240,240,0.95)'],
        ] as const) {
          g.strokeStyle = c;
          g.lineWidth = w * flick;
          line(g, x1, y1, x2, y2);
        }
        g.lineCap = 'butt';
        g.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.7)
          this.p({
            kind: 'spark',
            x: x2,
            y: y2,
            vx: rnd(-50, 50),
            vy: rnd(-50, 50),
            size: 0.8,
            color: '#fca5a5',
            life: 0.25,
          });
        // Sparks where the beam crosses the enemy.
        const foe = b.f[f.side === 0 ? 1 : 0];
        const along = (foe.x - f.x) * ex + (foe.y - f.y) * ey;
        const off = Math.abs((foe.x - f.x) * ey - (foe.y - f.y) * ex);
        if (along > 0 && off < foe.r && Math.random() < 0.8) {
          this.p({
            kind: 'spark',
            x: foe.x,
            y: foe.y,
            vx: rnd(-60, 60),
            vy: rnd(-60, 60),
            size: 0.9,
            color: '#fecaca',
            life: 0.3,
          });
          this.p({
            kind: 'smoke',
            x: foe.x,
            y: foe.y,
            vy: -10,
            size: 1.5,
            grow: 5,
            color: 'rgba(80,60,70,0.4)',
            life: 0.5,
          });
        }
      }
      if (f.def.id === 'tornado' && b.t < f.spinUntil) {
        g.save();
        g.translate(f.x, f.y);
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(226,232,240,0.45)';
        g.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a0 = this.time * 12 + (i * Math.PI * 2) / 3;
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(0, 0, f.r + 3 + i * 1.6, a0, a0 + 1.6);
          g.stroke();
        }
        g.lineCap = 'butt';
        g.restore();
        g.globalCompositeOperation = 'source-over';
      }
    }
  }

  /** The arena troublemaker that is on: vortex, storm targets and bolts, ice, mushroom. */
  private drawHazards(g: CanvasRenderingContext2D, b: Battle) {
    if (!b.hazard && !b.strikes.length && !this.zaps.length) return;
    // Everything stays inside the arena.
    g.save();
    g.beginPath();
    g.roundRect(0, 0, ARENA.W, ARENA.H, 7);
    g.clip();
    this.drawHazardsInside(g, b);
    g.restore();
  }

  private drawHazardsInside(g: CanvasRenderingContext2D, b: Battle) {
    const h = b.hazard;
    if (h) {
      const fade = Math.min(1, (b.t - h.from) / 0.4, (h.until - b.t) / 0.4);
      const k = Math.max(0, fade);
      if (h.kind === 'vortex') {
        const glow = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, VORTEX_R);
        glow.addColorStop(0, `rgba(10,5,25,${0.85 * k})`);
        glow.addColorStop(0.25, `rgba(124,58,237,${0.45 * k})`);
        glow.addColorStop(1, 'rgba(124,58,237,0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(h.x, h.y, VORTEX_R, 0, Math.PI * 2);
        g.fill();
        // Spiral arms turning in.
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        for (let arm = 0; arm < 4; arm++) {
          g.strokeStyle = `rgba(196,181,253,${0.55 * k})`;
          g.lineWidth = 1.2;
          g.beginPath();
          for (let i = 0; i <= 24; i++) {
            const u = i / 24;
            const a = arm * (Math.PI / 2) + u * 4 - b.t * 3;
            const rr = 3 + u * (VORTEX_R - 6);
            const px = h.x + Math.cos(a) * rr;
            const py = h.y + Math.sin(a) * rr;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.stroke();
        }
        g.lineCap = 'butt';
        g.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.5) {
          const a = rnd(0, Math.PI * 2);
          const rr = VORTEX_R * rnd(0.7, 1);
          this.p({
            kind: 'sparkle',
            x: h.x + Math.cos(a) * rr,
            y: h.y + Math.sin(a) * rr,
            vx: -Math.cos(a) * 40 - Math.sin(a) * 25,
            vy: -Math.sin(a) * 40 + Math.cos(a) * 25,
            size: rnd(0.8, 1.6),
            color: pick(['#c4b5fd', '#f0abfc']),
            life: 0.6,
            drag: 0,
          });
        }
      } else if (h.kind === 'ice') {
        g.fillStyle = `rgba(186,230,253,${0.22 * k})`;
        g.beginPath();
        g.roundRect(0, 0, ARENA.W, ARENA.H, 7);
        g.fill();
        // Frosty sheen lines.
        g.strokeStyle = `rgba(255,255,255,${0.18 * k})`;
        g.lineWidth = 0.6;
        for (let i = 0; i < 7; i++) {
          const y0 = ((i * 23 + b.t * 6) % (ARENA.H + 40)) - 20;
          line(g, 0, y0, ARENA.W, y0 - 26);
        }
      } else if (h.kind === 'lightning') {
        g.fillStyle = `rgba(15,10,40,${0.3 * k})`;
        g.beginPath();
        g.roundRect(0, 0, ARENA.W, ARENA.H, 7);
        g.fill();
      } else if (h.kind === 'mushroom' && b.mushroom) {
        const m = b.mushroom;
        const bob = Math.sin(b.t * 6) * 1;
        const s = MUSHROOM_R * Math.min(1, (b.t - h.from) / 0.3);
        g.globalCompositeOperation = 'lighter';
        const halo = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, s * 3.2);
        halo.addColorStop(0, 'rgba(253,224,71,0.55)');
        halo.addColorStop(1, 'rgba(253,224,71,0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(m.x, m.y, s * 3.2, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        g.save();
        g.translate(m.x, m.y + bob);
        g.strokeStyle = THEME.ink;
        g.lineWidth = 0.6;
        g.fillStyle = '#fef3c7';
        g.beginPath();
        g.roundRect(-s * 0.35, -s * 0.1, s * 0.7, s * 0.9, s * 0.2);
        g.fill();
        g.stroke();
        g.fillStyle = '#ef4444';
        g.beginPath();
        g.ellipse(0, -s * 0.15, s, s * 0.7, 0, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#ffffff';
        for (const [dx, dy, rr] of [
          [-0.45, -0.45, 0.18],
          [0.15, -0.65, 0.16],
          [0.55, -0.35, 0.14],
        ] as const) {
          g.beginPath();
          g.arc(dx * s, dy * s, rr * s, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
    }
    // Lightning targets: a warning ring that fills up, then the bolt.
    for (const st of b.strikes) {
      const k = Math.min(1, (b.t - st.from) / (st.at - st.from));
      const blink = Math.floor(b.t * (6 + k * 14)) % 2 === 0;
      g.strokeStyle = `rgba(250,204,21,${blink ? 0.95 : 0.5})`;
      g.lineWidth = 0.9;
      g.setLineDash([2, 1.6]);
      g.beginPath();
      g.arc(st.x, st.y, STRIKE_R, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = `rgba(250,204,21,${0.1 + k * 0.25})`;
      g.beginPath();
      g.arc(st.x, st.y, STRIKE_R * k, 0, Math.PI * 2);
      g.fill();
    }
    for (const z of this.zaps) {
      const a = z.life / z.max;
      g.globalCompositeOperation = 'lighter';
      for (const [w, c] of [
        [4, `rgba(250,204,21,${0.5 * a})`],
        [1.4, `rgba(255,255,255,${a})`],
      ] as const) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(z.x + Math.sin(z.seed) * 10, -4);
        for (let i = 1; i <= 7; i++) {
          const u = i / 7;
          const jag = i === 7 ? 0 : Math.sin(z.seed * (i + 1) * 3.7) * 7 * (1 - u * 0.5);
          g.lineTo(z.x + jag + Math.sin(z.seed) * 10 * (1 - u), -4 + (z.y + 4) * u);
        }
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
    }
  }

  /** Meteor targets shrink in; the meteor streaks down onto them. */
  private drawMeteors(g: CanvasRenderingContext2D, b: Battle) {
    for (const m of b.meteors) {
      const k = Math.min(1, (b.t - m.from) / (m.at - m.from));
      g.strokeStyle = `rgba(165,180,252,${0.4 + k * 0.5})`;
      g.lineWidth = 0.8;
      g.setLineDash([2, 2]);
      g.beginPath();
      g.arc(m.x, m.y, 16 * (1.4 - k * 0.4), 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = `rgba(129,140,248,${0.12 + k * 0.2})`;
      g.beginPath();
      g.arc(m.x, m.y, 16 * k, 0, Math.PI * 2);
      g.fill();
      // The falling rock: comes in from the top-right.
      const sx = m.x + (1 - k) * 60;
      const sy = m.y - (1 - k) * 110;
      g.globalCompositeOperation = 'lighter';
      const trail = g.createLinearGradient(sx, sy, sx + 18, sy - 32);
      trail.addColorStop(0, 'rgba(253,224,71,0.9)');
      trail.addColorStop(1, 'rgba(129,140,248,0)');
      g.strokeStyle = trail;
      g.lineWidth = 4;
      g.lineCap = 'round';
      line(g, sx, sy, sx + 18, sy - 32);
      g.lineCap = 'butt';
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#4c1d95';
      g.strokeStyle = THEME.ink;
      g.lineWidth = 0.6;
      g.beginPath();
      g.arc(sx, sy, 3, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }

  private drawFighter(g: CanvasRenderingContext2D, f: Fighter, b: Battle) {
    const r = f.r;
    const t = b.t;
    g.save();
    g.translate(f.x, f.y);
    // Soft team-coloured light under the ball.
    const under = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2);
    under.addColorStop(0, hexA(SIDE_COLORS[f.side], 0.28));
    under.addColorStop(1, hexA(SIDE_COLORS[f.side], 0));
    g.fillStyle = under;
    g.beginPath();
    g.arc(0, 0, r * 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.ellipse(1.2, r * 0.95, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    // A kangaroo in mid-leap rises off its shadow and looms larger.
    if (f.jumpUntil > t) {
      const lift = Math.sin((1 - (f.jumpUntil - t) / JUMP_S) * Math.PI);
      g.translate(0, -lift * 16);
      g.scale(1 + lift * 0.45, 1 + lift * 0.45);
    }
    // Team ring with HP.
    const pct = Math.max(0, f.hp / f.maxHp);
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, r + 2.5, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = SIDE_COLORS[f.side];
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 0, r + 2.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    g.stroke();
    g.lineCap = 'butt';
    // Squash and stretch along the last impact.
    const sq = this.squash[f.side]!;
    if (sq.amt > 0.01) {
      g.rotate(sq.angle);
      g.scale(1 - sq.amt, 1 + sq.amt * 0.6);
      g.rotate(-sq.angle);
    }
    if (t < f.invulnUntil && Math.floor(t * 14) % 2 === 0) g.globalAlpha = 0.45;
    drawBallArt(g, f.def.id, r, this.look(f, b));
    g.globalAlpha = 1;
    if (this.flashHit[f.side] > 0) {
      g.fillStyle = `rgba(255,255,255,${(this.flashHit[f.side] / 0.12) * 0.6})`;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
    }
    if (t < f.frozenUntil) {
      const grad = g.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, 'rgba(224,247,255,0.75)');
      grad.addColorStop(1, 'rgba(125,211,252,0.45)');
      g.fillStyle = grad;
      g.strokeStyle = '#f0fbff';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(-r - 2.5, -r - 2.5, r * 2 + 5, r * 2 + 5, 3);
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      line(g, -r, -r * 0.3, -r * 0.3, -r);
      line(g, -r * 0.6, r * 0.2, r * 0.2, -r * 0.6);
    } else if (f.chill > 0 && t < f.chillUntil) {
      g.fillStyle = `rgba(165,233,255,${0.22 * f.chill})`;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
    }
    if (t < f.trappedUntil) {
      const wob = Math.sin(this.time * 9) * 0.6;
      const grad = g.createRadialGradient(-r * 0.4, -r * 0.4, 1, 0, 0, r * 1.5);
      grad.addColorStop(0, 'rgba(255,255,255,0.55)');
      grad.addColorStop(1, 'rgba(147,197,253,0.3)');
      g.fillStyle = grad;
      g.strokeStyle = 'rgba(224,247,255,0.95)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(0, 0, r * 1.45 + wob, r * 1.45 - wob, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    if (t < f.stunUntil) {
      g.fillStyle = THEME.gold;
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        star(g, Math.cos(a) * r * 1.1, -r - 2 + Math.sin(a) * r * 0.35, 1.7);
      }
    }
    g.restore();
  }
}

function easeOut(t: number) {
  return 1 - (1 - t) * (1 - t);
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

/** #rrggbb with an alpha. */
function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}
