/**
 * Rage Quit rules (pure, unit-tested). See README.md.
 * A deliberately mean precision platformer: short handmade levels full of fake floors,
 * hidden spikes, saws and blinking blocks. Die as often as you like — the clock is the
 * real enemy. Tile units, y pointing DOWN (row 0 at the top).
 */
export const COLS = 24;
export const ROWS = 12;
export const GRAVITY = 45;
export const JUMP_V = 15;
/** Letting go early caps the rise speed: a short hop clears one tile, not two. */
export const RELEASE_CAP = 10;
export const SPRING_V = 21;
export const RUN = 7;
export const MAX_FALL = 22;
export const PW = 0.7;
export const PH = 0.9;
export const COYOTE_MS = 90;
export const BUFFER_MS = 120;
export const FAKE_MS = 300;
export const TROLL_RANGE = 1.6;
export const BLINK_ON_MS = 1600;
export const BLINK_OFF_MS = 900;
export const SAW_SPEED = 3.2;

export interface Saw {
  x: number;
  y: number;
  dir: 1 | -1;
}

export interface Level {
  grid: string[][];
  start: { x: number; y: number };
  saws: Saw[];
}

export function parseLevel(map: readonly string[]): Level {
  const grid = map.map((row) => row.split(''));
  let start = { x: 1, y: 10 };
  const saws: Saw[] = [];
  grid.forEach((row, r) =>
    row.forEach((ch, c) => {
      if (ch === 'P') {
        start = { x: c + 0.5, y: r + 1 };
        row[c] = '.';
      }
      if (ch === 'o') {
        saws.push({ x: c + 0.5, y: r + 0.5, dir: 1 });
        row[c] = '.';
      }
    }),
  );
  return { grid, start, saws };
}

export interface World {
  level: Level;
  /** Fake tiles: when they were first touched. */
  fakeTouched: Map<string, number>;
  /** Troll spikes that have popped up. */
  trolls: Set<string>;
  timeMs: number;
}

export function blinkOn(timeMs: number): boolean {
  return timeMs % (BLINK_ON_MS + BLINK_OFF_MS) < BLINK_ON_MS;
}

const key = (c: number, r: number) => `${c},${r}`;

export function tileAt(w: World, c: number, r: number): string {
  if (r < 0 || c < 0 || c >= COLS) return '#'; // walls left/right/top
  if (r >= ROWS) return '.'; // falling out of the bottom
  return w.level.grid[r]![c]!;
}

export function isSolid(w: World, c: number, r: number): boolean {
  const t = tileAt(w, c, r);
  if (t === '#' || t === 'S') return true;
  if (t === 'F') {
    const at = w.fakeTouched.get(key(c, r));
    return at === undefined || w.timeMs - at < FAKE_MS;
  }
  if (t === 'D') return blinkOn(w.timeMs);
  return false;
}

export interface Player {
  x: number;
  /** Feet position. */
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  lastGround: number;
  jumpPressedAt: number;
  facing: 1 | -1;
  /** Rising from a jump (only jumps can be cut short; spring launches cannot). */
  jumping: boolean;
}

export function spawn(level: Level): Player {
  return {
    x: level.start.x,
    y: level.start.y,
    vx: 0,
    vy: 0,
    grounded: true,
    lastGround: 0,
    jumpPressedAt: -9999,
    facing: 1,
    jumping: false,
  };
}

export interface Input {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
}

export type Event = 'jump' | 'spring' | 'die' | 'goal' | 'crumble';

/** Overlap of the player box with tile (c, r). */
function overlapsTile(p: Player, c: number, r: number, inset = 0): boolean {
  return (
    p.x - PW / 2 + inset < c + 1 && p.x + PW / 2 - inset > c && p.y - PH + inset < r + 1 && p.y - inset > r
  );
}

