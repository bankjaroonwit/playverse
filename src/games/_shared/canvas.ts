/**
 * Canvas helper for the 2D skill games: keeps the bitmap matched to the element's CSS
 * size (devicePixelRatio capped at 2) and returns a context already scaled to CSS pixels.
 */
export function prepareCanvas(
  canvas: HTMLCanvasElement | null,
): { g: CanvasRenderingContext2D; w: number; h: number } | null {
  if (!canvas) return null;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bw = Math.max(1, Math.round(rect.width * dpr));
  const bh = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w: rect.width, h: rect.height };
}

/** Cosmetic randomness (particles, shake) that must not consume the seeded game RNG. */
export const fx = (min: number, max: number) => min + Math.random() * (max - min);

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

export function burst(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
  speed: number,
): void {
  for (let i = 0; i < count; i++) {
    const a = fx(0, Math.PI * 2);
    const v = fx(speed * 0.3, speed);
    const max = fx(0.3, 0.7);
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, size: fx(2, 5), color });
  }
  if (list.length > 300) list.splice(0, list.length - 300);
}

/** Advance and draw particles (pixel units); returns the survivors. */
export function stepParticles(g: CanvasRenderingContext2D, list: Particle[], sec: number): Particle[] {
  const out: Particle[] = [];
  for (const p of list) {
    p.x += p.vx * sec;
    p.y += p.vy * sec;
    p.vy += 300 * sec;
    p.life -= sec;
    if (p.life <= 0) continue;
    g.globalAlpha = p.life / p.max;
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    g.fill();
    out.push(p);
  }
  g.globalAlpha = 1;
  return out;
}
