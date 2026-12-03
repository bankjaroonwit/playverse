/**
 * Falling Floor rules (pure, unit-tested). See README.md.
 * A floor of tiles over the void. Tiles crack when you stand on them too long — and at
 * random, faster and faster. One button: while you hold it you walk where your arrow
 * points; let go and the arrow slowly turns. Shove others onto cracked tiles!
 * Units: one tile = 1.
 */
export interface Vec {
  x: number;
  y: number;
}

export const RADIUS = 0.3;
export const WALK_SPEED = 3.1;
export const TURN_SPEED = 2.6;
export const CRACK_MS = 650;
/** No tile wears for the first moments of a round, so nobody falls while finding the button. */
export const START_GRACE_MS = 2500;

export function gridSize(tiny: boolean): { cols: number; rows: number } {
  return tiny ? { cols: 7, rows: 4 } : { cols: 9, rows: 5 };
}

/** Seconds a tile bears weight before it starts to crack. */
export function standLimitMs(fast: boolean): number {
  return fast ? 1100 : 1800;
}

/** Gap between random cracks: 2.4 s at first, down to 0.55 s. */
export function randomCrackGap(elapsedMs: number, fast: boolean): number {
  return Math.round(Math.max(550, 2400 - elapsedMs / 22) * (fast ? 0.7 : 1));
}

/** Tile index under a point, or -1 off the floor. */
export function tileIndex(p: Vec, cols: number, rows: number): number {
  if (p.x < 0 || p.y < 0 || p.x >= cols || p.y >= rows) return -1;
  return Math.floor(p.y) * cols + Math.floor(p.x);
}

/** Spawn points spread across the floor for `n` players. */
export function spawns(n: number, cols: number, rows: number): Vec[] {
  const pts: Vec[] = [
    { x: 1.5, y: rows - 1.5 },
    { x: cols - 1.5, y: 1.5 },
    { x: 1.5, y: 1.5 },
    { x: cols - 1.5, y: rows - 1.5 },
  ];
  return n === 1 ? [{ x: cols / 2, y: rows / 2 }] : pts.slice(0, n);
}

/** Approach the wanted velocity; `grip` is lower on ice. */
export function approach(v: Vec, want: Vec, grip: number, sec: number): Vec {
  const k = Math.min(1, grip * sec);
  return { x: v.x + (want.x - v.x) * k, y: v.y + (want.y - v.y) * k };
}

/**
 * Push two overlapping blobs apart and bounce their velocities along the contact
 * normal (equal masses, a little extra kick so shoves feel strong).
 */
export function collide(a: { p: Vec; v: Vec }, b: { p: Vec; v: Vec }, r = RADIUS): boolean {
  const dx = b.p.x - a.p.x;
  const dy = b.p.y - a.p.y;
  const d = Math.hypot(dx, dy);
  if (d >= r * 2 || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const push = (r * 2 - d) / 2;
  a.p.x -= nx * push;
  a.p.y -= ny * push;
  b.p.x += nx * push;
  b.p.y += ny * push;
  const rel = (a.v.x - b.v.x) * nx + (a.v.y - b.v.y) * ny;
  if (rel > 0) {
    const j = rel * 1.35;
    a.v.x -= nx * j;
    a.v.y -= ny * j;
    b.v.x += nx * j;
    b.v.y += ny * j;
  }
  return true;
}
