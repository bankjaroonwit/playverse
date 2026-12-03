import { useEffect, useRef } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { burst, prepareCanvas, stepParticles, type Particle } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK } from '../_shared/ui';
import { LEVELS } from './levels';
import {
  COLS,
  PH,
  PW,
  ROWS,
  blinkOn,
  levelPoints,
  parseLevel,
  spawn,
  stepPlayer,
  tileAt,
  type Input,
  type Player,
  type World,
} from './logic';

const T = {
  th: {
    level: (i: number, n: number, name: string) => `ด่าน ${i}/${n} · ${name}`,
    cleared: (p: number) => `ผ่าน! +${p}`,
    all: 'ผ่านครบทุกด่าน!! 🏆',
    deaths: [
      'อีกนิดเดียว!',
      'ฮ่า ๆ ไม่เห็นใช่มั้ย',
      'ลองใหม่!',
      'พื้นนั้นหลอกนะ',
      'ใจเย็น ๆ',
      'โอ๊ย!',
      'อย่าเพิ่งโยนมือถือ',
      'เกือบแล้ว!',
    ],
    jump: 'กระโดด',
  },
  en: {
    level: (i: number, n: number, name: string) => `Level ${i}/${n} · ${name}`,
    cleared: (p: number) => `Cleared! +${p}`,
    all: 'ALL LEVELS CLEARED!! 🏆',
    deaths: [
      'So close!',
      'Didn’t see that one, huh?',
      'Again!',
      'That floor lied',
      'Breathe…',
      'Ouch!',
      'Don’t throw the phone',
      'Almost!',
    ],
    jump: 'JUMP',
  },
} as const;

const STEP = 1000 / 60;
type Region = 'left' | 'right' | 'jump';

