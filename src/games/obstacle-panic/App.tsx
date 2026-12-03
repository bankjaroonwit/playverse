import { useEffect, useRef } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import type { GameAppProps } from '../_shared/react';
import { burst, fx, prepareCanvas, stepParticles, type Particle } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import { DISPLAY, INK } from '../_shared/ui';
import {
  GROUND,
  HIT_GRACE_MS,
  JUMP_V,
  PANIC_EVENTS,
  PANIC_MS,
  PLAYER_W,
  controlFor,
  makeObstacle,
  obstacleGap,
  overlaps,
  panicGap,
  playerBox,
  rollObstacle,
  runScore,
  runSpeed,
  stepJump,
  type Obstacle,
  type PanicEvent,
  viewScale,
} from './logic';

const T = {
  th: {
    jump: '⬆ กระโดด',
    duck: '⬇ ก้ม (กดค้าง)',
    swap: '🔀 ปุ่มสลับข้าง!',
    dark: '🌑 ไฟดับ!',
    turbo: '⚡ เทอร์โบ!',
  },
  en: {
    jump: '⬆ Jump',
    duck: '⬇ Duck (hold)',
    swap: '🔀 Controls swapped!',
    dark: '🌑 Lights out!',
    turbo: '⚡ Turbo!',
  },
} as const;

