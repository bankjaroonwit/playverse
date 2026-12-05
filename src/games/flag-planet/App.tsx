import { useEffect, useRef } from 'react';
import { createRng } from '@/core/services';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import type { GameAppProps } from '../_shared/react';
import { burst, fx, prepareCanvas, stepParticles, type Particle } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import { DISPLAY, INK } from '../_shared/ui';
import {
  CLEAR_POINTS,
  STAR_POINTS,
  TAU,
  makePlanet,
  planetSpec,
  plant,
  spinVelocity,
  type Planet,
} from './logic';

const TEXT = {
  th: {
    planet: (n: number) => `ดาวดวงที่ ${n}`,
    boss: (n: number) => `👾 ดาวบอส! (ดวงที่ ${n})`,
    cleared: 'ปักครบ!',
    crash: 'ชนธง!',
  },
  en: {
    planet: (n: number) => `Planet ${n}`,
    boss: (n: number) => `👾 Boss planet! (#${n})`,
    cleared: 'All planted!',
    crash: 'Flag clash!',
  },
};

/** Planet colours [light, dark], one per planet, cycling. */
const PALETTES: [string, string][] = [
  ['#ffb36b', '#e8603c'], // desert orange
  ['#9be7ff', '#3a86ff'], // ice blue
  ['#b8f28a', '#2ec27e'], // jungle green
  ['#e3b8ff', '#8b5cf6'], // gas purple
  ['#fff08a', '#f4a51c'], // sunny yellow
];
const BOSS_PALETTE: [string, string] = ['#ff8a9a', '#c9184a'];
const ALIEN = '#7cf06b';

/** A cosmetic number 0…1 that is always the same for (level, i): planet craters. */
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface Flyer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  mine: boolean;
}

interface Chunk {
  a0: number;
  a1: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
}

interface Popup {
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
}

/**
 * A flag drawn in its own frame: the origin is the bottom of the pole (the end that goes
 * into the planet) and +x runs up the pole. The cloth flaps near the top.
 */
function drawFlag(g: CanvasRenderingContext2D, len: number, cloth: string, alien: boolean, wave: number) {
  const cl = len * 0.4;
  const cw = len * 0.46;
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 6.5;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len, 0);
  g.stroke();
  g.strokeStyle = '#e8e4f0';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(2, 0);
  g.lineTo(len - 2, 0);
  g.stroke();
  // Cloth: hangs off the pole's side, top edge at the pole tip, waving.
  const w1 = Math.sin(wave) * cl * 0.12;
  const w2 = Math.sin(wave + 1.7) * cl * 0.12;
  g.fillStyle = cloth;
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(len - 3, 0);
  g.quadraticCurveTo(len - 3 + w1, cw * 0.5, len - 3 + w2, cw);
  g.lineTo(len - 3 - cl + w2, cw);
  g.quadraticCurveTo(len - 3 - cl + w1, cw * 0.5, len - 3 - cl, 0);
  g.closePath();
  g.fill();
  g.stroke();
  if (alien) {
    // A one-eyed alien face on the cloth.
    g.fillStyle = INK;
    g.beginPath();
    g.arc(len - 3 - cl / 2 + w1 * 0.5, cw * 0.5, cw * 0.16, 0, TAU);
    g.fill();
  } else {
    // A little star on our flags.
    g.fillStyle = '#fff';
    starPath(g, len - 3 - cl / 2 + w1 * 0.5, cw * 0.5, cw * 0.18, 0);
    g.fill();
  }
  // Gold knob on top.
  g.fillStyle = '#ffc93c';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(len + 2, 0, 4.5, 0, TAU);
  g.fill();
  g.stroke();
}

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

const easeBack = (k: number) => {
  const c = 1.9;
  const x = k - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
};