function Play({ ctx, player, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const canvas = useRef<HTMLCanvasElement>(null);
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);
  const runningRef = useLatest(running);
  const pointers = useRef(new Map<number, Region>());
  const pressJump = useRef<() => void>(() => {});

  useEffect(() => {
    const limit = Number(ctx.settings.time ?? '90') * 1000;
    const start = Number(ctx.modifiers.includes('skipTutorial') ? 2 : 0);
    let levelNo = start;
    let world: World = newWorld(levelNo);
    let p: Player = spawn(world.level);
    let elapsed = 0;
    let levelStart = 0;
    let acc = 0;
    let score = 0;
    let deaths = 0;
    let cleared = 0;
    let freeze = 0;
    let msg = '';
    let msgT = 0;
    let over = false;
    let parts: Particle[] = [];
    let scale = 1;
    let ox = 0;
    let oy = 0;

    function newWorld(n: number): World {
      return { level: parseLevel(LEVELS[n]!.map), fakeTouched: new Map(), trolls: new Set(), timeMs: 0 };
    }

    pressJump.current = () => {
      if (runningRef.current && !over && freeze <= 0) p = { ...p, jumpPressedAt: world.timeMs };
    };

    const input = (): Input => {
      const regions = [...pointers.current.values()];
      return {
        left: regions.includes('left'),
        right: regions.includes('right'),
        jumpHeld: regions.includes('jump'),
      };
    };

    const finish = () => {
      over = true;
      ctx.hud.setTimer(null);
      endRef.current(score, { levels: cleared, deaths });
    };

    const off = ctx.onFrame((dt) => {
      const view = prepareCanvas(canvas.current);
      if (!view) return;
      const { g, w, h } = view;
      const sec = dt / 1000;
      if (!over) {
        elapsed += dt;
        const left = limit - elapsed;
        ctx.hud.setTimer(Math.max(0, left));
        if (left <= 0) finish();
      }
      msgT = Math.max(0, msgT - sec);
      if (freeze > 0) freeze -= dt;
      else if (!over) {
        acc += dt;
        while (acc >= STEP) {
          acc -= STEP;
          const r = stepPlayer(world, p, input(), STEP);
          p = r.p;
          if (r.events.includes('jump')) ctx.audio.play('tap');
          if (r.events.includes('spring')) ctx.audio.play('go');
          if (r.events.includes('die')) {
            deaths += 1;
            burst(parts, ox + p.x * scale, oy + (p.y - PH / 2) * scale, player.color.hex, 22, 260);
            ctx.audio.play('miss');
            ctx.haptics.vibrate('heavy');
            msg = t.deaths[ctx.rng.int(0, t.deaths.length - 1)]!;
            msgT = 1.1;
            freeze = 550;
            world = newWorld(levelNo);
            p = spawn(world.level);
            acc = 0;
            break;
          }
          if (r.events.includes('goal')) {
            const pts = levelPoints((elapsed - levelStart) / 1000);
            score += pts;
            cleared += 1;
            scoreRef.current(score);
            burst(parts, ox + p.x * scale, oy + (p.y - PH / 2) * scale, '#ffc93c', 30, 300);
            ctx.audio.play('win');
            ctx.haptics.vibrate('success');
            levelNo += 1;
            levelStart = elapsed;
            if (levelNo >= LEVELS.length) {
              // Finished everything: leftover seconds become bonus points.
              score += Math.round(Math.max(0, limit - elapsed) / 50);
              scoreRef.current(score);
              msg = t.all;
              msgT = 2;
              ctx.timer.after(1500, finish);
              over = true;
              break;
            }
            msg = t.cleared(pts);
            msgT = 1.2;
            freeze = 500;
            world = newWorld(levelNo);
            p = spawn(world.level);
            acc = 0;
            break;
          }
        }
      }

      // ---- draw ----
      scale = Math.min(w / COLS, (h * 0.86) / ROWS);
      ox = (w - COLS * scale) / 2;
      oy = Math.max(26, (h - ROWS * scale) / 2 - h * 0.04);
      g.fillStyle = '#1d1640';
      g.fillRect(0, 0, w, h);
      const bg = g.createLinearGradient(0, oy, 0, oy + ROWS * scale);
      bg.addColorStop(0, '#3b2a6b');
      bg.addColorStop(1, '#6a3d8f');
      g.fillStyle = bg;
      g.fillRect(ox, oy, COLS * scale, ROWS * scale);
      const lv = world.level;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const tile = tileAt(world, c, r);
          const x = ox + c * scale;
          const y = oy + r * scale;
          if (tile === '#' || tile === 'F' || (tile === 'D' && blinkOn(world.timeMs))) {
            const crumbling = tile === 'F' && world.fakeTouched.has(`${c},${r}`);
            if (crumbling && world.timeMs - world.fakeTouched.get(`${c},${r}`)! > 300) continue;
            g.fillStyle = tile === 'D' ? '#5bc0f8' : '#2a1f4f';
            g.fillRect(x, y, scale, scale);
            const above = r > 0 ? lv.grid[r - 1]![c] : '#';
            if (tile !== 'D' && above !== '#' && above !== 'F') {
              g.fillStyle = '#7bd389';
              g.fillRect(x, y, scale, scale * 0.22);
            }
            g.strokeStyle = 'rgba(0,0,0,0.25)';
            g.strokeRect(x + 0.5, y + 0.5, scale - 1, scale - 1);
          } else if (tile === 'D') {
            g.strokeStyle = 'rgba(91,192,248,0.5)';
            g.setLineDash([4, 4]);
            g.strokeRect(x + 2, y + 2, scale - 4, scale - 4);
            g.setLineDash([]);
          } else if (tile === '^' || tile === 'v' || (tile === 'T' && world.trolls.has(`${c},${r}`))) {
            g.fillStyle = '#e6e6f0';
            g.strokeStyle = INK;
            g.beginPath();
            const up = tile !== 'v';
            for (let k = 0; k < 3; k++) {
              const bx = x + (k * scale) / 3;
              if (up) {
                g.moveTo(bx, y + scale);
                g.lineTo(bx + scale / 6, y + scale * 0.35);
                g.lineTo(bx + scale / 3, y + scale);
              } else {
                g.moveTo(bx, y);
                g.lineTo(bx + scale / 6, y + scale * 0.65);
                g.lineTo(bx + scale / 3, y);
              }
            }
            g.fill();
            g.stroke();
          } else if (tile === 'S') {
            g.fillStyle = '#ffc93c';
            g.fillRect(x, y + scale * 0.45, scale, scale * 0.55);
            g.fillStyle = '#ff5a36';
            g.fillRect(x + scale * 0.1, y + scale * 0.3, scale * 0.8, scale * 0.18);
          } else if (tile === 'G') {
            g.strokeStyle = '#fff';
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(x + scale * 0.3, y + scale);
            g.lineTo(x + scale * 0.3, y);
            g.stroke();
            g.fillStyle = '#ff4d8d';
            g.beginPath();
            g.moveTo(x + scale * 0.3, y);
            g.lineTo(x + scale * 0.95, y + scale * 0.22);
            g.lineTo(x + scale * 0.3, y + scale * 0.44);
            g.fill();
            g.lineWidth = 1;
          }
        }
      for (const s of lv.saws) {
        const x = ox + s.x * scale;
        const y = oy + s.y * scale;
        const r = scale * 0.42;
        g.save();
        g.translate(x, y);
        g.rotate(world.timeMs / 80);
        g.fillStyle = '#c0c4d6';
        g.strokeStyle = INK;
        g.lineWidth = 2;
        g.beginPath();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const rr = k % 2 ? r : r * 0.75;
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      if (freeze <= 0 || msgT <= 0) {
        const px = ox + (p.x - PW / 2) * scale;
        const py = oy + (p.y - PH) * scale;
        g.fillStyle = player.color.hex;
        g.strokeStyle = INK;
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(px, py, PW * scale, PH * scale, scale * 0.25);
        g.fill();
        g.stroke();
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(
          px + PW * scale * (p.facing > 0 ? 0.68 : 0.32),
          py + PH * scale * 0.32,
          scale * 0.13,
          0,
          Math.PI * 2,
        );
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(
          px + PW * scale * (p.facing > 0 ? 0.74 : 0.26),
          py + PH * scale * 0.32,
          scale * 0.06,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      parts = stepParticles(g, parts, sec);

      // HUD
      g.font = `15px ${DISPLAY}`;
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'top';
      const L = LEVELS[Math.min(levelNo, LEVELS.length - 1)]!;
      g.fillText(
        `${t.level(Math.min(levelNo, LEVELS.length - 1) + 1, LEVELS.length, L.name[ctx.locale])} · 💀 ${deaths}`,
        w / 2,
        6,
      );
      if (msgT > 0) {
        g.font = `${Math.min(34, w / 16)}px ${DISPLAY}`;
        g.lineWidth = 5;
        g.strokeStyle = INK;
        g.strokeText(msg, w / 2, oy + ROWS * scale * 0.3);
        g.fillStyle = '#ffc93c';
        g.fillText(msg, w / 2, oy + ROWS * scale * 0.3);
      }
      // Touch controls
      const by = h - 12;
      const pressed = new Set(pointers.current.values());
      const btn = (cx: number, label: string, on: boolean) => {
        g.globalAlpha = on ? 0.7 : 0.35;
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(cx, by - 30, 28, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = INK;
        g.font = `20px ${DISPLAY}`;
        g.textBaseline = 'middle';
        g.fillText(label, cx, by - 30);
      };
      btn(w * 0.08, '◀', pressed.has('left'));
      btn(w * 0.24, '▶', pressed.has('right'));
      btn(w * 0.9, '⤒', pressed.has('jump'));
      g.textBaseline = 'alphabetic';
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, []);

  const regionOf = (e: React.PointerEvent<HTMLCanvasElement>): Region => {
    const r = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    if (fx >= 0.5) return 'jump';
    return fx < 0.16 ? 'left' : 'right';
  };

  return (
    <canvas
      ref={canvas}
      onPointerDown={(e) => {
        e.preventDefault();
        const region = regionOf(e);
        pointers.current.set(e.pointerId, region);
        if (region === 'jump') pressJump.current();
      }}
      onPointerMove={(e) => {
        // Sliding a thumb between ◀ and ▶ switches direction.
        const was = pointers.current.get(e.pointerId);
        if (was && was !== 'jump')
          pointers.current.set(e.pointerId, regionOf(e) === 'jump' ? was : regionOf(e));
      }}
      onPointerUp={(e) => pointers.current.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
    />
  );
}

const Runner = makeAttemptsApp({
  icon: '😡',
  howTo: {
    th: 'เกมกระโดดสุดโหด! ซ้ายจอ ◀ ▶ เดิน ขวาจอ = กระโดด (กดค้างกระโดดสูง แตะสั้นกระโดดเตี้ย) ระวังพื้นหลอก หนามแอบ เลื่อย ตายได้ไม่จำกัดแต่เวลาจำกัด!',
    en: 'A mean precision platformer! Left side ◀ ▶ to move, right side to jump (hold for high, tap for low). Fake floors, hidden spikes, saws — unlimited lives, limited time!',
  },
  unit: 'points',
  Play,
});

export function RageQuit(props: GameAppProps) {
  return <Runner {...props} />;
}
