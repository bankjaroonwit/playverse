import type { GameContext, GameInstance } from '@/core/game/contract';
import {
  ARENA_RADIUS,
  CHARGE_MS,
  POWER_EVERY_MS,
  POWER_KINDS,
  SHRINK_DELAY_S,
  arenaRadiusAt,
  botShouldDash,
  buttonZones,
  matchOver,
  powerSpot,
  roundHazard,
  roundOutcome,
  soloHazard,
  soloResult,
  spawnPositions,
  versusResult,
  type Hazard,
  type PowerKind,
  type Vec,
} from './logic';
import { Arena, BUMPERS, BUMPER_RADIUS, SWEEPER_LENGTH, SWEEPER_WIDTH, type Bump, type Fighter } from './sim';
import { TEXT } from './text';

/**
 * Physics Chaos — top-down sumo on a round platform (Canvas 2D + Planck.js).
 * One-button control: the arrow spins; hold to freeze it and charge, release to dash
 * (with a little aim assist). Power-ups and per-round hazards keep rounds different.
 * See README.md.
 */
const STEP = 1 / 60;
const SOLO_LIMIT_MS = 120_000;
const KO_WINDOW_MS = 3000;
const INK = '#231942';
const BOT_COLORS = ['#8d99ae', '#7d8597', '#a3a9b5'];
const POWER_EMOJI: Record<PowerKind, string> = { big: '🍄', turbo: '⚡', heavy: '🪨', boom: '💥' };
const POWER_COLOR: Record<PowerKind, string> = {
  big: '#ff7eb6',
  turbo: '#ffc93c',
  heavy: '#8d99ae',
  boom: '#ff5a36',
};

/** Cosmetic randomness (particles, shake) stays off the seeded game RNG. */
const fx = (min: number, max: number) => min + Math.random() * (max - min);

