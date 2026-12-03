import type { GameContext, GameInstance } from '@/core/game/contract';
import { mountArena, type ArenaApi, type ArenaWorld } from '../_shared/ArenaShell';
import { burst, fx, stepParticles, type Particle } from '../_shared/canvas';
import {
  CRACK_MS,
  RADIUS,
  START_GRACE_MS,
  TURN_SPEED,
  WALK_SPEED,
  approach,
  collide,
  gridSize,
  randomCrackGap,
  spawns,
  standLimitMs,
  tileIndex,
  type Vec,
} from './logic';

/** Falling Floor — see README.md. Shell: games/_shared/ArenaShell.ts. */
const INK = '#231942';

interface Blob {
  id: string;
  color: string;
  name: string;
  p: Vec;
  v: Vec;
  aim: number;
  walking: boolean;
  alive: boolean;
  fall: number;
}
interface Tile {
  weight: number;
  crackAt: number | null;
  gone: boolean;
}

function makeWorld(api: ArenaApi): ArenaWorld {
  const { ctx } = api;
  const mods = {
    fast: ctx.modifiers.includes('fast'),
    ice: ctx.modifiers.includes('ice'),
    tiny: ctx.modifiers.includes('tiny'),
  };
  const { cols, rows } = gridSize(mods.tiny);
  const limit = standLimitMs(mods.fast);
  let tiles: Tile[] = [];
  let blobs: Blob[] = [];
  let nextCrack = 0;
  let star: { i: number; born: number } | null = null;
  let nextStar = 3000;
  let parts: Particle[] = [];
  let shake = 0;
  let scale = 1;
  let ox = 0;
  let oy = 0;

  const crack = (i: number) => {
    const t = tiles[i];
    if (t && !t.gone && t.crackAt === null) t.crackAt = api.roundTime();
  };

  return {
    setup() {
      tiles = Array.from({ length: cols * rows }, () => ({ weight: 0, crackAt: null, gone: false }));
      const pts = spawns(ctx.players.length, cols, rows);
      blobs = ctx.players.map((p, i) => ({
        id: p.id,
        color: p.color.hex,
        name: p.name,
        p: { ...pts[i]! },
        v: { x: 0, y: 0 },
        aim: Math.atan2(rows / 2 - pts[i]!.y, cols / 2 - pts[i]!.x),
        walking: false,
        alive: true,
        fall: 0,
      }));
      nextCrack = 2500;
      star = null;
      nextStar = 3000;
      parts = [];
    },

    step(dt) {
      const sec = dt / 1000;
      const now = api.roundTime();
      // Random cracks speed up.
      if (now >= nextCrack) {
        const solid = tiles.map((t, i) => (t.gone || t.crackAt !== null ? -1 : i)).filter((i) => i >= 0);
        if (solid.length > 2) crack(ctx.rng.pick(solid));
        nextCrack = now + randomCrackGap(now, mods.fast);
      }
      for (const t of tiles) if (t.crackAt !== null && !t.gone && now - t.crackAt >= CRACK_MS) t.gone = true;

      for (const b of blobs) {
        if (!b.alive) {
          b.fall = Math.min(1, b.fall + sec * 1.5);
          continue;
        }
        if (!b.walking) b.aim += TURN_SPEED * sec;
        const want = b.walking
          ? { x: Math.cos(b.aim) * WALK_SPEED, y: Math.sin(b.aim) * WALK_SPEED }
          : { x: 0, y: 0 };
        b.v = approach(b.v, want, mods.ice ? 1.6 : 9, sec);
        b.p.x += b.v.x * sec;
        b.p.y += b.v.y * sec;
      }
      for (let i = 0; i < blobs.length; i++)
        for (let j = i + 1; j < blobs.length; j++) {
          const a = blobs[i]!;
          const c = blobs[j]!;
          if (a.alive && c.alive && collide(a, c)) {
            ctx.audio.play('tap');
            shake = Math.max(shake, 4);
          }
        }
      for (const b of blobs) {
        if (!b.alive) continue;
        const i = tileIndex(b.p, cols, rows);
        const tile = i >= 0 ? tiles[i] : undefined;
        if (!tile || tile.gone) {
          b.alive = false;
          shake = 10;
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
          burst(parts, ox + b.p.x * scale, oy + b.p.y * scale, b.color, 20, 240);
          continue;
        }
        // Nobody's tile wears during the opening grace period.
        if (now > START_GRACE_MS) tile.weight += dt;
        if (tile.weight >= limit) crack(i);
        if (api.solo && star && star.i === i) {
          api.bonus(50);
          ctx.audio.play('score');
          burst(parts, ox + b.p.x * scale, oy + b.p.y * scale, '#ffc93c', 14, 200);
          star = null;
          nextStar = now + 3500;
        }
      }
      if (api.solo && !star && now >= nextStar) {
        const solid = tiles.map((t, i) => (t.gone || t.crackAt !== null ? -1 : i)).filter((i) => i >= 0);
        if (solid.length) star = { i: ctx.rng.pick(solid), born: now };
      }
      if (star && (tiles[star.i]!.gone || tiles[star.i]!.crackAt !== null)) star = null;
    },

    draw(g, w, h, dt) {
      const sec = dt / 1000;
      const now = api.roundTime();
      shake = Math.max(0, shake - sec * 30);
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2b2250');
      bg.addColorStop(1, '#130d2e');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      const usable = api.solo ? w * 0.9 : w * 0.56;
      scale = Math.min(usable / cols, (h * 0.86) / rows);
      ox = (w - cols * scale) / 2 + (shake ? fx(-shake, shake) : 0);
      oy = (h - rows * scale) / 2 + (shake ? fx(-shake, shake) : 0);

      tiles.forEach((t, i) => {
        if (t.gone) return;
        const c = i % cols;
        const r = Math.floor(i / cols);
        const cracking = t.crackAt !== null;
        const k = cracking ? Math.min(1, (now - t.crackAt!) / CRACK_MS) : 0;
        const jitter = cracking ? fx(-2, 2) * k : 0;
        const x = ox + c * scale + jitter;
        const y = oy + r * scale + k * 6;
        const pad = 3;
        g.fillStyle = '#4a3f6b';
        g.fillRect(x + pad, y + pad + 6, scale - pad * 2, scale - pad * 2);
        const warm = Math.min(1, t.weight / limit);
        g.fillStyle = cracking ? '#ffb3a7' : (c + r) % 2 ? '#fff6e9' : '#ffe6c2';
        g.globalAlpha = 1 - k * 0.5;
        g.fillRect(x + pad, y + pad, scale - pad * 2, scale - pad * 2);
        if (!cracking && warm > 0.3) {
          g.fillStyle = `rgba(255,90,54,${(warm - 0.3) * 0.5})`;
          g.fillRect(x + pad, y + pad, scale - pad * 2, scale - pad * 2);
        }
        if (cracking) {
          g.strokeStyle = INK;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x + scale * 0.2, y + scale * 0.3);
          g.lineTo(x + scale * 0.5, y + scale * 0.55);
          g.lineTo(x + scale * 0.45, y + scale * 0.8);
          g.moveTo(x + scale * 0.5, y + scale * 0.55);
          g.lineTo(x + scale * 0.8, y + scale * 0.45);
          g.stroke();
        }
        g.globalAlpha = 1;
      });
      if (star) {
        const c = star.i % cols;
        const r = Math.floor(star.i / cols);
        g.font = `${scale * 0.55}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('⭐', ox + (c + 0.5) * scale, oy + (r + 0.5) * scale + Math.sin(now / 200) * 3);
      }

      for (const b of [...blobs].sort((a, c) => Number(a.alive) - Number(c.alive))) {
        const x = ox + b.p.x * scale;
        const y = oy + b.p.y * scale;
        let r = RADIUS * scale;
        g.save();
        if (!b.alive) {
          if (b.fall >= 1) {
            g.restore();
            continue;
          }
          g.globalAlpha = 1 - b.fall;
          r *= 1 - b.fall * 0.8;
        }
        g.fillStyle = b.color;
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        if (b.alive) {
          const ax = Math.cos(b.aim);
          const ay = Math.sin(b.aim);
          for (const s of [-1, 1]) {
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(
              x + ax * r * 0.3 - ay * r * 0.35 * s,
              y + ay * r * 0.3 + ax * r * 0.35 * s,
              r * 0.27,
              0,
              Math.PI * 2,
            );
            g.fill();
            g.fillStyle = INK;
            g.beginPath();
            g.arc(
              x + ax * r * 0.42 - ay * r * 0.35 * s,
              y + ay * r * 0.42 + ax * r * 0.35 * s,
              r * 0.12,
              0,
              Math.PI * 2,
            );
            g.fill();
          }
          const tip = r * (b.walking ? 1.9 : 1.7);
          g.fillStyle = b.walking ? '#ffc93c' : b.color;
          g.beginPath();
          g.moveTo(x + ax * tip, y + ay * tip);
          g.lineTo(x + Math.cos(b.aim + 0.4) * r * 1.2, y + Math.sin(b.aim + 0.4) * r * 1.2);
          g.lineTo(x + Math.cos(b.aim - 0.4) * r * 1.2, y + Math.sin(b.aim - 0.4) * r * 1.2);
          g.closePath();
          g.fill();
          g.stroke();
          if (!api.solo) {
            g.fillStyle = '#fff';
            g.font = `${Math.max(11, r * 0.6)}px Mitr, Kanit, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'alphabetic';
            g.fillText(b.name, x, y - r * 2);
          }
        }
        g.restore();
      }
      parts = stepParticles(g, parts, sec);
    },

    input(index, down) {
      const b = blobs[index];
      if (b?.alive) b.walking = down;
    },

    alive: () => blobs.filter((b) => b.alive).map((b) => b.id),
  };
}

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  return mountArena(host, ctx, {
    make: makeWorld,
    text: {
      th: {
        howTo: 'พื้นจะแตกถ้ายืนนาน และแตกเองเรื่อย ๆ! กดค้าง = เดินตามลูกศร ปล่อย = ลูกศรหมุน ชนเพื่อนให้ตกพื้น!',
        soloHowTo: 'กดค้างที่ไหนก็ได้ = เดินตามลูกศร ปล่อย = ลูกศรหมุน\nอย่ายืนนาน พื้นจะแตก! เก็บดาว ⭐ ได้แต้ม',
        button: 'กดค้าง = เดิน',
        round: (n) => `รอบ ${n}`,
        go: 'ไป!',
        win: (n) => `${n} รอดคนสุดท้าย!`,
        draw: 'ตกพร้อมกัน — ไม่มีใครได้แต้ม',
        firstTo: (n) => `ใครชนะ ${n} รอบก่อนชนะ`,
      },
      en: {
        howTo:
          'Tiles crack if you stand too long — and at random! Hold = walk where your arrow points, release = arrow turns. Shove others off!',
        soloHowTo:
          'Hold anywhere to walk where your arrow points; release and it turns.\nDon’t stand still — tiles crack! Grab ⭐',
        button: 'Hold = walk',
        round: (n) => `Round ${n}`,
        go: 'Go!',
        win: (n) => `${n} is the last one standing!`,
        draw: 'Everyone fell — no point',
        firstTo: (n) => `First to ${n} round wins`,
      },
    },
  });
}