/** Advance one fixed step. Mutates world timers/trolls/fakes; returns the new player and events. */
export function stepPlayer(w: World, p0: Player, input: Input, dtMs: number): { p: Player; events: Event[] } {
  const dt = dtMs / 1000;
  const p = { ...p0 };
  const events: Event[] = [];
  w.timeMs += dtMs;

  // Horizontal
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.vx = dir * RUN;
  if (dir) p.facing = dir as 1 | -1;
  p.x += p.vx * dt;
  // Resolve X against solids
  for (let r = Math.floor(p.y - PH); r <= Math.floor(p.y - 0.001); r++) {
    if (p.vx > 0 && isSolid(w, Math.floor(p.x + PW / 2), r)) p.x = Math.floor(p.x + PW / 2) - PW / 2 - 0.001;
    if (p.vx < 0 && isSolid(w, Math.floor(p.x - PW / 2), r))
      p.x = Math.floor(p.x - PW / 2) + 1 + PW / 2 + 0.001;
  }

  // Jump (buffered + coyote)
  const canJump = p.grounded || w.timeMs - p.lastGround <= COYOTE_MS;
  if (w.timeMs - p.jumpPressedAt <= BUFFER_MS && canJump) {
    p.vy = -JUMP_V;
    p.grounded = false;
    p.lastGround = -9999;
    p.jumpPressedAt = -9999;
    p.jumping = true;
    events.push('jump');
  }
  if (p.jumping && !input.jumpHeld && p.vy < -RELEASE_CAP) p.vy = -RELEASE_CAP;
  if (p.vy >= 0) p.jumping = false;

  // Vertical
  p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
  p.y += p.vy * dt;
  p.grounded = false;
  const left = Math.floor(p.x - PW / 2 + 0.001);
  const right = Math.floor(p.x + PW / 2 - 0.001);
  if (p.vy >= 0) {
    const r = Math.floor(p.y);
    for (let c = left; c <= right; c++) {
      if (!isSolid(w, c, r)) continue;
      if (p.y - p.vy * dt <= r + 0.001) {
        p.y = r;
        p.grounded = true;
        p.lastGround = w.timeMs;
        if (tileAt(w, c, r) === 'S') {
          p.vy = -SPRING_V;
          p.jumping = false;
          p.grounded = false;
          events.push('spring');
        } else p.vy = 0;
        if (tileAt(w, c, r) === 'F' && !w.fakeTouched.has(key(c, r))) {
          w.fakeTouched.set(key(c, r), w.timeMs);
          events.push('crumble');
        }
      }
    }
  } else {
    const r = Math.floor(p.y - PH);
    for (let c = left; c <= right; c++)
      if (isSolid(w, c, r)) {
        p.y = r + 1 + PH;
        p.vy = 0;
      }
  }

  // Trolls pop up when you get close.
  w.level.grid.forEach((row, r) =>
    row.forEach((ch, c) => {
      if (ch === 'T' && Math.abs(c + 0.5 - p.x) < TROLL_RANGE && Math.abs(r + 0.5 - (p.y - PH / 2)) < 2)
        w.trolls.add(key(c, r));
    }),
  );

  // Saws slide between walls.
  for (const s of w.level.saws) {
    s.x += s.dir * SAW_SPEED * dt;
    const c = Math.floor(s.x + s.dir * 0.45);
    if (isSolid(w, c, Math.floor(s.y)) || c < 0 || c >= COLS) s.dir = s.dir === 1 ? -1 : 1;
  }

  // Hazards and goal
  const cx0 = Math.floor(p.x - PW / 2);
  const cx1 = Math.floor(p.x + PW / 2);
  for (let r = Math.floor(p.y - PH); r <= Math.floor(p.y - 0.001); r++)
    for (let c = cx0; c <= cx1; c++) {
      const t = tileAt(w, c, r);
      const spike = t === '^' || t === 'v' || (t === 'T' && w.trolls.has(key(c, r)));
      if (spike && overlapsTile(p, c, r, 0.18)) events.push('die');
      if (t === 'G' && overlapsTile(p, c, r)) events.push('goal');
    }
  for (const s of w.level.saws)
    if (Math.hypot(s.x - p.x, s.y - (p.y - PH / 2)) < 0.42 + PW / 2) events.push('die');
  if (p.y - PH > ROWS + 1) events.push('die');
  return { p, events };
}

/** Points for clearing a level: 1000 + up to 400 for speed (−10 per second spent). */
export function levelPoints(secondsSpent: number): number {
  return 1000 + Math.max(0, Math.round(400 - secondsSpent * 10));
}
