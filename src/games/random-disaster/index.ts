import { Box, Circle, World, type Body } from 'planck';
import type { GameContext, GameInstance } from '@/core/game/contract';
import { mountArena, type ArenaApi, type ArenaWorld } from '../_shared/ArenaShell';
import { burst, fx, stepParticles, type Particle } from '../_shared/canvas';
import {
  DISASTER_MS,
  GROUND_LEFT,
  GROUND_RIGHT,
  GROUND_TOP,
  JUMP_V,
  PLATFORMS,
  RUN_SPEED,
  WARN_MS,
  WORLD_H,
  WORLD_W,
  calmGap,
  gravityFor,
  isOut,
  nextDisaster,
  walkDir,
  type Disaster,
} from './logic';

/** Random Disaster — see README.md. Physics: Planck.js (D-006). Shell: _shared/ArenaShell.ts. */
const INK = '#231942';
const STEP = 1 / 60;

const TEXT = {
  th: {
    warn: '⚠️ ภัยกำลังมา…',
    meteor: '☄️ ฝนอุกกาบาต!',
    lava: '🌋 พื้นเป็นลาวา! ขึ้นที่สูง!',
    wind: '🌪️ พายุลมแรง!',
    quake: '🌍 แผ่นดินไหว!',
    lowgrav: '🪐 แรงโน้มถ่วงต่ำ!',
  },
  en: {
    warn: '⚠️ Something is coming…',
    meteor: '☄️ Meteor shower!',
    lava: '🌋 The floor is lava! Get up high!',
    wind: '🌪️ Hurricane!',
    quake: '🌍 Earthquake!',
    lowgrav: '🪐 Low gravity!',
  },
} as const;

interface Runner {
  id: string;
  name: string;
  color: string;
  body: Body | null;
  dir: 1 | -1;
  r: number;
  alive: boolean;
  ground: boolean;
  onIsland: boolean;
  out: { x: number; y: number; t: number } | null;
}