function Play({ ctx, player, running, onScore, onEnd }: PlayProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runningRef = useLatest(running);
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);
  const tapRef = useRef<() => void>(() => {});

  useEffect(() => {
    const t = TEXT[ctx.locale];
    const mods = {
      fast: ctx.modifiers.includes('fast'),
      chaos: ctx.modifiers.includes('chaos'),
      rocks: ctx.modifiers.includes('rocks'),
    };
    const mine = player.color.hex;
    // Same seed for every run: everyone faces the same planets.
    const rng = createRng(ctx.rng.seed ^ 0x5eed);
    let level = 0;
    let planet: Planet = makePlanet(rng, planetSpec(0, mods));
    let spinT = 0;
    let rot = 0;
    let clock = 0;
    let score = 0;
    let stars = 0;
    let over = false;
    let clearing = false;
    let flying: number | null = null; // y of the flying flag's pole bottom
    let ready = 1; // slide-in of the next flag, 0 → 1
    let intro = 0; // planet pop-in, 0 → 1
    let kick = 0;
    let shake = 0;
    let redFlash = 0;
    let whiteFlash = 0;
    let faceHurt = false;
    let flyers: Flyer[] = [];
    let chunks: Chunk[] = [];
    let chunkAge = 0;
    let chunkPalette: [string, string] = PALETTES[0]!;
    let popups: Popup[] = [];
    let parts: Particle[] = [];
    const sky = Array.from({ length: 70 }, () => ({
      x: fx(0, 1),
      y: fx(0, 1),
      r: fx(0.6, 1.9),
      ph: fx(0, TAU),
      sp: fx(1, 3),
    }));
    let comet = { x: -1, y: 0, life: 0 };

    let layout = { w: 300, h: 600, cx: 150, cy: 210, R: 70, pr: 70, L: 70, baseY: 520 };

    const end = () => endRef.current(score, { planets: level, stars });

    tapRef.current = () => {
      if (over || clearing || flying !== null || !runningRef.current || planet.left <= 0) return;
      flying = layout.baseY;
      ready = 0;
      ctx.audio.play('click');
    };

    const land = () => {
      const { cx, cy, pr: R, L } = layout;
      const res = plant(planet, rot);
      flying = null;
      if (res.kind === 'crash') {
        over = true;
        faceHurt = true;
        const side = fx(0, 1) < 0.5 ? -1 : 1;
        flyers.push({
          x: cx,
          y: cy + R,
          vx: side * fx(160, 260),
          vy: 260,
          a: Math.PI / 2,
          va: side * fx(9, 13),
          mine: true,
        });
        shake = 1;
        redFlash = 1;
        burst(parts, cx, cy + R, '#fff', 16, 260);
        popups.push({ text: t.crash, x: cx, y: cy + R + L * 0.9, life: 1.4, color: '#ff4d6d' });
        ctx.audio.play('miss');
        ctx.haptics.vibrate('heavy');
        ctx.timer.after(1200, end);
        return;
      }
      planet = res.planet;
      score += res.points;
      scoreRef.current(score);
      kick = 1;
      whiteFlash = 1;
      ctx.audio.play('tap');
      ctx.haptics.vibrate('light');
      burst(parts, cx, cy + R, '#d9d3e6', 8, 160);
      popups.push({ text: '+1', x: cx + 26, y: cy + R + 10, life: 0.8, color: '#fff' });
      if (res.star !== null) {
        stars += 1;
        burst(parts, cx, cy + R + 14, '#ffc93c', 22, 300);
        popups.push({ text: `⭐ +${STAR_POINTS}`, x: cx - 34, y: cy + R + 18, life: 1.1, color: '#ffc93c' });
        ctx.audio.play('score');
      }
      if (res.cleared) clearPlanet();
    };

    const clearPlanet = () => {
      const { cx, cy, pr: R } = layout;
      clearing = true;
      chunkPalette = planet.spec.boss ? BOSS_PALETTE : PALETTES[level % PALETTES.length]!;
      const n = 7;
      chunks = Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * TAU + rot;
        const a1 = ((i + 1) / n) * TAU + rot;
        const mid = (a0 + a1) / 2;
        const v = fx(220, 340);
        return {
          a0,
          a1,
          dx: 0,
          dy: 0,
          vx: Math.cos(mid) * v,
          vy: Math.sin(mid) * v - 80,
          spin: 0,
          turn: fx(-4, 4),
        };
      });
      chunkAge = 0;
      for (const pin of planet.pins) {
        const s = pin.angle + rot;
        const v = fx(260, 380);
        flyers.push({
          x: cx + Math.cos(s) * R,
          y: cy + Math.sin(s) * R,
          vx: Math.cos(s) * v,
          vy: Math.sin(s) * v - 120,
          a: s,
          va: fx(-8, 8),
          mine: pin.mine,
        });
      }
      planet = { ...planet, pins: [], stars: [] };
      for (const c of ['#ff4d8d', '#ffc93c', '#3a86ff', '#2ec27e', '#fff']) burst(parts, cx, cy, c, 14, 420);
      popups.push({
        text: `${t.cleared} +${CLEAR_POINTS}`,
        x: cx,
        y: cy - R - 20,
        life: 1.5,
        color: '#ffc93c',
      });
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
      ctx.timer.after(1400, () => {
        level += 1;
        planet = makePlanet(rng, planetSpec(level, mods));
        spinT = 0;
        rot = 0;
        intro = 0;
        ready = 0;
        faceHurt = false;
        clearing = false;
        chunks = [];
      });
    };

    const off = ctx.onFrame((dt) => {
      const view = prepareCanvas(canvas.current);
      if (!view) return;
      const { g, w, h } = view;
      const sec = Math.min(0.05, dt / 1000);
      clock += sec;
      const R = Math.min(w * 0.19, h * 0.125);
      const L = R * 1.1;
      const cx = w / 2;
      const cy = h * 0.37;
      const baseY = h - L - 34;
      const pr = R * (planet.spec.boss ? 1.08 : 1);
      layout = { w, h, cx, cy, R, pr, L, baseY };

      // --- simulate ---
      if (!clearing) {
        spinT += sec;
        rot += spinVelocity(planet.spec, spinT) * sec * (over ? 0.4 : 1);
      }
      if (flying !== null) {
        flying -= 2600 * sec;
        if (flying <= cy + pr * 0.88) land();
      }
      ready = Math.min(1, ready + sec * 7);
      intro = Math.min(1, intro + sec * 2.6);
      kick = Math.max(0, kick - sec * 7);
      shake = Math.max(0, shake - sec * 2.5);
      redFlash = Math.max(0, redFlash - sec * 1.8);
      whiteFlash = Math.max(0, whiteFlash - sec * 6);

      // --- space ---
      g.save();
      if (shake > 0) g.translate(fx(-7, 7) * shake, fx(-7, 7) * shake);
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#120c33');
      bg.addColorStop(0.6, '#2a1660');
      bg.addColorStop(1, '#43207a');
      g.fillStyle = bg;
      g.fillRect(-10, -10, w + 20, h + 20);
      const neb = (x: number, y: number, r: number, c: string) => {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, c);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      neb(w * 0.15, h * 0.2, w * 0.6, 'rgba(255,77,141,0.18)');
      neb(w * 0.9, h * 0.65, w * 0.7, 'rgba(58,134,255,0.18)');
      for (const s of sky) {
        g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(clock * s.sp + s.ph));
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(s.x * w, s.y * h, s.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
      // A comet now and then.
      if (comet.life <= 0 && fx(0, 1) < sec * 0.25)
        comet = { x: fx(0.2, 1.1) * w, y: fx(0, 0.35) * h, life: 1 };
      if (comet.life > 0) {
        comet.life -= sec * 1.3;
        comet.x -= 420 * sec;
        comet.y += 160 * sec;
        const tail = g.createLinearGradient(comet.x, comet.y, comet.x + 70, comet.y - 27);
        tail.addColorStop(0, `rgba(255,255,255,${comet.life})`);
        tail.addColorStop(1, 'rgba(255,255,255,0)');
        g.strokeStyle = tail;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(comet.x, comet.y);
        g.lineTo(comet.x + 70, comet.y - 27);
        g.stroke();
      }

      // --- level title ---
      g.font = `20px ${DISPLAY}`;
      g.textAlign = 'center';
      g.fillStyle = planet.spec.boss ? '#ff8fa3' : '#d9d3ff';
      g.fillText(planet.spec.boss ? t.boss(level + 1) : t.planet(level + 1), cx, Math.max(56, h * 0.09));

      // --- planet ---
      const [light, dark] = planet.spec.boss ? BOSS_PALETTE : PALETTES[level % PALETTES.length]!;
      if (!clearing) {
        g.save();
        g.translate(cx, cy - kick * 7);
        const sc = easeBack(intro);
        g.scale(sc, sc);
        // Boss ring, back half.
        const ring = (front: boolean) => {
          if (!planet.spec.boss) return;
          g.save();
          g.rotate(-0.32);
          g.strokeStyle = INK;
          g.lineWidth = 11;
          g.beginPath();
          g.ellipse(0, 0, pr * 1.65, pr * 0.42, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
          g.stroke();
          g.strokeStyle = '#ffd36e';
          g.lineWidth = 6;
          g.stroke();
          g.restore();
        };
        ring(false);
        // Flags stand behind the planet body so their poles disappear into it.
        const wave = clock * 7;
        planet.pins.forEach((pin, i) => {
          g.save();
          g.rotate(pin.angle + rot);
          g.translate(pr * 0.84, 0);
          drawFlag(g, L, pin.mine ? mine : ALIEN, !pin.mine, wave + i);
          g.restore();
        });
        // Body.
        const body = g.createRadialGradient(-pr * 0.35, -pr * 0.4, pr * 0.1, 0, 0, pr);
        body.addColorStop(0, light);
        body.addColorStop(1, dark);
        g.fillStyle = body;
        g.strokeStyle = INK;
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(0, 0, pr, 0, TAU);
        g.fill();
        // Craters and the face turn with the planet.
        g.save();
        g.beginPath();
        g.arc(0, 0, pr, 0, TAU);
        g.clip();
        g.rotate(rot);
        for (let i = 0; i < 5; i++) {
          const a = hash(level, i) * TAU;
          const d = (0.35 + hash(level, i + 9) * 0.5) * pr;
          const cr = (0.1 + hash(level, i + 20) * 0.1) * pr;
          g.fillStyle = 'rgba(35,25,66,0.16)';
          g.beginPath();
          g.arc(Math.cos(a) * d, Math.sin(a) * d, cr, 0, TAU);
          g.fill();
        }
        // Face.
        const ey = -pr * 0.12;
        const ex = pr * 0.3;
        g.strokeStyle = INK;
        g.fillStyle = INK;
        g.lineWidth = 3;
        if (faceHurt) {
          for (const sx of [-ex, ex]) {
            const k = pr * 0.09;
            g.beginPath();
            g.moveTo(sx - k, ey - k);
            g.lineTo(sx + k, ey + k);
            g.moveTo(sx + k, ey - k);
            g.lineTo(sx - k, ey + k);
            g.stroke();
          }
          g.beginPath();
          g.arc(0, pr * 0.3, pr * 0.12, Math.PI * 1.1, Math.PI * 1.9);
          g.stroke();
        } else {
          for (const sx of [-ex, ex]) {
            g.fillStyle = INK;
            g.beginPath();
            g.ellipse(sx, ey, pr * 0.075, pr * 0.1, 0, 0, TAU);
            g.fill();
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(sx + pr * 0.025, ey - pr * 0.035, pr * 0.03, 0, TAU);
            g.fill();
          }
          if (planet.spec.boss) {
            g.beginPath();
            g.moveTo(-ex - pr * 0.13, ey - pr * 0.22);
            g.lineTo(-ex + pr * 0.1, ey - pr * 0.12);
            g.moveTo(ex + pr * 0.13, ey - pr * 0.22);
            g.lineTo(ex - pr * 0.1, ey - pr * 0.12);
            g.stroke();
          }
          g.beginPath();
          g.arc(0, pr * 0.1, pr * 0.16, Math.PI * 0.15, Math.PI * 0.85);
          g.stroke();
          g.fillStyle = 'rgba(255,77,141,0.35)';
          for (const sx of [-ex * 1.45, ex * 1.45]) {
            g.beginPath();
            g.ellipse(sx, pr * 0.1, pr * 0.1, pr * 0.06, 0, 0, TAU);
            g.fill();
          }
        }
        g.restore();
        // Shine and outline on top.
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath();
        g.ellipse(-pr * 0.42, -pr * 0.5, pr * 0.2, pr * 0.1, -0.6, 0, TAU);
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(0, 0, pr, 0, TAU);
        g.stroke();
        if (whiteFlash > 0) {
          g.fillStyle = `rgba(255,255,255,${whiteFlash * 0.35})`;
          g.fill();
        }
        ring(true);
        // Stars on the rim.
        for (const s of planet.stars) {
          const a = s + rot;
          const d = pr + 13;
          const pulse = 1 + 0.12 * Math.sin(clock * 6 + s * 3);
          g.fillStyle = '#ffc93c';
          g.strokeStyle = INK;
          g.lineWidth = 2.5;
          starPath(g, Math.cos(a) * d, Math.sin(a) * d, 12 * pulse, a + clock * 1.5);
          g.fill();
          g.stroke();
        }
        g.restore();
      } else {
        // Planet bursts into chunks.
        chunkAge += sec;
        g.save();
        g.translate(cx, cy);
        g.globalAlpha = Math.max(0, 1 - chunkAge / 1.1);
        for (const c of chunks) {
          c.vy += 520 * sec;
          c.dx += c.vx * sec;
          c.dy += c.vy * sec;
          c.spin += c.turn * sec;
          const mid = (c.a0 + c.a1) / 2;
          g.save();
          g.translate(c.dx + Math.cos(mid) * pr * 0.3, c.dy + Math.sin(mid) * pr * 0.3);
          g.rotate(c.spin);
          g.translate(-Math.cos(mid) * pr * 0.3, -Math.sin(mid) * pr * 0.3);
          g.fillStyle = chunkPalette[(chunks.indexOf(c) % 2) as 0 | 1];
          g.strokeStyle = INK;
          g.lineWidth = 3;
          g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, pr, c.a0, c.a1);
          g.closePath();
          g.fill();
          g.stroke();
          g.restore();
        }
        g.restore();
        g.globalAlpha = 1;
      }

      // --- loose flags (crashed flag, flags thrown off a cleared planet) ---
      flyers = flyers.filter((f) => {
        f.vy += 900 * sec;
        f.x += f.vx * sec;
        f.y += f.vy * sec;
        f.a += f.va * sec;
        g.save();
        g.translate(f.x, f.y);
        g.rotate(f.a);
        drawFlag(g, L, f.mine ? mine : ALIEN, !f.mine, clock * 9);
        g.restore();
        return f.y < h + L * 2;
      });

      // --- the flag in hand / in flight ---
      if (!over && !clearing && planet.left > 0) {
        const y = flying ?? baseY + (1 - ready) * 70;
        if (flying !== null) {
          // Rocket trail.
          const tr = g.createLinearGradient(cx, y + L, cx, y + L + 60);
          tr.addColorStop(0, 'rgba(255,201,60,0.9)');
          tr.addColorStop(1, 'rgba(255,77,141,0)');
          g.fillStyle = tr;
          g.beginPath();
          g.moveTo(cx - 6, y + L);
          g.lineTo(cx + 6, y + L);
          g.lineTo(cx, y + L + 60);
          g.closePath();
          g.fill();
        }
        g.save();
        g.translate(cx, y);
        g.rotate(Math.PI / 2);
        drawFlag(g, L, mine, false, clock * 7);
        g.restore();
      }

      // --- flags left ---
      const total = planet.spec.flags;
      const size = Math.min(24, (h * 0.42) / Math.max(1, total));
      for (let i = 0; i < total; i++) {
        const yy = h - 22 - i * (size + 3);
        const has = i < planet.left;
        g.globalAlpha = has ? 1 : 0.25;
        g.save();
        g.translate(20, yy);
        g.rotate(-Math.PI / 2);
        g.scale(size / L, size / L);
        drawFlag(g, L, has ? mine : '#9a92b8', false, 0);
        g.restore();
      }
      g.globalAlpha = 1;
      g.font = `18px ${DISPLAY}`;
      g.textAlign = 'left';
      g.fillStyle = '#fff';
      g.fillText(`×${planet.left}`, 12, h - 22 - total * (size + 3) - 4);

      // --- particles, popups, flashes ---
      parts = stepParticles(g, parts, sec);
      popups = popups.filter((p) => {
        p.life -= sec;
        p.y -= 40 * sec;
        g.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
        g.font = `22px ${DISPLAY}`;
        g.textAlign = 'center';
        g.lineWidth = 5;
        g.strokeStyle = INK;
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.globalAlpha = 1;
        return p.life > 0;
      });
      g.restore();
      if (redFlash > 0) {
        g.fillStyle = `rgba(255,40,80,${redFlash * 0.35})`;
        g.fillRect(0, 0, w, h);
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
  icon: '🪐',
  howTo: {
    th: 'แตะเพื่อยิงธงขึ้นไปปักบนดาวที่หมุนอยู่ ห้ามชนธงที่ปักไว้แล้ว! ปักครบทุกผืนไปดาวดวงถัดไป เก็บดาวสีทองได้โบนัส',
    en: 'Tap to launch a flag into the spinning planet. Don’t hit a flag that’s already there! Plant them all to reach the next planet; grab gold stars for a bonus.',
  },
  unit: 'points',
  format: (n) => `⭐ ${n}`,
  Play,
});

export function FlagPlanet(props: GameAppProps) {
  return <Runner {...props} />;
}
