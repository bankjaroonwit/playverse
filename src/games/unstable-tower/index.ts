import { Box, Circle, Polygon, World, type Body } from 'planck';
import type { GameContext, GameInstance } from '@/core/game/contract';
import { burst, fx, prepareCanvas, stepParticles, type Particle } from '../_shared/canvas';
import {
  PLINTH,
  PLINTH_TOP,
  SETTLE_MS,
  SETTLE_SPEED,
  SETTLE_TIMEOUT_MS,
  VIEW_H,
  WORLD_W,
  cameraY,
  craneSpeed,
  craneX,
  hangY,
  heightScore,
  isFallen,
  pickBlock,
  roundPoints,
  soloResult,
  towerHeight,
  versusResult,
  type BlockSpec,
} from './logic';

/** Unstable Tower — see README.md. Physics: Planck.js (D-006). */
const INK = '#231942';
const STEP = 1 / 60;
const LIVES = 3;

const TEXT = {
  th: {
    howTo: 'เครนแกว่งไปมา แตะที่ไหนก็ได้เพื่อปล่อยบล็อก ซ้อนให้สูงโดยไม่ให้อะไรร่วง!',
    soloHowTo: 'แตะเพื่อปล่อยบล็อก ซ้อนให้สูงที่สุด มี 3 ชีวิต บล็อกร่วง = เสียชีวิต',
    vsHowTo: 'ผลัดกันปล่อยบล็อกบนตึกเดียวกัน ใครทำบล็อกร่วง แพ้รอบนั้น! คนอื่นได้คนละ 1 แต้ม',
    turn: (n: string) => `ตาของ ${n}`,
    fell: 'ร่วง!',
    toppled: (n: string) => `${n} ทำตึกถล่ม!`,
    round: (i: number, n: number) => `รอบ ${i}/${n}`,
    height: (m: string) => `${m} ม.`,
    best: (m: string) => `สูงสุด ${m} ม.`,
  },
  en: {
    howTo: 'The crane swings — tap anywhere to drop the block. Stack high without anything falling!',
    soloHowTo: 'Tap to drop. Build as high as you can — 3 lives, each fallen block costs one.',
    vsHowTo: 'Take turns dropping onto one shared tower. Make anything fall and you lose the round!',
    turn: (n: string) => `${n}’s turn`,
    fell: 'Fell!',
    toppled: (n: string) => `${n} toppled it!`,
    round: (i: number, n: number) => `Round ${i}/${n}`,
    height: (m: string) => `${m} m`,
    best: (m: string) => `Best ${m} m`,
  },
} as const;

interface Block {
  body: Body;
  spec: BlockSpec;
  owner: string;
}

