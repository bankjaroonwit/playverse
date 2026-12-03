import type { GameContext, GameInstance } from '@/core/game/contract';

/**
 * Lifecycle Lab — developer test fixture, NOT one of the 20 games.
 * Exercises every platform hook a real game will use: canvas + DPR, host resize,
 * multi-pointer input, game-time timers, frame loop, HUD timer, scoring, finish,
 * pause/resume/reset/dispose. Bubbles float up; tap them before time runs out.
 */
interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  color: string;
}

interface Pop {
  x: number;
  y: number;
  age: number;
  color: string;
}

const COLORS = ['#ff4d6d', '#3d7bff', '#ffb703', '#22c58b', '#9b5de5', '#ff7f11'];

/** GameModule entry point: a game's index module exports `mount`. */
export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const durationMs = Number(ctx.settings.duration ?? '30') * 1000;
  const player = ctx.players[0];
  if (!player) throw new Error('Lifecycle Lab needs one player');

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(canvas);
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Canvas 2D not supported');

  let width = 0;
  let height = 0;
  let bubbles: Bubble[] = [];
  let pops: Pop[] = [];
  let score = 0;
  let misses = 0;
  let frames = 0;
  let pauses = 0;
  let running = false;
  let cancelSpawner: (() => void) | null = null;

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const b of bubbles) b.x = Math.min(Math.max(b.x, b.r), Math.max(width - b.r, b.r));
    draw();
  };

  const spawn = () => {
    const r = ctx.rng.range(22, 40);
    bubbles.push({
      x: ctx.rng.range(r, Math.max(width - r, r)),
      y: height + r,
      r,
      vy: ctx.rng.range(60, 140) * (1 + ctx.timer.now() / durationMs), // speeds up over time
      color: ctx.rng.pick(COLORS),
    });
  };

  const draw = () => {
    g.clearRect(0, 0, width, height);
    for (const b of bubbles) {
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      g.fillStyle = b.color;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#231942';
      g.stroke();
      g.beginPath();
      g.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.2, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fill();
    }
    for (const p of pops) {
      const t = p.age / 300;
      g.beginPath();
      g.arc(p.x, p.y, 20 + t * 30, 0, Math.PI * 2);
      g.strokeStyle = p.color;
      g.globalAlpha = 1 - t;
      g.lineWidth = 4;
      g.stroke();
      g.globalAlpha = 1;
    }
    // Debug readout — this is a test fixture.
    g.fillStyle = '#5a5277';
    g.font = '12px Kanit, system-ui, sans-serif';
    g.textBaseline = 'top';
    const lines = [
      `${ctx.orientation} ${Math.round(width)}×${Math.round(height)}`,
      `game time ${(ctx.timer.now() / 1000).toFixed(1)}s · frames ${frames}`,
      `pauses ${pauses} · bubbles ${bubbles.length} · misses ${misses}`,
    ];
    lines.forEach((line, i) => g.fillText(line, 10, 10 + i * 16));
  };

  ctx.disposer.observeResize(host, resize);

  ctx.disposer.listen(canvas, 'pointerdown', (e: PointerEvent) => {
    if (!running) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Topmost bubble first.
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]!;
      if ((x - b.x) ** 2 + (y - b.y) ** 2 <= (b.r + 8) ** 2) {
        bubbles.splice(i, 1);
        pops.push({ x: b.x, y: b.y, age: 0, color: b.color });
        score += 1;
        ctx.reportScore(player.id, 1);
        return;
      }
    }
    misses += 1;
  });

  ctx.onFrame((dt, now) => {
    frames += 1;
    const step = dt / 1000;
    for (const b of bubbles) b.y -= b.vy * step;
    bubbles = bubbles.filter((b) => b.y + b.r > 0);
    for (const p of pops) p.age += dt;
    pops = pops.filter((p) => p.age < 300);
    ctx.hud.setTimer(Math.max(0, durationMs - now));
    draw();
    if (now >= durationMs) {
      running = false;
      ctx.hud.setTimer(0);
      ctx.finish({
        rankings: [{ playerId: player.id, rawScore: score, placement: 1 }],
        scoreUnit: 'points',
        stats: { pops: score, misses, frames, pauses },
      });
    }
  });

  const clearRound = () => {
    cancelSpawner?.();
    cancelSpawner = null;
    bubbles = [];
    pops = [];
    score = 0;
    misses = 0;
    frames = 0;
  };

  return {
    start() {
      running = true;
      ctx.hud.setTimer(durationMs);
      for (let i = 0; i < 3; i++) spawn();
      cancelSpawner = ctx.timer.every(550, spawn);
    },
    pause() {
      running = false;
      pauses += 1;
    },
    resume() {
      running = true;
    },
    reset() {
      // The platform already cancelled pending timers and reset game time.
      running = false;
      clearRound();
      pauses = 0;
      draw();
    },
    dispose() {
      running = false;
      clearRound();
    },
  };
}