function Play({ ctx, player, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const canvas = useRef<HTMLCanvasElement>(null);
  const runningRef = useLatest(running);
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);
  const input = useRef<{ jump: () => void; duck: (on: boolean) => void; swapped: () => boolean }>({
    jump: () => {},
    duck: () => {},
    swapped: () => false,
  });
  const duckPointers = useRef(new Set<number>());

  useEffect(() => {
    const mods = {
      chaos: ctx.modifiers.includes('chaos'),
      oneHit: ctx.modifiers.includes('oneHit'),
      night: ctx.modifiers.includes('night'),
    };
    const maxLives = mods.oneHit ? 1 : 3;
    let y = GROUND;
    let vy = 0;
    let grounded = true;
    let ducking = false;
    let elapsed = 0;
    let distance = 0;
    let coins = 0;
    let lives = maxLives;
    let hitAt = -99_999;
    let over = false;
    let nextObstacle = 1.2;
    let nextPanic = panicGap(ctx.rng, mods.chaos);
    let panic: { kind: PanicEvent; until: number } | null = null;
    let obstacles: Obstacle[] = [];
    let parts: Particle[] = [];
    let shake = 0;
    let bannerT = 0;
    let lastScore = -1;
    const hills = Array.from({ length: 8 }, (_, i) => ({ x: i * 0.6 + fx(0, 0.3), h: fx(0.08, 0.2) }));

    input.current = {
      jump: () => {
        if (over || !runningRef.current || !grounded) return;
        vy = -JUMP_V;
        grounded = false;
        ctx.audio.play('tap');
      },
      duck: (on) => {
        ducking = on && !over;
      },
      swapped: () => panic?.kind === 'swap',
    };

    const off = ctx.onFrame((dt) => {
      const view = prepareCanvas(canvas.current);
      if (!view) return;
      const { g, w, h } = view;
      const sec = dt / 1000;
      const { U, offY } = viewScale(w, h);
      const worldW = w / U;
      if (!over) {
        elapsed += dt;
        if (panic && elapsed >= panic.until) panic = null;
        if (!panic && elapsed / 1000 >= nextPanic) {
          const kind = mods.night ? ctx.rng.pick(['swap', 'turbo'] as const) : ctx.rng.pick(PANIC_EVENTS);
          panic = { kind, until: elapsed + PANIC_MS };
          nextPanic = elapsed / 1000 + PANIC_MS / 1000 + panicGap(ctx.rng, mods.chaos);
          bannerT = 1.6;
          ctx.audio.play('countdown');
          ctx.haptics.vibrate('medium');
        }
        const speed = runSpeed(elapsed, panic?.kind === 'turbo');
        distance += speed * sec;
        const j = stepJump(y, vy, sec);
        y = j.y;
        vy = j.vy;
        if (j.grounded && !grounded) burst(parts, 0.39 * U, GROUND * U, '#c9a27e', 6, 120);
        grounded = j.grounded;

        nextObstacle -= sec;
        if (nextObstacle <= 0) {
          obstacles.push(makeObstacle(rollObstacle(ctx.rng, elapsed), worldW + 0.1));
          nextObstacle = obstacleGap(ctx.rng, elapsed);
        }
        for (const o of obstacles) o.x -= speed * sec * (o.kind === 'bird' ? 1.25 : 1);
        const me = playerBox(y, ducking && grounded);
        obstacles = obstacles.filter((o) => {
          if (o.x + o.w < -0.2) return false;
          if (!overlaps(me, o)) return true;
          if (o.kind === 'coin') {
            coins += 1;
            burst(parts, (o.x + o.w / 2) * U, (o.y + o.h / 2) * U, '#ffc93c', 10, 180);
            ctx.audio.play('score');
            return false;
          }
          if (elapsed - hitAt > HIT_GRACE_MS) {
            hitAt = elapsed;
            lives -= 1;
            shake = 10;
            burst(parts, (me.x + me.w / 2) * U, (me.y + me.h / 2) * U, player.color.hex, 18, 260);
            ctx.audio.play('miss');
            ctx.haptics.vibrate('heavy');
            if (lives <= 0) {
              over = true;
              ctx.timer.after(800, () => endRef.current(runScore(distance, coins), { coins }));
            }
          }
          return true;
        });
        const score = runScore(distance, coins);
        if (score !== lastScore) {
          lastScore = score;
          scoreRef.current(score);
        }
      }

      // ---- draw ----
      shake = Math.max(0, shake - sec * 40);
      bannerT = Math.max(0, bannerT - sec);
      g.save();
      if (shake) g.translate(fx(-shake, shake), fx(-shake, shake));
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, panic?.kind === 'turbo' ? '#ffb37a' : '#8fd3ff');
      sky.addColorStop(1, '#fff3dc');
      g.fillStyle = sky;
      g.fillRect(-20, -20, w + 40, h + 40);
      g.translate(0, offY);
      // Parallax hills
      g.fillStyle = '#b8e3a1';
      for (const hl of hills) {
        const span = worldW + 1.2;
        const hx = ((((hl.x - distance * 0.3) % span) + span) % span) - 0.6;
        g.beginPath();
        g.ellipse(hx * U, GROUND * U, 0.45 * U, hl.h * 2 * U, 0, Math.PI, 0);
        g.fill();
      }
      // Ground with moving stripes
      g.fillStyle = '#e0b07e';
      g.fillRect(0, GROUND * U, w, h);
      g.fillStyle = '#c99868';
      for (let sx = -((distance * U) % 40); sx < w; sx += 40) g.fillRect(sx, GROUND * U + 8, 20, 6);
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, GROUND * U);
      g.lineTo(w, GROUND * U);
      g.stroke();

      for (const o of obstacles) {
        const ox = o.x * U;
        const oy = o.y * U;
        const ow = o.w * U;
        const oh = o.h * U;
        g.strokeStyle = INK;
        g.lineWidth = 3;
        if (o.kind === 'crate') {
          g.fillStyle = '#c98b4a';
          g.fillRect(ox, oy, ow, oh);
          g.strokeRect(ox, oy, ow, oh);
          g.beginPath();
          g.moveTo(ox, oy);
          g.lineTo(ox + ow, oy + oh);
          g.moveTo(ox + ow, oy);
          g.lineTo(ox, oy + oh);
          g.stroke();
        } else if (o.kind === 'spikes') {
          g.fillStyle = '#9aa3b5';
          g.beginPath();
          const n = 4;
          g.moveTo(ox, oy + oh);
          for (let i = 0; i < n; i++) {
            g.lineTo(ox + (ow * (i + 0.5)) / n, oy);
            g.lineTo(ox + (ow * (i + 1)) / n, oy + oh);
          }
          g.closePath();
          g.fill();
          g.stroke();
        } else if (o.kind === 'bar') {
          // A striped beam hanging on chains: duck under it.
          g.strokeStyle = '#6c757d';
          g.setLineDash([5, 4]);
          g.beginPath();
          g.moveTo(ox + ow * 0.15, 0);
          g.lineTo(ox + ow * 0.15, oy);
          g.moveTo(ox + ow * 0.85, 0);
          g.lineTo(ox + ow * 0.85, oy);
          g.stroke();
          g.setLineDash([]);
          g.strokeStyle = INK;
          g.fillStyle = '#ffc93c';
          g.fillRect(ox, oy, ow, oh);
          g.fillStyle = INK;
          for (let sx = ox; sx < ox + ow; sx += 22) g.fillRect(sx, oy, 11, oh);
          g.strokeRect(ox, oy, ow, oh);
        } else {
          g.font = `${oh * 1.2}px sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          const bob = o.kind === 'bird' ? Math.sin(elapsed / 120) * 4 : Math.sin(elapsed / 200) * 3;
          g.fillText(o.kind === 'bird' ? '🐦' : '🪙', ox + ow / 2, oy + oh / 2 + bob);
        }
      }

      // Runner
      const blink = elapsed - hitAt < HIT_GRACE_MS && Math.floor(elapsed / 90) % 2 === 0;
      if (!blink) {
        const me = playerBox(y, ducking && grounded);
        const px = me.x * U;
        const py = me.y * U;
        const pw = PLAYER_W * U;
        const ph = me.h * U;
        g.fillStyle = player.color.hex;
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(px, py, pw, ph, pw * 0.4);
        g.fill();
        g.stroke();
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(px + pw * 0.68, py + Math.min(ph * 0.3, pw * 0.35), pw * 0.18, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(px + pw * 0.74, py + Math.min(ph * 0.3, pw * 0.35), pw * 0.08, 0, Math.PI * 2);
        g.fill();
        // Legs scurry while grounded
        if (grounded && !over) {
          const k = Math.sin(elapsed / 60) * pw * 0.2;
          g.beginPath();
          g.moveTo(px + pw * 0.3, py + ph);
          g.lineTo(px + pw * 0.3 + k, py + ph + 6);
          g.moveTo(px + pw * 0.7, py + ph);
          g.lineTo(px + pw * 0.7 - k, py + ph + 6);
          g.stroke();
        }
      }
      parts = stepParticles(g, parts, sec);

      // Lights out: only a circle around the runner is visible.
      if (mods.night || panic?.kind === 'dark') {
        const cx = 0.39 * U;
        const cy = (y - 0.08) * U;
        const grad = g.createRadialGradient(cx, cy, 0.18 * U, cx, cy, 0.45 * U);
        grad.addColorStop(0, 'rgba(10,6,30,0)');
        grad.addColorStop(1, 'rgba(10,6,30,0.96)');
        g.fillStyle = grad;
        g.fillRect(-20, -offY - 20, w + 40, h + 40);
      }
      g.restore();

      // HUD: lives, panic banner, control hints
      g.font = '22px sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'top';
      g.fillStyle = INK;
      g.fillText('❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, maxLives - lives)), w - 10, 10);
      if (panic) {
        g.textAlign = 'center';
        g.font = `${bannerT > 0 ? 30 : 18}px ${DISPLAY}`;
        g.lineWidth = 5;
        g.strokeStyle = '#fff';
        const text = t[panic.kind];
        g.strokeText(text, w / 2, bannerT > 0 ? h * 0.2 : 12);
        g.fillStyle = '#ff4d8d';
        g.fillText(text, w / 2, bannerT > 0 ? h * 0.2 : 12);
      }
      const swapped = panic?.kind === 'swap';
      g.font = `18px ${DISPLAY}`;
      g.textBaseline = 'bottom';
      g.fillStyle = 'rgba(35,25,66,0.75)';
      g.textAlign = 'left';
      g.fillText(swapped ? t.duck : t.jump, 12, h - 10);
      g.textAlign = 'right';
      g.fillText(swapped ? t.jump : t.duck, w - 12, h - 10);
      g.strokeStyle = 'rgba(35,25,66,0.2)';
      g.setLineDash([6, 8]);
      g.beginPath();
      g.moveTo(w / 2, GROUND * U + offY + 10);
      g.lineTo(w / 2, h);
      g.stroke();
      g.setLineDash([]);
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, []);

  const side = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX - r.left < r.width / 2 ? 'left' : 'right';
  };

  return (
    <canvas
      ref={canvas}
      onPointerDown={(e) => {
        e.preventDefault();
        const action = controlFor(side(e), input.current.swapped());
        if (action === 'jump') input.current.jump();
        else {
          duckPointers.current.add(e.pointerId);
          input.current.duck(true);
        }
      }}
      onPointerUp={(e) => {
        duckPointers.current.delete(e.pointerId);
        if (duckPointers.current.size === 0) input.current.duck(false);
      }}
      onPointerCancel={(e) => {
        duckPointers.current.delete(e.pointerId);
        if (duckPointers.current.size === 0) input.current.duck(false);
      }}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
    />
  );
}

const Runner = makeAttemptsApp({
  icon: '🏃',
  howTo: {
    th: 'วิ่งอัตโนมัติ! แตะจอซ้าย = กระโดดข้ามกล่อง/หนาม · กดค้างจอขวา = ก้มลอดคาน/นก · ระวังเหตุการณ์ป่วน ปุ่มสลับ ไฟดับ เทอร์โบ!',
    en: 'Auto-run! Tap the LEFT side to jump crates and spikes, HOLD the RIGHT side to duck bars and birds. Beware panic events!',
  },
  unit: 'points',
  format: (n) => `${n}`,
  Play,
});

export function ObstaclePanic(props: GameAppProps) {
  return <Runner {...props} />;
}