type Phase = 'ready' | 'aim' | 'settle' | 'roundEnd' | 'over';

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const rounds = Number(ctx.settings.rounds ?? '3');
  const mods = {
    wind: ctx.modifiers.includes('wind'),
    slippery: ctx.modifiers.includes('slippery'),
    wild: ctx.modifiers.includes('wild'),
  };

  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  const banner = document.createElement('div');
  banner.style.cssText =
    'position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);max-width:84%;text-align:center;white-space:pre-line;' +
    'pointer-events:none;font-family:Mitr,Kanit,sans-serif;color:#fff;font-size:clamp(17px,5vw,28px);' +
    `text-shadow:0 2px 0 ${INK};line-height:1.3;background:rgba(35,25,66,0.78);border-radius:18px;padding:8px 16px;`;
  root.append(canvas, banner);
  host.append(root);

  const say = (text: string) => {
    banner.textContent = text;
    banner.style.display = text ? 'block' : 'none';
  };

  let world = new World({ x: 0, y: -10 });
  let blocks: Block[] = [];
  let next: BlockSpec = pickBlock(ctx.rng, mods.wild, 0);
  let current: Block | null = null;
  let phase: Phase = 'ready';
  let clock = 0;
  let acc = 0;
  let settleFrom = 0;
  let stillFor = 0;
  let placed = 0;
  let lives = LIVES;
  let best = 0;
  let reported = 0;
  let roundNo = 1;
  let turn = 0;
  let cam = 0;
  let shake = 0;
  let parts: Particle[] = [];
  const totals: Record<string, number> = {};

  const player = () => ctx.players[turn % ctx.players.length]!;

  function newWorld() {
    world = new World({ x: 0, y: -10 });
    const plinth = world.createBody({ type: 'static', position: { x: PLINTH.x, y: PLINTH.y } });
    plinth.createFixture({ shape: new Box(PLINTH.hw, PLINTH.hh), friction: 0.9 });
    blocks = [];
    current = null;
    placed = 0;
    next = pickBlock(ctx.rng, mods.wild, 0);
  }

  const standing = () => blocks.filter((b) => b !== current);
  const top = () =>
    Math.max(
      PLINTH_TOP,
      ...standing().map((b) => b.body.getPosition().y + Math.max(b.spec.hw, b.spec.hh) * 0.9),
    );

  function drop() {
    if (phase !== 'aim') return;
    const x = craneX(clock, craneSpeed(placed, mods.wild));
    const y = hangY(top());
    const body = world.createBody({ type: 'dynamic', position: { x, y } });
    const friction = mods.slippery ? 0.15 : 0.8;
    const shape =
      next.kind === 'ball'
        ? new Circle(next.hw)
        : next.kind === 'wedge'
          ? new Polygon([
              { x: -next.hw, y: -next.hh },
              { x: next.hw, y: -next.hh },
              { x: 0, y: next.hh },
            ])
          : new Box(next.hw, next.hh);
    body.createFixture({ shape, density: 1, friction, restitution: 0.02 });
    current = { body, spec: next, owner: player().id };
    blocks.push(current);
    placed += 1;
    next = pickBlock(ctx.rng, mods.wild, placed);
    phase = 'settle';
    settleFrom = clock;
    stillFor = 0;
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
  }

  function fallen(): Block[] {
    return blocks.filter((b) => isFallen(b.body.getPosition().y));
  }

  function fail(lost: Block[]) {
    shake = 12;
    ctx.audio.play('miss');
    ctx.haptics.vibrate('heavy');
    for (const b of lost) {
      const p = b.body.getPosition();
      burst(parts, sx(p.x), sy(PLINTH_TOP - 1), b.spec.color, 14, 220);
    }
    if (solo) {
      for (const b of lost) world.destroyBody(b.body);
      blocks = blocks.filter((b) => !lost.includes(b));
      current = null;
      lives -= 1;
      if (lives <= 0) {
        phase = 'over';
        say(t.fell);
        ctx.timer.after(1300, () => ctx.finish(soloResult(ctx.players[0]!.id, best, placed)));
        return;
      }
      say(t.fell);
      ctx.timer.after(900, () => say(''));
      phase = 'aim';
      return;
    }
    const loser = current?.owner ?? player().id;
    const pts = roundPoints(
      ctx.players.map((p) => p.id),
      loser,
    );
    for (const [id, v] of Object.entries(pts)) {
      totals[id] = (totals[id] ?? 0) + v;
      if (v) ctx.reportScore(id, v);
    }
    phase = 'roundEnd';
    say(t.toppled(ctx.players.find((p) => p.id === loser)!.name));
    ctx.timer.after(2300, () => {
      if (roundNo >= rounds) {
        phase = 'over';
        ctx.finish(versusResult(totals, placed));
        return;
      }
      roundNo += 1;
      // The next round starts with the player after the one who toppled it.
      turn = ctx.players.findIndex((p) => p.id === loser) + 1;
      newWorld();
      phase = 'aim';
      say(`${t.round(roundNo, rounds)}\n${t.turn(player().name)}`);
      ctx.timer.after(1400, () => phase === 'aim' && say(''));
    });
  }

  function settled() {
    current = null;
    const h = towerHeight(standing().map((b) => b.body.getPosition().y + Math.max(b.spec.hw, b.spec.hh)));
    if (solo && h > best) {
      best = h;
      const s = heightScore(best);
      ctx.reportScore(ctx.players[0]!.id, s - reported);
      reported = s;
    }
    if (!solo) {
      turn += 1;
      ctx.turns.next();
      say(t.turn(player().name));
      ctx.timer.after(900, () => phase === 'aim' && say(''));
    }
    phase = 'aim';
  }

  let W = 1;
  let H = 1;
  let scale = 1;
  const sx = (x: number) => (W - WORLD_W * scale) / 2 + x * scale;
  const sy = (y: number) => H - (y - cam) * scale;

  ctx.onFrame((dt) => {
    const sec = dt / 1000;
    if (phase === 'aim' || phase === 'settle') {
      clock += sec;
      acc += sec;
      while (acc >= STEP) {
        acc -= STEP;
        if (mods.wind && current)
          current.body.applyForceToCenter(
            { x: Math.sin(clock * 1.7) * 4 * current.body.getMass(), y: 0 },
            true,
          );
        world.step(STEP, 8, 3);
      }
      const lost = fallen();
      if (lost.length) fail(lost);
      else if (phase === 'settle' && current) {
        const v = current.body.getLinearVelocity();
        const moving =
          Math.hypot(v.x, v.y) > SETTLE_SPEED || Math.abs(current.body.getAngularVelocity()) > 0.3;
        stillFor = moving ? 0 : stillFor + dt;
        if (stillFor >= SETTLE_MS || (clock - settleFrom) * 1000 > SETTLE_TIMEOUT_MS) settled();
      }
    }
    draw(sec);
  });

  function draw(sec: number) {
    const view = prepareCanvas(canvas);
    if (!view) return;
    const { g, w, h } = view;
    W = w;
    H = h;
    scale = Math.min(w / WORLD_W, h / VIEW_H);
    const want = cameraY(top());
    cam += (want - cam) * Math.min(1, sec * 3);
    shake = Math.max(0, shake - sec * 30);
    g.save();
    if (shake) g.translate(fx(-shake, shake), fx(-shake, shake));
    const k = Math.min(1, cam / 30);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, k > 0.5 ? '#2b2250' : '#8fd3ff');
    sky.addColorStop(1, k > 0.5 ? '#7b4fd6' : '#fff1dc');
    g.fillStyle = sky;
    g.fillRect(-20, -20, w + 40, h + 40);
    // Ground and plinth
    g.fillStyle = '#7bd389';
    g.fillRect(-20, sy(0), w + 40, h);
    g.fillStyle = '#9aa3b5';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.fillRect(sx(PLINTH.x - PLINTH.hw), sy(PLINTH_TOP), PLINTH.hw * 2 * scale, PLINTH.hh * 2 * scale);
    g.strokeRect(sx(PLINTH.x - PLINTH.hw), sy(PLINTH_TOP), PLINTH.hw * 2 * scale, PLINTH.hh * 2 * scale);
    // Height marker
    const tp = top();
    if (tp > PLINTH_TOP + 0.3) {
      g.setLineDash([6, 6]);
      g.strokeStyle = 'rgba(35,25,66,0.35)';
      g.beginPath();
      g.moveTo(0, sy(tp));
      g.lineTo(w, sy(tp));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = INK;
      g.font = '14px Mitr, Kanit, sans-serif';
      g.textAlign = 'left';
      g.fillText(t.height((tp - PLINTH_TOP).toFixed(2)), 8, sy(tp) - 4);
    }

    for (const b of blocks) drawBlock(g, b.body.getPosition(), b.body.getAngle(), b.spec, 1);

    // Crane and the next block
    if (phase === 'aim') {
      const x = craneX(clock, craneSpeed(placed, mods.wild));
      const y = hangY(tp);
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(sx(x), 0);
      g.lineTo(sx(x), sy(y + next.hh));
      g.stroke();
      drawBlock(g, { x, y }, 0, next, 1);
      g.fillStyle = 'rgba(35,25,66,0.12)';
      g.fillRect(sx(x - next.hw), sy(tp), next.hw * 2 * scale, 6);
    }
    parts = stepParticles(g, parts, sec);
    g.restore();

    // HUD
    g.fillStyle = INK;
    g.font = '18px Mitr, Kanit, sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'top';
    if (solo) {
      g.fillText('❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, LIVES - lives)), w - 10, 10);
      g.textAlign = 'left';
      g.fillText(t.best(best.toFixed(2)), 10, 10);
    } else {
      g.fillText(t.round(roundNo, rounds), w - 10, 10);
      const p = player();
      g.textAlign = 'left';
      g.fillStyle = p.color.hex;
      g.beginPath();
      g.arc(20, 20, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = INK;
      g.fillText(t.turn(p.name), 36, 10);
    }
    g.textBaseline = 'alphabetic';
  }

  function drawBlock(
    g: CanvasRenderingContext2D,
    p: { x: number; y: number },
    angle: number,
    s: BlockSpec,
    alpha: number,
  ) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(sx(p.x), sy(p.y));
    g.rotate(-angle);
    g.fillStyle = s.color;
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    const hw = s.hw * scale;
    const hh = s.hh * scale;
    g.beginPath();
    if (s.kind === 'ball') g.arc(0, 0, hw, 0, Math.PI * 2);
    else if (s.kind === 'wedge') {
      g.moveTo(-hw, hh);
      g.lineTo(hw, hh);
      g.lineTo(0, -hh);
      g.closePath();
    } else g.rect(-hw, -hh, hw * 2, hh * 2);
    g.fill();
    g.stroke();
    if (s.kind !== 'ball' && s.kind !== 'wedge') {
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(-hw + 3, -hh + 3, hw * 2 - 6, Math.min(5, hh));
    }
    g.restore();
  }

  ctx.input.bindZones(root, [{ index: 0, x: 0, y: 0, w: 1, h: 1, rotate: 0 }], {
    down: () => drop(),
  });

  function begin() {
    newWorld();
    phase = 'ready';
    lives = LIVES;
    best = 0;
    reported = 0;
    roundNo = 1;
    turn = 0;
    clock = 0;
    cam = 0;
    for (const p of ctx.players) totals[p.id] = 0;
    say(solo ? t.soloHowTo : `${t.howTo}\n${t.vsHowTo}`);
  }
  begin();

  return {
    start() {
      phase = 'aim';
      say(solo ? '' : t.turn(player().name));
      if (!solo) ctx.timer.after(1200, () => phase === 'aim' && say(''));
      ctx.audio.play('go');
    },
    pause() {},
    resume() {},
    reset: begin,
    dispose() {
      phase = 'over';
    },
  };
}
