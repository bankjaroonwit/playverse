import { useEffect, useRef } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import type { GameAppProps } from '../_shared/react';
import { burst, prepareCanvas, stepParticles, type Particle } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import { DISPLAY, INK } from '../_shared/ui';
import { drop, grow, layerColor, pingPong, slideSpeed, type Layer } from './logic';

interface Falling extends Layer {
  y: number;
  vy: number;
  color: string;
}

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runningRef = useLatest(running);
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);
  const tapRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mods = {
      fast: ctx.modifiers.includes('fast'),
      narrow: ctx.modifiers.includes('narrow'),
      wobbly: ctx.modifiers.includes('wobbly'),
    };
    const baseW = mods.narrow ? 0.38 : 0.6;
    const tower: Layer[] = [{ x: (1 - baseW) / 2, w: baseW }];
    let moving: Layer = { x: 0, w: baseW };
    let dist = 0;
    let fromRight = false;
    let streak = 0;
    let perfects = 0;
    let over = false;
    let cam = 0;
    let flash = 0;
    let wobbleT = 0;
    let falling: Falling[] = [];
    let parts: Particle[] = [];
    let label = '';
    let labelT = 0;

    const height = () => tower.length - 1;

    tapRef.current = () => {
      if (over || !runningRef.current) return;
      const below = tower[tower.length - 1]!;
      const n = tower.length;
      const res = drop(below, moving);
      const view = canvas.current?.getBoundingClientRect();
      const w = view?.width ?? 300;
      if (res.kind === 'miss') {
        over = true;
        falling.push({ ...moving, y: 0, vy: 0, color: layerColor(n) });
        ctx.audio.play('miss');
        ctx.haptics.vibrate('heavy');
        ctx.timer.after(900, () => endRef.current(height(), { perfects }));
        return;
      }
      let layer = res.layer;
      if (res.kind === 'perfect') {
        streak += 1;
        perfects += 1;
        layer = grow(layer, streak, baseW);
        flash = 1;
        label = streak >= 2 ? `PERFECT ×${streak}` : 'PERFECT!';
        labelT = 1;
        ctx.audio.play('score');
        ctx.haptics.vibrate('success');
        burst(parts, (layer.x + layer.w / 2) * w, -1, '#fff', 14, 220);
      } else {
        streak = 0;
        falling.push({ ...res.debris, y: 0, vy: 0, color: layerColor(n) });
        ctx.audio.play('tap');
        ctx.haptics.vibrate('light');
      }
      tower.push(layer);
      scoreRef.current(height());
      fromRight = !fromRight;
      moving = { x: fromRight ? 1 - layer.w : 0, w: layer.w };
      dist = fromRight ? 1 - layer.w : 0;
    };

    const off = ctx.onFrame((dt) => {
      const view = prepareCanvas(canvas.current);
      if (!view) return;
      const { g, w, h } = view;
      const sec = dt / 1000;
      const n = tower.length;
      const layerH = Math.min(34, h * 0.055);
      if (!over) {
        wobbleT += sec;
        const wob = mods.wobbly ? 1 + 0.55 * Math.sin(wobbleT * 2.3) : 1;
        dist += slideSpeed(n, mods.fast) * wob * sec;
        moving = { ...moving, x: pingPong(dist, moving.w) };
      }
      // Camera keeps the top of the tower around 40% from the top.
      const want = Math.max(0, n * layerH - h * 0.55);
      cam += (want - cam) * Math.min(1, sec * 6);
      flash = Math.max(0, flash - sec * 3);
      labelT = Math.max(0, labelT - sec * 0.9);

      const baseY = h - 40 + cam; // y of the top of layer 0's bottom edge
      const yOf = (i: number) => baseY - (i + 1) * layerH;

      // Background
      const sky = g.createLinearGradient(0, 0, 0, h);
      const tier = Math.floor(n / 10);
      sky.addColorStop(0, ['#ffe3f0', '#e3f2ff', '#fff4d6', '#e5fbe2', '#efe6ff'][tier % 5]!);
      sky.addColorStop(1, '#fff6e9');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      // Plate
      g.fillStyle = '#fff';
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(w / 2, baseY + 6, w * 0.42, 12, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      const drawLayer = (l: Layer, y: number, color: string, top = false) => {
        const x = l.x * w;
        const lw = l.w * w;
        g.fillStyle = '#f6d7a8';
        g.strokeStyle = INK;
        g.lineWidth = 2.5;
        g.fillRect(x, y, lw, layerH);
        g.strokeRect(x, y, lw, layerH);
        // Frosting with drips
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + lw, y);
        g.lineTo(x + lw, y + layerH * 0.35);
        const drips = Math.max(2, Math.floor(lw / 22));
        for (let i = drips; i >= 0; i--) {
          const dx = x + (lw * i) / drips;
          g.lineTo(dx, y + layerH * (i % 2 ? 0.6 : 0.35));
        }
        g.closePath();
        g.fill();
        g.stroke();
        if (top) {
          g.fillStyle = '#ff4d8d';
          g.beginPath();
          g.arc(x + lw / 2, y - 6, 6, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
      };

      const first = Math.max(0, Math.floor((cam - 60) / layerH));
      for (let i = first; i < tower.length; i++) {
        const y = yOf(i);
        if (y > h + layerH) continue;
        drawLayer(tower[i]!, y, layerColor(i), over && i === tower.length - 1);
      }
      if (flash > 0) {
        const top = tower[tower.length - 1]!;
        g.fillStyle = `rgba(255,255,255,${flash * 0.8})`;
        g.fillRect(top.x * w - 4, yOf(tower.length - 1) - 4, top.w * w + 8, layerH + 8);
      }
      if (!over) drawLayer(moving, yOf(tower.length), layerColor(tower.length));

      // Sliced pieces tumble away
      falling = falling.filter((f) => {
        f.vy += 1400 * sec;
        f.y += f.vy * sec;
        const y = yOf(tower.length) + f.y;
        g.save();
        g.globalAlpha = Math.max(0, 1 - f.y / h);
        drawLayer(f, y, f.color);
        g.restore();
        return y < h + 50;
      });
      // Particles live in screen space relative to the top layer.
      g.save();
      g.translate(0, yOf(tower.length - 1));
      parts = stepParticles(g, parts, sec);
      g.restore();

      if (labelT > 0) {
        g.globalAlpha = Math.min(1, labelT * 2);
        g.font = `26px ${DISPLAY}`;
        g.textAlign = 'center';
        g.lineWidth = 5;
        g.strokeStyle = '#fff';
        g.strokeText(label, w / 2, h * 0.22);
        g.fillStyle = '#ff4d8d';
        g.fillText(label, w / 2, h * 0.22);
        g.globalAlpha = 1;
      }
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, []);

  return (
    <canvas
      ref={canvas}
      onPointerDown={(e) => {
        e.preventDefault();
        tapRef.current();
      }}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
    />
  );
}

const Runner = makeAttemptsApp({
  icon: '🎂',
  howTo: {
    th: 'แตะเพื่อวางชั้นเค้กที่เลื่อนไปมา ส่วนที่ล้นจะถูกตัดทิ้ง วางเป๊ะ ๆ ได้ PERFECT ติดกัน 3 ครั้งเค้กจะกว้างขึ้น ซ้อนให้สูงที่สุด!',
    en: 'Tap to drop each sliding cake layer — overhangs get sliced off. Three PERFECT drops in a row widen it again. Build it sky-high!',
  },
  unit: 'count',
  format: (n) => `${n} 🎂`,
  Play,
});

export function PerfectStack(props: GameAppProps) {
  return <Runner {...props} />;
}