type Phase = 'ready' | 'intro' | 'fight' | 'roundEnd' | 'over';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}
interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
interface PowerUp {
  kind: PowerKind;
  pos: Vec;
  born: number;
}

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const target = Number(ctx.settings.wins ?? '2');
  const mods = {
    ice: ctx.modifiers.includes('ice'),
    giant: ctx.modifiers.includes('giant'),
    bumpers: ctx.modifiers.includes('bumpers'),
  };
  const me = ctx.players[0]!;

  // ---- DOM ----------------------------------------------------------------
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  const banner = document.createElement('div');
  banner.style.cssText =
    'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:56%;text-align:center;white-space:pre-line;' +
    'pointer-events:none;font-family:Mitr,Kanit,sans-serif;color:#fff;font-size:clamp(18px,4.5vmin,40px);' +
    `text-shadow:0 2px 0 ${INK};line-height:1.3;background:rgba(35,25,66,0.78);border-radius:18px;padding:8px 16px;`;
  root.append(canvas);

  const zones = buttonZones(ctx.players.length);
  const pips: HTMLDivElement[] = [];
  const buttons = zones.map((z) => {
    const p = ctx.players[z.index]!;
    const b = document.createElement('div');
    b.style.cssText =
      `position:absolute;left:${z.x * 100}%;top:${z.y * 100}%;width:${z.w * 100}%;height:${z.h * 100}%;` +
      'box-sizing:border-box;display:flex;align-items:center;justify-content:center;pointer-events:none;' +
      'transition:background-color 80ms, transform 80ms;';
    if (!solo) {
      b.style.background = `${p.color.hex}33`;
      b.style.border = `4px solid ${p.color.hex}`;
      b.style.borderRadius = '24px';
      const label = document.createElement('div');
      label.style.cssText =
        `transform:rotate(${z.rotate}deg);white-space:nowrap;text-align:center;font-family:Mitr,Kanit,sans-serif;color:#fff;` +
        `text-shadow:0 2px 0 ${INK};`;
      label.innerHTML =
        `<div style="font-size:20px">${escapeHtml(p.name)}</div>` +
        `<div style="font-size:12px;opacity:.85;line-height:1.25">${t.dash.split(' · ').join('<br>')}</div>`;
      const pip = document.createElement('div');
      pip.style.cssText = 'font-size:16px;letter-spacing:2px;margin-top:2px;';
      label.append(pip);
      pips[z.index] = pip;
      b.append(label);
    }
    root.append(b);
    return b;
  });
  root.append(banner);
  host.append(root);

  // Seeded starfield (twinkles with time).
  const stars = Array.from({ length: 70 }, () => ({
    x: ctx.rng.next(),
    y: ctx.rng.next(),
    r: ctx.rng.range(0.6, 1.9),
    p: ctx.rng.range(0, 6.28),
  }));

  let W = 0;
  let H = 0;
  let dpr = 1;
  const resize = () => {
    const r = root.getBoundingClientRect();
    W = r.width;
    H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    draw();
  };

  // ---- Game state ---------------------------------------------------------
  let arena!: Arena;
  let phase: Phase = 'ready';
  let roundNo = 1;
  let roundTime = 0;
  let acc = 0;
  let lastBump = 0;
  let nextBot = 0;
  let soloKOs = 0;
  let nextPowerAt = 0;
  let shake = 0;
  let particles: Particle[] = [];
  let floaters: Floater[] = [];
  let powerUps: PowerUp[] = [];
  const trails = new Map<string, Vec[]>();
  const wins: Record<string, number> = {};
  const kos: Record<string, number> = {};
  const clearScores = () => {
    for (const p of ctx.players) {
      wins[p.id] = 0;
      kos[p.id] = 0;
    }
    renderPips();
  };

  function renderPips() {
    for (const p of ctx.players) {
      const el = pips[ctx.players.indexOf(p)];
      if (el)
        el.textContent = '★'.repeat(wins[p.id] ?? 0) + '☆'.repeat(Math.max(0, target - (wins[p.id] ?? 0)));
    }
  }

  const say = (text: string, small = false) => {
    banner.textContent = text;
    banner.style.display = text ? 'block' : 'none';
    banner.style.fontSize = small ? 'clamp(15px,3.4vmin,24px)' : 'clamp(22px,6vmin,46px)';
  };
  const flash = (text: string, ms = 1200) => {
    say(text, true);
    ctx.timer.after(ms, () => banner.textContent === text && say(''));
  };

  function burst(at: Vec, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = fx(0, Math.PI * 2);
      const v = fx(speed * 0.3, speed);
      const max = fx(0.35, 0.8);
      particles.push({
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: max,
        max,
        size: fx(0.12, 0.3),
        color,
      });
    }
    if (particles.length > 400) particles = particles.slice(-400);
  }
  const float = (at: Vec, text: string, color = '#fff') =>
    floaters.push({ x: at.x, y: at.y, text, color, life: 1 });

  function onBump({ b, at, strength }: Bump) {
    const now = ctx.timer.now();
    if (now - lastBump > 70) {
      lastBump = now;
      ctx.audio.play('tap');
    }
    if (strength > 4) {
      burst(at, b ? '#fff6e9' : '#ffc93c', Math.min(16, Math.round(strength)), strength * 0.5);
      shake = Math.max(shake, Math.min(10, strength * 0.6));
    }
    if (b && strength > 6) ctx.haptics.vibrate('light');
  }

  function setupRound() {
    const hazard: Hazard = solo
      ? soloHazard(0, mods.bumpers)
      : roundHazard(roundNo, ctx.rng.next(), mods.bumpers);
    arena = new Arena({ ice: mods.ice, giant: mods.giant, hazard }, onBump);
    roundTime = 0;
    acc = 0;
    particles = [];
    floaters = [];
    powerUps = [];
    trails.clear();
    nextPowerAt = 4000;
    if (solo) {
      arena.add({ id: me.id, color: me.color.hex, name: me.name, bot: false }, { x: -3, y: 0 }, 0);
      spawnBot();
    } else {
      spawnPositions(ctx.players.length).forEach((pos, i) => {
        const p = ctx.players[i]!;
        arena.add(
          { id: p.id, color: p.color.hex, name: p.name, bot: false },
          pos,
          Math.atan2(-pos.y, -pos.x),
        );
      });
    }
    return hazard;
  }

  function spawnBot() {
    const mine = arena.fighters.get(me.id);
    const mp = mine ? arena.position(mine) : { x: 0, y: 0 };
    const a = Math.atan2(mp.y, mp.x) + Math.PI + ctx.rng.range(-1, 1);
    const pos = { x: Math.cos(a) * ARENA_RADIUS * 0.65, y: Math.sin(a) * ARENA_RADIUS * 0.65 };
    const id = `bot-${nextBot++}`;
    arena.add(
      { id, color: BOT_COLORS[nextBot % BOT_COLORS.length]!, name: 'BOT', bot: true },
      pos,
      ctx.rng.range(0, 6.28),
    );
    burst(pos, '#ffffff', 10, 4);
  }

  const radius = () => arenaRadiusAt(roundTime, !solo);

  function thinkBots() {
    const mine = arena.fighters.get(me.id);
    if (!mine?.alive) return;
    const goal = arena.position(mine);
    const now = ctx.timer.now();
    // Gentle at first, sharper as your knockout count grows.
    const eagerness = Math.min(0.16, 0.05 + soloKOs * 0.01);
    const cooldown = Math.max(600, 1300 - soloKOs * 60);
    for (const f of arena.fighters.values()) {
      if (!f.bot || !f.alive || now < f.readyAt) continue;
      if (botShouldDash(arena.position(f), f.aim, goal, radius()) && ctx.rng.chance(eagerness)) {
        arena.botDash(f.id, ctx.rng.range(0, Math.min(CHARGE_MS, 200 + soloKOs * 50)), cooldown);
      }
    }
  }

  function spawnPowerUps(now: number) {
    if (now < nextPowerAt || powerUps.length >= 2) return;
    nextPowerAt = now + POWER_EVERY_MS * ctx.rng.range(0.7, 1.3);
    const kind = ctx.rng.pick(POWER_KINDS);
    const pos = powerSpot(ctx.rng.next(), ctx.rng.next(), radius());
    powerUps.push({ kind, pos, born: now });
    burst(pos, POWER_COLOR[kind], 8, 3);
  }

  function collectPowerUps() {
    for (const f of arena.fighters.values()) {
      if (!f.alive) continue;
      const p = arena.position(f);
      const hit = powerUps.findIndex((u) => Math.hypot(u.pos.x - p.x, u.pos.y - p.y) < f.radius + 0.7);
      if (hit < 0) continue;
      const u = powerUps[hit]!;
      powerUps.splice(hit, 1);
      arena.givePower(f, u.kind);
      burst(u.pos, POWER_COLOR[u.kind], u.kind === 'boom' ? 40 : 18, u.kind === 'boom' ? 12 : 6);
      float(p, t.power[u.kind], POWER_COLOR[u.kind]);
      if (u.kind === 'boom') shake = 12;
      ctx.audio.play('score');
      if (!f.bot) ctx.haptics.vibrate('success');
    }
    // Power-ups that the shrinking edge reaches disappear.
    powerUps = powerUps.filter((u) => Math.hypot(u.pos.x, u.pos.y) < radius() - 0.6);
  }

  function handleFallen(fallen: Fighter[]) {
    const now = ctx.timer.now();
    for (const f of fallen) {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
      shake = 14;
      burst(f.fall!.pos, f.color, 30, 9);
      float(f.fall!.pos, t.ko, '#ff4d8d');
      const hit = f.lastHit;
      if (hit && now - hit.at < KO_WINDOW_MS && kos[hit.by] !== undefined) kos[hit.by]! += 1;
      if (solo) {
        if (f.id === me.id) return endSolo();
        soloKOs += 1;
        ctx.reportScore(me.id, 1);
        const h = soloHazard(soloKOs, mods.bumpers);
        if (h !== 'none' && !arena.hazards.has(h)) {
          arena.addHazard(h);
          flash(t.hazard[h]);
        }
        ctx.timer.after(900, () => {
          if (phase !== 'fight') return;
          spawnBot();
          // More bots at once as you get better (max 3).
          const alive = [...arena.fighters.values()].filter((x) => x.bot && x.alive).length;
          if (alive < Math.min(3, 1 + Math.floor(soloKOs / 3))) spawnBot();
        });
      }
    }
    if (!solo && phase === 'fight' && fallen.length) {
      const alive = ctx.players.filter((p) => arena.fighters.get(p.id)?.alive).map((p) => p.id);
      const outcome = roundOutcome(alive);
      if (outcome.over) endRound(outcome.winner);
    }
  }

  function endRound(winner: string | null) {
    phase = 'roundEnd';
    if (winner) {
      wins[winner]! += 1;
      ctx.reportScore(winner, 1);
      renderPips();
      say(t.roundWin(ctx.players.find((p) => p.id === winner)!.name));
      const wf = arena.fighters.get(winner);
      if (wf) burst(arena.position(wf), '#ffc93c', 40, 8);
    } else say(t.draw, true);
    ctx.audio.play('score');
    ctx.timer.after(2200, () => {
      if (matchOver(wins, target)) {
        phase = 'over';
        ctx.finish(versusResult(wins, kos));
        return;
      }
      roundNo += 1;
      const hazard = setupRound();
      phase = 'intro';
      say(`${t.round(roundNo)}${hazard !== 'none' ? `\n${t.hazard[hazard]}` : ''}`);
      ctx.timer.after(hazard !== 'none' ? 1600 : 1000, () => {
        phase = 'fight';
        say(t.go);
        ctx.audio.play('go');
        ctx.timer.after(700, () => phase === 'fight' && say(''));
      });
    });
  }

  function endSolo() {
    if (phase === 'over') return;
    phase = 'over';
    ctx.hud.setTimer(null);
    ctx.timer.after(1200, () => ctx.finish(soloResult(me.id, soloKOs)));
  }

  // ---- Loop ---------------------------------------------------------------
  ctx.onFrame((dt) => {
    const sec = dt / 1000;
    acc += sec;
    while (acc >= STEP) {
      acc -= STEP;
      if (phase === 'intro' || phase === 'ready') break;
      const now = ctx.timer.now();
      if (phase === 'fight') {
        roundTime += STEP;
        if (solo) thinkBots();
        spawnPowerUps(now);
      }
      arena.setTime(now);
      handleFallen(arena.step(STEP, radius()));
      collectPowerUps();
      // Drop fully fallen bots so the world stays small in long solo runs.
      for (const f of arena.fighters.values()) if (f.bot && f.fall && f.fall.t >= 1) arena.remove(f.id);
    }
    if (phase === 'intro') acc = 0;

    // Effects run on real frame time.
    for (const p of particles) {
      p.x += p.vx * sec;
      p.y += p.vy * sec;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= sec;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floaters) {
      f.y -= sec * 1.6;
      f.life -= sec * 0.9;
    }
    floaters = floaters.filter((f) => f.life > 0);
    shake = Math.max(0, shake - sec * 40);
    for (const f of arena.fighters.values()) {
      const trail = trails.get(f.id) ?? [];
      const v = arena.velocity(f);
      if (f.alive && Math.hypot(v.x, v.y) > 6) trail.push(arena.position(f));
      else trail.shift();
      if (trail.length > 8) trail.shift();
      trails.set(f.id, trail);
    }

    if (solo && phase === 'fight') ctx.hud.setTimer(Math.max(0, SOLO_LIMIT_MS - ctx.timer.now()));
    if (!solo && phase === 'fight' && roundTime > SHRINK_DELAY_S && banner.textContent === '')
      say(t.shrinking, true);
    draw();
  });

  const pressFx = (zone: number, on: boolean) => {
    if (solo) return;
    const b = buttons[zone]!;
    const c = ctx.players[zone]!.color.hex;
    b.style.background = on ? `${c}88` : `${c}33`;
    b.style.transform = on ? 'scale(0.96)' : '';
  };

  ctx.input.bindZones(root, zones, {
    down: ({ zone }) => {
      if (phase !== 'fight') return;
      arena.press(solo ? me.id : ctx.players[zone]!.id);
      pressFx(zone, true);
    },
    up: ({ zone }) => {
      pressFx(zone, false);
      if (phase !== 'fight') return;
      const id = solo ? me.id : ctx.players[zone]!.id;
      if (arena.release(id)) {
        ctx.haptics.vibrate('light');
        const f = arena.fighters.get(id);
        if (f) {
          const p = arena.position(f);
          burst(
            { x: p.x - Math.cos(f.aim) * f.radius, y: p.y - Math.sin(f.aim) * f.radius },
            '#ffffff',
            6,
            3,
          );
        }
      }
    },
  });

  // ---- Drawing ------------------------------------------------------------
  function draw() {
    const c = canvas.getContext('2d');
    if (!c || !arena || W === 0) return;
    const now = ctx.timer.now();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2b2250');
    bg.addColorStop(1, '#4a2a6b');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    for (const s of stars) {
      c.globalAlpha = 0.35 + 0.35 * Math.sin(now / 600 + s.p);
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    const sx = shake ? fx(-shake, shake) : 0;
    const sy = shake ? fx(-shake, shake) : 0;
    const cx = W / 2 + sx;
    const cy = H / 2 + sy;
    const usable = solo ? W : W * 0.56;
    const scale = (Math.min(usable, H) * 0.47) / ARENA_RADIUS;
    const R = radius() * scale;
    const shrinking = !solo && roundTime > SHRINK_DELAY_S;

    if (shrinking) {
      c.setLineDash([6, 8]);
      c.strokeStyle = 'rgba(255,77,141,0.6)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, cy, ARENA_RADIUS * scale, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }
    // Platform: drop shadow, striped wedges, rim.
    c.fillStyle = 'rgba(10,5,30,0.45)';
    c.beginPath();
    c.ellipse(cx, cy + R * 0.09, R * 1.02, R * 1.02, 0, 0, Math.PI * 2);
    c.fill();
    const wedges = 12;
    for (let i = 0; i < wedges; i++) {
      c.fillStyle = i % 2 ? '#fff6e9' : '#ffe6c2';
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, R, (i / wedges) * Math.PI * 2, ((i + 1) / wedges) * Math.PI * 2);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = shrinking ? '#ff4d8d' : INK;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.stroke();
    // Danger band near the edge.
    c.strokeStyle = shrinking ? 'rgba(255,77,141,0.35)' : 'rgba(255,90,54,0.18)';
    c.lineWidth = R * 0.12;
    c.beginPath();
    c.arc(cx, cy, R * 0.93, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(35,25,66,0.12)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, R * 0.45, 0, Math.PI * 2);
    c.stroke();

    if (arena.hazards.has('bumpers')) {
      for (const b of BUMPERS) {
        const pulse = 1 + 0.05 * Math.sin(now / 200);
        c.fillStyle = '#ffc93c';
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(cx + b.x * scale, cy + b.y * scale, BUMPER_RADIUS * scale * pulse, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = '#ff5a36';
        c.beginPath();
        c.arc(cx + b.x * scale, cy + b.y * scale, BUMPER_RADIUS * scale * 0.45, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Power-ups bob and glow.
    for (const u of powerUps) {
      const x = cx + u.pos.x * scale;
      const y = cy + u.pos.y * scale + Math.sin((now - u.born) / 250) * 3;
      const r = 0.7 * scale;
      c.fillStyle = `${POWER_COLOR[u.kind]}55`;
      c.beginPath();
      c.arc(x, y, r * (1.35 + 0.15 * Math.sin(now / 180)), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff';
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.font = `${r * 1.2}px sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(POWER_EMOJI[u.kind], x, y + 1);
    }
    c.textBaseline = 'alphabetic';

    // Trails under the fighters.
    for (const f of arena.fighters.values()) {
      const trail = trails.get(f.id);
      if (!trail) continue;
      trail.forEach((p, i) => {
        c.globalAlpha = ((i + 1) / trail.length) * 0.3;
        c.fillStyle = f.color;
        c.beginPath();
        c.arc(
          cx + p.x * scale,
          cy + p.y * scale,
          f.radius * scale * (0.5 + (i / trail.length) * 0.4),
          0,
          Math.PI * 2,
        );
        c.fill();
      });
    }
    c.globalAlpha = 1;

    const list = [...arena.fighters.values()].sort((a, b) => Number(a.alive) - Number(b.alive));
    for (const f of list) drawFighter(c, f, cx, cy, scale, now);

    if (arena.sweeper) {
      c.save();
      c.translate(cx, cy);
      c.rotate(arena.sweeperAngle());
      const L = SWEEPER_LENGTH * scale;
      const Wd = SWEEPER_WIDTH * scale;
      c.fillStyle = '#ffc93c';
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.fillRect(-L / 2, -Wd / 2, L, Wd);
      c.fillStyle = INK;
      for (let x = -L / 2; x < L / 2; x += Wd * 2) c.fillRect(x, -Wd / 2, Wd, Wd);
      c.strokeRect(-L / 2, -Wd / 2, L, Wd);
      c.fillStyle = '#ff5a36';
      c.beginPath();
      c.arc(0, 0, Wd * 1.3, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }

    for (const p of particles) {
      c.globalAlpha = Math.max(0, p.life / p.max);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(cx + p.x * scale, cy + p.y * scale, p.size * scale, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    for (const f of floaters) {
      c.globalAlpha = Math.min(1, f.life * 2);
      c.font = `${Math.max(16, scale * 1.1)}px Mitr, Kanit, sans-serif`;
      c.lineWidth = 4;
      c.strokeStyle = INK;
      c.strokeText(f.text, cx + f.x * scale, cy + f.y * scale);
      c.fillStyle = f.color;
      c.fillText(f.text, cx + f.x * scale, cy + f.y * scale);
    }
    c.globalAlpha = 1;
  }

  function drawFighter(
    c: CanvasRenderingContext2D,
    f: Fighter,
    cx: number,
    cy: number,
    scale: number,
    now: number,
  ) {
    const p = arena.position(f);
    let x = cx + p.x * scale;
    const y = cy + p.y * scale;
    let r = f.radius * scale;
    c.save();
    if (f.fall) {
      c.globalAlpha = 1 - f.fall.t;
      r *= 1 - f.fall.t * 0.85;
    }
    if (f.teeter && f.alive) x += Math.sin(now / 30) * 2;
    c.translate(x, y);
    // Shadow.
    c.fillStyle = 'rgba(35,25,66,0.18)';
    c.beginPath();
    c.ellipse(0, r * 0.25, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
    c.fill();

    // Power aura.
    if (f.power && f.alive) {
      const left = f.power.until - now;
      const blink = left < 1500 && Math.floor(now / 120) % 2 === 0;
      if (!blink) {
        c.strokeStyle = POWER_COLOR[f.power.kind];
        c.lineWidth = f.power.kind === 'heavy' ? 7 : 5;
        c.beginPath();
        c.arc(0, 0, r * 1.22 + Math.sin(now / 90) * 2, 0, Math.PI * 2);
        c.stroke();
      }
    }

    // Squash and stretch along the velocity.
    const v = arena.velocity(f);
    const speed = Math.hypot(v.x, v.y);
    const k = Math.min(0.28, speed / 50);
    const charge = arena.charge(f, CHARGE_MS);
    c.save();
    c.rotate(Math.atan2(v.y, v.x));
    c.scale(1 + k - charge * 0.08, 1 - k + charge * 0.08);
    c.fillStyle = f.color;
    c.strokeStyle = f.power?.kind === 'heavy' ? '#4a4e69' : INK;
    c.lineWidth = f.power?.kind === 'heavy' ? 5 : 3;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();

    if (f.alive) {
      const ax = Math.cos(f.aim);
      const ay = Math.sin(f.aim);
      // Eyes look where the arrow points; squint while charging.
      for (const side of [-1, 1]) {
        const ex = ax * r * 0.3 - ay * r * 0.34 * side;
        const ey = ay * r * 0.3 + ax * r * 0.34 * side;
        c.fillStyle = '#fff';
        c.beginPath();
        c.ellipse(ex, ey, r * 0.27, r * 0.27 * (1 - charge * 0.5), f.aim, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = INK;
        c.beginPath();
        c.arc(ex + ax * r * 0.1, ey + ay * r * 0.1, r * 0.13, 0, Math.PI * 2);
        c.fill();
      }
      // Dash arrow: grows with charge; a dotted guide shows the path while charging.
      const ready = now >= f.readyAt;
      if (charge > 0) {
        c.setLineDash([4, 6]);
        c.strokeStyle = f.color;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(ax * r * 1.9, ay * r * 1.9);
        c.lineTo(ax * r * (2.5 + charge * 3), ay * r * (2.5 + charge * 3));
        c.stroke();
        c.setLineDash([]);
      }
      const tip = r * (1.85 + charge * 0.6);
      const base = r * 1.22;
      c.globalAlpha *= ready ? 1 : 0.45;
      c.fillStyle = charge > 0.98 ? '#ff4d8d' : f.color;
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(ax * tip, ay * tip);
      c.lineTo(Math.cos(f.aim + 0.38) * base, Math.sin(f.aim + 0.38) * base);
      c.lineTo(Math.cos(f.aim - 0.38) * base, Math.sin(f.aim - 0.38) * base);
      c.closePath();
      c.fill();
      c.stroke();
      c.globalAlpha = f.fall ? 1 - f.fall.t : 1;
      // Charge ring.
      if (charge > 0) {
        c.strokeStyle = '#ff4d8d';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, r * 1.1, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2);
        c.stroke();
      }
      if (f.teeter) {
        c.font = `${Math.max(14, r * 0.8)}px sans-serif`;
        c.textAlign = 'center';
        c.fillText('💦', r * 0.8, -r * 0.8);
      }
      if (!solo || !f.bot) {
        c.fillStyle = INK;
        c.font = `${Math.max(11, r * 0.55)}px Mitr, Kanit, sans-serif`;
        c.textAlign = 'center';
        c.fillText(f.bot ? 'BOT' : f.name, 0, -r * 1.95 - 2);
      }
    }
    c.restore();
  }

  function begin() {
    setupRound();
    phase = 'ready';
    say(`${solo ? t.soloHowTo : t.howTo}${solo ? '' : `\n${t.firstTo(target)}`}`, true);
    draw();
  }

  ctx.disposer.observeResize(root, resize);
  clearScores();
  begin();

  return {
    start() {
      phase = 'fight';
      say(t.go);
      ctx.audio.play('go');
      ctx.timer.after(700, () => phase === 'fight' && say(''));
      if (solo) ctx.timer.after(SOLO_LIMIT_MS, endSolo);
    },
    pause() {
      // Releasing while paused would be lost; drop any charge instead.
      for (const f of arena.fighters.values()) f.chargeFrom = null;
    },
    resume() {},
    reset() {
      clearScores();
      soloKOs = 0;
      roundNo = 1;
      nextBot = 0;
      begin();
    },
    dispose() {
      phase = 'over';
    },
  };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}
