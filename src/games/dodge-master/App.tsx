import { useEffect, useRef } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import type { GameAppProps } from '../_shared/react';
import { burst, fx, prepareCanvas, stepParticles, type Particle } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import { INK } from '../_shared/ui';
import {
  HIT_GRACE_MS,
  MAX_LIVES,
  PLAYER_R,
  PLAYER_Y,
  runScore,
  spawn,
  spawnGap,
  steer,
  touches,
  type Faller,
} from './logic';

function Play({ ctx, player, running, onScore, onEnd }: PlayProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runningRef = useLatest(running);
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);
  const target = useRef(0.5);

  useEffect(() => {
    const mods = {
      oneHit: ctx.modifiers.includes('oneHit'),
      wind: ctx.modifiers.includes('wind'),
      giant: ctx.modifiers.includes('giant'),
    };
    let x = 0.5;
    let elapsed = 0;
    let nextSpawn = 600;
    let lives = mods.oneHit ? 1 : MAX_LIVES;
    let stars = 0;
    let hitAt = -99_999;
    let over = false;
    let shake = 0;
    let fallers: Faller[] = [];
    let parts: Particle[] = [];
    let lastScore = -1;
    const clouds = Array.from({ length: 6 }, () => ({ x: fx(0, 1), y: fx(0, 0.7), s: fx(0.6, 1.3) }));

    const off = ctx.onFrame((dt) => {
      const view = prepareCanvas(canvas.current);
      if (!view) return;
      const { g, w, h } = view;
      const sec = dt / 1000;
      if (!over) {
        elapsed += dt;
        x = steer(x, target.current, sec);
        if (elapsed >= nextSpawn) {
          fallers.push(spawn(ctx.rng, elapsed, mods.giant));
          nextSpawn = elapsed + spawnGap(elapsed);
        }
        const gust = mods.wind ? Math.sin(elapsed / 1400) * 0.12 : 0;
        for (const f of fallers) {
          f.y += f.speed * sec;
          if (f.kind !== 'wall') f.x = Math.min(0.97, Math.max(0.03, f.x + gust * sec));
        }
        const px = x * w;
        const keep: Faller[] = [];
        for (const f of fallers) {
          if (f.y > 1.1) continue;
          if (!touches(f, px, w, h)) {
            keep.push(f);
            continue;
          }
          if (f.kind === 'star') {
            stars += 1;
            burst(parts, f.x * w, f.y * h, '#ffc93c', 12, 220);
            ctx.audio.play('score');
            ctx.haptics.vibrate('light');
          } else if (f.kind === 'heart') {
            lives = Math.min(mods.oneHit ? 1 : MAX_LIVES, lives + 1);
            burst(parts, f.x * w, f.y * h, '#ff4d8d', 12, 200);
            ctx.audio.play('score');
          } else if (elapsed - hitAt > HIT_GRACE_MS) {
            hitAt = elapsed;
            lives -= 1;
            shake = 10;
            burst(parts, px, PLAYER_Y * h, '#8a5a44', 18, 260);
            ctx.audio.play('miss');
            ctx.haptics.vibrate('heavy');
            if (lives <= 0) {
              over = true;
              ctx.timer.after(700, () => endRef.current(runScore(elapsed, stars), { stars }));
            }
            if (f.kind === 'wall') keep.push(f);
          } else keep.push(f);
        }
        fallers = keep;
        const score = runScore(elapsed, stars);
        if (score !== lastScore) {
          lastScore = score;
          scoreRef.current(score);
        }
      }

      // ---- draw ----
      shake = Math.max(0, shake - sec * 40);
      g.save();
      if (shake) g.translate(fx(-shake, shake), fx(-shake, shake));
      const sky = g.createLinearGradient(0, 0, 0, h);
      const dusk = Math.min(1, elapsed / 90_000);
      sky.addColorStop(0, dusk > 0.5 ? '#3b2a6b' : '#7ec8ff');
      sky.addColorStop(1, '#fff0d6');
      g.fillStyle = sky;
      g.fillRect(-20, -20, w + 40, h + 40);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      for (const c of clouds) {
        const cx = ((c.x + elapsed / 60_000) % 1.2) * w - 0.1 * w;
        g.beginPath();
        g.ellipse(cx, c.y * h, 40 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Ground
      g.fillStyle = '#7bd389';
      g.fillRect(0, (PLAYER_Y + PLAYER_R * (w / h) + 0.01) * h, w, h);

      for (const f of fallers) {
        const cx = f.x * w;
        const cy = f.y * h;
        const r = f.r * w;
        if (f.kind === 'wall') {
          const gx = f.gap!.x * w;
          const half = f.gap!.half * w;
          g.fillStyle = '#ff5a36';
          g.strokeStyle = INK;
          g.lineWidth = 3;
          for (const [a, b] of [
            [0, gx - half],
            [gx + half, w],
          ] as const) {
            if (b - a <= 0) continue;
            g.fillRect(a, cy - r / 2, b - a, r);
            g.strokeRect(a, cy - r / 2, b - a, r);
          }
          continue;
        }
        if (f.kind === 'rock') {
          g.fillStyle = '#8a5a44';
          g.strokeStyle = INK;
          g.lineWidth = 3;
          g.beginPath();
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + f.r * 50;
            const rr = r * (0.82 + ((i * 37) % 10) / 50);
            g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          }
          g.closePath();
          g.fill();
          g.stroke();
          continue;
        }
        g.font = `${r * 2.2}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(f.kind === 'star' ? '⭐' : '💗', cx, cy);
      }

      // Player (blinks while invulnerable)
      const blink = elapsed - hitAt < HIT_GRACE_MS && Math.floor(elapsed / 90) % 2 === 0;
      if (!blink && !(over && lives <= 0 && Math.floor(elapsed / 120) % 2)) {
        const px = x * w;
        const py = PLAYER_Y * h;
        const pr = PLAYER_R * w;
        g.fillStyle = player.color.hex;
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(px, py, pr, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        const look = Math.max(-1, Math.min(1, (target.current - x) * 8));
        for (const s of [-1, 1]) {
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(px + s * pr * 0.35, py - pr * 0.2, pr * 0.28, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = INK;
          g.beginPath();
          g.arc(px + s * pr * 0.35 + look * pr * 0.1, py - pr * 0.28, pr * 0.13, 0, Math.PI * 2);
          g.fill();
        }
      }
      parts = stepParticles(g, parts, sec);
      g.restore();

      // Lives
      g.font = '22px sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'top';
      g.fillText(
        '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, (mods.oneHit ? 1 : MAX_LIVES) - lives)),
        w - 10,
        10,
      );
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, []);

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!runningRef.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    target.current = Math.min(0.96, Math.max(0.04, (e.clientX - r.left) / r.width));
  };

  return (
    <canvas
      ref={canvas}
      onPointerDown={(e) => {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* the pointer may already be gone (very quick tap); steering still works */
        }
        move(e);
      }}
      onPointerMove={(e) => (e.buttons !== 0 || e.pointerType === 'touch' ? move(e) : undefined)}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
    />
  );
}

const Runner = makeAttemptsApp({
  icon: '☄️',
  howTo: {
    th: 'แตะค้างแล้วลากนิ้วซ้าย-ขวาเพื่อหลบหินที่ตกลงมา เก็บดาว ⭐ ได้แต้ม เก็บหัวใจ 💗 เพิ่มชีวิต ยิ่งอยู่นานยิ่งยาก!',
    en: 'Hold and slide left/right to dodge falling rocks. Grab ⭐ for points and 💗 for lives. It only gets busier!',
  },
  unit: 'points',
  Play,
});

export function DodgeMaster(props: GameAppProps) {
  return <Runner {...props} />;
}
