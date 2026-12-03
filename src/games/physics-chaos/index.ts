import type { GameContext, GameInstance } from '@/core/game/contract';
import {
  ARENA_RADIUS,
  SHRINK_DELAY_S,
  arenaRadiusAt,
  botShouldDash,
  buttonZones,
  matchOver,
  roundOutcome,
  soloResult,
  spawnPositions,
  versusResult,
} from './logic';
import { Arena, BUMPERS, BUMPER_RADIUS, type Fighter } from './sim';
import { TEXT } from './text';

/**
 * Physics Chaos — top-down sumo on a round platform (Canvas 2D + Planck.js).
 * One-button control: your arrow spins non-stop, tap to dash that way. See README.md.
 */
const STEP = 1 / 60;
const SOLO_LIMIT_MS = 120_000;
const KO_WINDOW_MS = 3000;
const INK = '#231942';
const BOT_COLORS = ['#8d99ae', '#7d8597', '#a3a9b5'];

type Phase = 'ready' | 'intro' | 'fight' | 'roundEnd' | 'over';

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const target = Number(ctx.settings.wins ?? '2');
  const opts = {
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
  const buttons = zones.map((z) => {
    const p = ctx.players[z.index]!;
    const b = document.createElement('div');
    b.style.cssText =
      `position:absolute;left:${z.x * 100}%;top:${z.y * 100}%;width:${z.w * 100}%;height:${z.h * 100}%;` +
      'box-sizing:border-box;display:flex;align-items:center;justify-content:center;pointer-events:none;' +
      'transition:background-color 80ms;';
    if (!solo) {
      b.style.background = `${p.color.hex}33`;
      b.style.border = `4px solid ${p.color.hex}`;
      b.style.borderRadius = '24px';
      const label = document.createElement('div');
      label.style.cssText =
        `transform:rotate(${z.rotate}deg);white-space:nowrap;text-align:center;font-family:Mitr,Kanit,sans-serif;color:#fff;` +
        `text-shadow:0 2px 0 ${INK};`;
      label.innerHTML = `<div style="font-size:20px">${escapeHtml(p.name)}</div><div style="font-size:14px;opacity:.85">${t.dash}</div>`;
      b.append(label);
    }
    root.append(b);
    return b;
  });
  root.append(banner);
  host.append(root);

  // Static starfield for the void around the platform (seeded, stable across frames).
  const stars = Array.from({ length: 60 }, () => ({
    x: ctx.rng.next(),
    y: ctx.rng.next(),
    r: ctx.rng.range(0.6, 1.8),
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
  const wins: Record<string, number> = {};
  const kos: Record<string, number> = {};
  const clearScores = () => {
    for (const p of ctx.players) {
      wins[p.id] = 0;
      kos[p.id] = 0;
    }
  };
  clearScores();

  const say = (text: string, small = false) => {
    banner.textContent = text;
    banner.style.display = text ? 'block' : 'none';
    banner.style.fontSize = small ? 'clamp(15px,3.4vmin,24px)' : 'clamp(22px,6vmin,46px)';
  };

  function setupRound() {
    arena = new Arena(opts, (_a, b) => {
      const now = ctx.timer.now();
      if (now - lastBump > 90) {
        lastBump = now;
        ctx.audio.play('tap');
      }
      if (b) ctx.haptics.vibrate('light');
    });
    roundTime = 0;
    acc = 0;
    if (solo) {
      arena.add({ id: me.id, color: me.color.hex, name: me.name, bot: false }, { x: -3, y: 0 }, 0);
      spawnBot();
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
  }

  const radius = () => arenaRadiusAt(roundTime, !solo);

  function thinkBots() {
    const mine = arena.fighters.get(me.id);
    if (!mine?.alive) return;
    const target = arena.position(mine);
    const now = ctx.timer.now();
    const eagerness = Math.min(0.2, 0.07 + soloKOs * 0.01);
    const cooldown = Math.max(500, 1100 - soloKOs * 60);
    for (const f of arena.fighters.values()) {
      if (!f.bot || !f.alive || now < f.readyAt) continue;
      if (botShouldDash(arena.position(f), f.aim, target, radius()) && ctx.rng.chance(eagerness)) {
        arena.dash(f.id, now, cooldown);
      }
    }
  }

  function handleFallen(fallen: Fighter[]) {
    const now = ctx.timer.now();
    for (const f of fallen) {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
      const hit = f.lastHit;
      if (hit && now - hit.at < KO_WINDOW_MS && kos[hit.by] !== undefined) kos[hit.by]! += 1;
      if (solo) {
        if (f.id === me.id) return endSolo();
        soloKOs += 1;
        ctx.reportScore(me.id, 1);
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
      say(t.roundWin(ctx.players.find((p) => p.id === winner)!.name));
    } else say(t.draw, true);
    ctx.audio.play('score');
    ctx.timer.after(2200, () => {
      if (matchOver(wins, target)) {
        phase = 'over';
        ctx.finish(versusResult(wins, kos));
        return;
      }
      roundNo += 1;
      setupRound();
      phase = 'intro';
      say(t.round(roundNo));
      ctx.timer.after(1000, () => {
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
    acc += dt / 1000;
    while (acc >= STEP) {
      acc -= STEP;
      if (phase === 'intro' || phase === 'ready') break;
      if (phase === 'fight') {
        roundTime += STEP;
        if (solo) thinkBots();
      }
      arena.setTime(ctx.timer.now());
      handleFallen(arena.step(STEP, radius()));
      // Drop fully fallen bots so the world stays small in long solo runs.
      for (const f of arena.fighters.values()) if (f.bot && f.fall && f.fall.t >= 1) arena.remove(f.id);
    }
    if (phase === 'intro') acc = 0;
    if (solo && phase === 'fight') ctx.hud.setTimer(Math.max(0, SOLO_LIMIT_MS - ctx.timer.now()));
    if (!solo && phase === 'fight' && roundTime > SHRINK_DELAY_S && banner.textContent === '')
      say(t.shrinking, true);
    draw();
  });

  ctx.input.bindZones(root, zones, {
    down: ({ zone }) => {
      if (phase !== 'fight') return;
      const id = solo ? me.id : ctx.players[zone]!.id;
      if (arena.dash(id, ctx.timer.now())) {
        ctx.haptics.vibrate('light');
        const b = buttons[zone]!;
        if (!solo) {
          b.style.background = `${ctx.players[zone]!.color.hex}88`;
          ctx.timer.after(120, () => (b.style.background = `${ctx.players[zone]!.color.hex}33`));
        }
      }
    },
  });

  // ---- Drawing ------------------------------------------------------------
  function draw() {
    const c = canvas.getContext('2d');
    if (!c || !arena || W === 0) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#2b2250';
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,0.5)';
    for (const s of stars) {
      c.beginPath();
      c.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      c.fill();
    }

    const cx = W / 2;
    const cy = H / 2;
    const usable = solo ? W : W * 0.6;
    const scale = (Math.min(usable, H) * 0.47) / ARENA_RADIUS;
    const R = radius() * scale;

    if (!solo && roundTime > SHRINK_DELAY_S) {
      c.setLineDash([6, 8]);
      c.strokeStyle = 'rgba(255,77,141,0.6)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, cy, ARENA_RADIUS * scale, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }
    c.fillStyle = '#fff6e9';
    c.strokeStyle = roundTime > SHRINK_DELAY_S && !solo ? '#ff4d8d' : INK;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(35,25,66,0.12)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, R * 0.5, 0, Math.PI * 2);
    c.stroke();

    if (opts.bumpers) {
      for (const b of BUMPERS) {
        c.fillStyle = '#ffc93c';
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(cx + b.x * scale, cy + b.y * scale, BUMPER_RADIUS * scale, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }

    const now = ctx.timer.now();
    const list = [...arena.fighters.values()].sort((a, b) => Number(a.alive) - Number(b.alive));
    for (const f of list) drawFighter(c, f, cx, cy, scale, now);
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
    const x = cx + p.x * scale;
    const y = cy + p.y * scale;
    let r = f.radius * scale;
    c.save();
    if (f.fall) {
      c.globalAlpha = 1 - f.fall.t;
      r *= 1 - f.fall.t * 0.85;
    }
    // Squash and stretch along the velocity.
    const v = arena.velocity(f);
    const speed = Math.hypot(v.x, v.y);
    const k = Math.min(0.28, speed / 50);
    c.translate(x, y);
    c.save();
    c.rotate(Math.atan2(v.y, v.x));
    c.scale(1 + k, 1 - k);
    c.fillStyle = f.color;
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();

    if (f.alive) {
      const ax = Math.cos(f.aim);
      const ay = Math.sin(f.aim);
      // Eyes look where the arrow points.
      for (const side of [-1, 1]) {
        const ex = ax * r * 0.3 - ay * r * 0.34 * side;
        const ey = ay * r * 0.3 + ax * r * 0.34 * side;
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(ex, ey, r * 0.27, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = INK;
        c.beginPath();
        c.arc(ex + ax * r * 0.1, ey + ay * r * 0.1, r * 0.13, 0, Math.PI * 2);
        c.fill();
      }
      // Spinning dash arrow.
      const tip = r * 1.85;
      const base = r * 1.22;
      c.fillStyle = f.color;
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(ax * tip, ay * tip);
      c.lineTo(Math.cos(f.aim + 0.38) * base, Math.sin(f.aim + 0.38) * base);
      c.lineTo(Math.cos(f.aim - 0.38) * base, Math.sin(f.aim - 0.38) * base);
      c.closePath();
      c.fill();
      c.stroke();
      // Cooldown ring.
      if (now < f.readyAt) {
        c.strokeStyle = 'rgba(35,25,66,0.45)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, r * 1.08, -Math.PI / 2, -Math.PI / 2 + ((f.readyAt - now) / 450) * Math.PI * 2);
        c.stroke();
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
  begin();

  return {
    start() {
      phase = 'fight';
      say(t.go);
      ctx.audio.play('go');
      ctx.timer.after(700, () => phase === 'fight' && say(''));
      if (solo) ctx.timer.after(SOLO_LIMIT_MS, endSolo);
    },
    pause() {},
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