function makeWorld(api: ArenaApi): ArenaWorld {
  const { ctx } = api;
  const t = TEXT[ctx.locale];
  const mods = {
    chaos: ctx.modifiers.includes('chaos'),
    giant: ctx.modifiers.includes('giant'),
    lowgrav: ctx.modifiers.includes('lowgrav'),
  };
  let world = new World();
  let island: Body | null = null;
  let runners: Runner[] = [];
  let meteors: Body[] = [];
  /** When each meteor landed (it crumbles away shortly after). */
  const splashed = new WeakMap<Body, number>();
  let parts: Particle[] = [];
  let acc = 0;
  let elapsed = 0;
  let state: { kind: 'calm' | 'warn' | 'active'; until: number; disaster: Disaster | null } = {
    kind: 'calm',
    until: 0,
    disaster: null,
  };
  let last: Disaster | null = null;
  let windDir = 1;
  let nextMeteor = 0;
  let nextQuake = 0;
  let shake = 0;
  let coin: { x: number; y: number } | null = null;
  let nextCoin = 3000;
  let scale = 1;
  let ox = 0;
  let oy = 0;

  const active = (d: Disaster) => state.kind === 'active' && state.disaster === d;

  const sx = (x: number) => ox + x * scale;
  const sy = (y: number) => oy + (WORLD_H - y) * scale;

  return {
    setup() {
      world = new World({ x: 0, y: gravityFor(null, mods.lowgrav) });
      island = world.createBody({
        type: 'static',
        position: { x: (GROUND_LEFT + GROUND_RIGHT) / 2, y: GROUND_TOP / 2 },
      });
      island.createFixture({
        shape: new Box((GROUND_RIGHT - GROUND_LEFT) / 2, GROUND_TOP / 2),
        friction: 0.6,
      });
      island.setUserData('island');
      for (const p of PLATFORMS) {
        const b = world.createBody({ type: 'static', position: { x: p.x, y: p.y } });
        b.createFixture({ shape: new Box(p.hw, p.hh), friction: 0.6 });
        b.setUserData('platform');
      }
      const n = ctx.players.length;
      runners = ctx.players.map((p, i) => {
        const r = mods.giant ? 0.55 : 0.4;
        const x = n === 1 ? 8 : 3 + (i * 10) / Math.max(1, n - 1);
        const body = world.createBody({
          type: 'dynamic',
          position: { x, y: GROUND_TOP + r + 0.05 },
          fixedRotation: true,
          bullet: true,
        });
        body.createFixture({ shape: new Circle(r), density: 1, friction: 0.3, restitution: 0.1 });
        body.setUserData(p.id);
        return {
          id: p.id,
          name: p.name,
          color: p.color.hex,
          body,
          dir: (i % 2 ? -1 : 1) as 1 | -1,
          r,
          alive: true,
          ground: true,
          onIsland: true,
          out: null,
        };
      });
      meteors = [];
      parts = [];
      acc = 0;
      elapsed = 0;
      last = null;
      state = { kind: 'calm', until: 4000, disaster: null };
      coin = null;
      nextCoin = 3000;
    },

    step(dt) {
      elapsed += dt;
      // Disaster timeline: calm → warning → active → calm …
      if (elapsed >= state.until) {
        if (state.kind === 'calm') {
          const d = nextDisaster(ctx.rng, last);
          state = { kind: 'warn', until: elapsed + WARN_MS, disaster: d };
          api.flash(t.warn, WARN_MS);
          ctx.audio.play('countdown');
        } else if (state.kind === 'warn') {
          state = { kind: 'active', until: elapsed + DISASTER_MS, disaster: state.disaster };
          last = state.disaster;
          windDir = ctx.rng.chance(0.5) ? 1 : -1;
          api.flash(t[state.disaster!], 1600);
          ctx.audio.play('go');
          ctx.haptics.vibrate('medium');
        } else {
          state = { kind: 'calm', until: elapsed + calmGap(ctx.rng, elapsed, mods.chaos), disaster: null };
        }
      }
      world.setGravity({ x: 0, y: gravityFor(active('lowgrav') ? 'lowgrav' : null, mods.lowgrav) });

      acc += dt / 1000;
      while (acc >= STEP) {
        acc -= STEP;
        const now = elapsed;
        if (active('meteor') && now >= nextMeteor) {
          const r = ctx.rng.range(0.3, 0.6);
          const m = world.createBody({
            type: 'dynamic',
            position: { x: ctx.rng.range(1, WORLD_W - 1), y: WORLD_H + 1 },
            bullet: true,
          });
          m.createFixture({ shape: new Circle(r), density: 2.5, restitution: 0.3 });
          m.setLinearVelocity({ x: ctx.rng.range(-2, 2), y: -9 });
          m.setUserData('meteor');
          meteors.push(m);
          nextMeteor = now + 330;
        }
        for (const ru of runners) {
          const b = ru.body;
          if (!ru.alive || !b) continue;
          const p = b.getPosition();
          const v = b.getLinearVelocity();
          // Standing on something below us?
          let ground = false;
          let onIsland = false;
          for (let e = b.getContactList(); e; e = e.next ?? null) {
            if (!e.contact.isTouching()) continue;
            const other = e.other!;
            if (other.getPosition().y < p.y - ru.r * 0.5) {
              ground = true;
              if (other.getUserData() === 'island') onIsland = true;
            }
          }
          ru.ground = ground;
          ru.onIsland = onIsland;
          ru.dir = walkDir(p.x, ru.dir, onIsland, ru.r);
          // Walk: steer the horizontal speed; wind adds a push.
          const wantX = ru.dir * RUN_SPEED;
          const nvx = v.x + (wantX - v.x) * (ground ? 0.25 : 0.06);
          b.setLinearVelocity({ x: nvx, y: v.y });
          if (active('wind')) b.applyForceToCenter({ x: windDir * 22 * b.getMass(), y: 0 }, true);
          if (active('quake') && ground && now >= nextQuake) {
            b.applyLinearImpulse(
              { x: ctx.rng.range(-3, 3) * b.getMass(), y: ctx.rng.range(3, 6) * b.getMass() },
              b.getWorldCenter(),
              true,
            );
          }
        }
        if (active('quake') && now >= nextQuake) {
          nextQuake = now + 450;
          shake = 8;
        }
        world.step(STEP, 8, 3);
      }

      // Meteors: clean up and splash.
      meteors = meteors.filter((m) => {
        const p = m.getPosition();
        if (
          // Landed on anything (island, platform, a runner or another meteor).
          p.y < WORLD_H - 1 &&
          Math.abs(m.getLinearVelocity().y) < 2 &&
          !splashed.has(m)
        ) {
          splashed.set(m, elapsed);
          burst(parts, sx(p.x), sy(p.y), '#ff8a3c', 10, 200);
          shake = Math.max(shake, 4);
          ctx.audio.play('tap');
        }
        const landed = splashed.get(m);
        if (p.y < -3 || (landed !== undefined && elapsed - landed > 1200)) {
          if (landed !== undefined && p.y > -1) burst(parts, sx(p.x), sy(p.y), '#8a5a44', 8, 120);
          world.destroyBody(m);
          return false;
        }
        return true;
      });

      // Knock-outs.
      for (const ru of runners) {
        if (!ru.alive || !ru.body) continue;
        const p = ru.body.getPosition();
        if (isOut(p.x, p.y, ru.onIsland, active('lava'))) {
          ru.alive = false;
          ru.out = { x: p.x, y: p.y, t: 0 };
          world.destroyBody(ru.body);
          ru.body = null;
          burst(parts, sx(p.x), sy(p.y), active('lava') ? '#ff5a36' : '#7ec8ff', 24, 280);
          shake = 10;
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
        }
      }

      // Solo coins.
      if (api.solo) {
        if (!coin && elapsed >= nextCoin) {
          const spot = ctx.rng.pick([...PLATFORMS, { x: 8, y: 0.8, hw: 5, hh: 0.2 }]);
          coin = { x: spot.x + ctx.rng.range(-spot.hw * 0.7, spot.hw * 0.7), y: spot.y + spot.hh + 0.6 };
        }
        const me = runners[0];
        if (coin && me?.body) {
          const p = me.body.getPosition();
          if (Math.hypot(p.x - coin.x, p.y - coin.y) < me.r + 0.35) {
            api.bonus(30);
            burst(parts, sx(coin.x), sy(coin.y), '#ffc93c', 12, 200);
            ctx.audio.play('score');
            coin = null;
            nextCoin = elapsed + 3000;
          }
        }
      }
    },

    draw(g, w, h, dt) {
      const sec = dt / 1000;
      shake = Math.max(0, shake - sec * 30);
      const usable = api.solo ? w : w * 0.6;
      scale = Math.min(usable / WORLD_W, h / WORLD_H);
      ox = (w - WORLD_W * scale) / 2 + (shake ? fx(-shake, shake) : 0);
      oy = (h - WORLD_H * scale) / 2 + (shake ? fx(-shake, shake) : 0);
      const lava = active('lava');
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, lava ? '#5a1e2e' : active('lowgrav') ? '#1d1a4a' : '#7ec8ff');
      sky.addColorStop(1, lava ? '#ff8a3c' : '#ffe9cc');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      if (active('lowgrav')) {
        g.fillStyle = 'rgba(255,255,255,0.6)';
        for (let i = 0; i < 30; i++) g.fillRect((i * 97) % w, (i * 53) % h, 2, 2);
      }
      // Sea
      g.fillStyle = '#2a7de0';
      const seaY = sy(0.2);
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 12) g.lineTo(x, seaY + Math.sin(x / 30 + elapsed / 300) * 4);
      g.lineTo(w, h);
      g.closePath();
      g.fill();
      // Island
      g.fillStyle = lava ? '#ff5a36' : '#f2d28a';
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.fillRect(sx(GROUND_LEFT), sy(GROUND_TOP), (GROUND_RIGHT - GROUND_LEFT) * scale, GROUND_TOP * scale);
      g.strokeRect(sx(GROUND_LEFT), sy(GROUND_TOP), (GROUND_RIGHT - GROUND_LEFT) * scale, GROUND_TOP * scale);
      if (lava) {
        g.fillStyle = `rgba(255,201,60,${0.4 + 0.3 * Math.sin(elapsed / 120)})`;
        g.fillRect(sx(GROUND_LEFT), sy(GROUND_TOP), (GROUND_RIGHT - GROUND_LEFT) * scale, 6);
      }
      for (const p of PLATFORMS) {
        g.fillStyle = '#b07a4a';
        g.fillRect(sx(p.x - p.hw), sy(p.y + p.hh), p.hw * 2 * scale, p.hh * 2 * scale);
        g.strokeRect(sx(p.x - p.hw), sy(p.y + p.hh), p.hw * 2 * scale, p.hh * 2 * scale);
      }
      if (active('wind')) {
        g.strokeStyle = 'rgba(255,255,255,0.7)';
        g.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const yy = (((i * 61) % 100) / 100) * h;
          const xx = (((((elapsed / 2) * windDir + i * 137) % (w + 80)) + w + 80) % (w + 80)) - 40;
          g.beginPath();
          g.moveTo(xx, yy);
          g.lineTo(xx + 30 * windDir, yy);
          g.stroke();
        }
      }
      if (coin) {
        g.font = `${scale * 0.7}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('🪙', sx(coin.x), sy(coin.y) + Math.sin(elapsed / 200) * 3);
      }
      for (const m of meteors) {
        const p = m.getPosition();
        const r = (m.getFixtureList()!.getShape() as Circle).getRadius() * scale;
        g.fillStyle = 'rgba(255,138,60,0.35)';
        g.beginPath();
        g.arc(sx(p.x), sy(p.y) - r, r * 1.3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#8a5a44';
        g.strokeStyle = INK;
        g.beginPath();
        g.arc(sx(p.x), sy(p.y), r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      for (const ru of runners) {
        let x: number;
        let y: number;
        if (ru.body) {
          const p = ru.body.getPosition();
          x = sx(p.x);
          y = sy(p.y);
        } else if (ru.out && ru.out.t < 1) {
          ru.out.t += sec * 1.5;
          x = sx(ru.out.x);
          y = sy(ru.out.y) + ru.out.t * 40;
          g.globalAlpha = 1 - ru.out.t;
        } else continue;
        const r = ru.r * scale;
        g.fillStyle = ru.color;
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(x + ru.dir * r * 0.35, y - r * 0.15, r * 0.28, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(x + ru.dir * r * 0.45, y - r * 0.15, r * 0.13, 0, Math.PI * 2);
        g.fill();
        if (!api.solo && ru.alive) {
          g.fillStyle = INK;
          g.font = `${Math.max(11, r * 0.7)}px Mitr, Kanit, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'alphabetic';
          g.fillText(ru.name, x, y - r * 1.5);
        }
        g.globalAlpha = 1;
      }
      parts = stepParticles(g, parts, sec);
      if (state.kind === 'active') {
        const left = Math.max(0, state.until - elapsed) / DISASTER_MS;
        g.fillStyle = 'rgba(35,25,66,0.5)';
        g.fillRect(w * 0.3, 8, w * 0.4, 8);
        g.fillStyle = '#ffc93c';
        g.fillRect(w * 0.3, 8, w * 0.4 * left, 8);
      }
    },

    input(index, down) {
      if (!down) return;
      const ru = runners[index];
      const b = ru?.body;
      if (!ru?.alive || !b || !ru.ground) return;
      const v = b.getLinearVelocity();
      b.setLinearVelocity({ x: v.x, y: JUMP_V });
      ctx.audio.play('tap');
    },

    alive: () => runners.filter((r) => r.alive).map((r) => r.id),
  };
}

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  return mountArena(host, ctx, {
    make: makeWorld,
    text: {
      th: {
        howTo:
          'ทุกคนเดินไปมาบนเกาะ แตะ = กระโดด ภัยพิบัติสุ่มจะมาเรื่อย ๆ อุกกาบาต ลาวา พายุ แผ่นดินไหว! ตกทะเลหรือโดนลาวา = ออก',
        soloHowTo: 'แตะที่ไหนก็ได้ = กระโดด\nรอดจากภัยพิบัติให้นานที่สุด เก็บเหรียญ 🪙 ได้แต้ม',
        button: 'แตะ = กระโดด',
        round: (n) => `รอบ ${n}`,
        go: 'เริ่ม!',
        win: (n) => `${n} รอดคนสุดท้าย!`,
        draw: 'ไม่มีใครรอด — ไม่มีใครได้แต้ม',
        firstTo: (n) => `ใครชนะ ${n} รอบก่อนชนะ`,
      },
      en: {
        howTo:
          'Everyone walks back and forth on the island — tap to jump. Random disasters strike: meteors, lava, storms, quakes! Sea or lava = out.',
        soloHowTo: 'Tap anywhere to jump.\nSurvive the disasters as long as you can; grab 🪙 for points.',
        button: 'Tap = jump',
        round: (n) => `Round ${n}`,
        go: 'Go!',
        win: (n) => `${n} survives!`,
        draw: 'Nobody survived — no point',
        firstTo: (n) => `First to ${n} round wins`,
      },
    },
  });
}
