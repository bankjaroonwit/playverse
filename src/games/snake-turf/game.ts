import type { GameContext, GameInstance } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { fx, prepareCanvas } from '../_shared/canvas';
import {
  Arena,
  Bot,
  R,
  RADIUS,
  RESPAWN_S,
  SPEED,
  STEP,
  W,
  ZONE_R,
  ZONE_S,
  type Ev,
  type Mods,
  type Pace,
  type Pt,
  type Snake,
} from './logic';
import { TEXT } from './text';

/** Snake Turf: see README.md. The rules are in logic.ts; this file shows them. */
const INK = '#231942';
const FONT = 'Mitr, Kanit, sans-serif';
const BOT_COLORS = ['#4ade80', '#fb923c', '#c084fc', '#38bdf8', '#f87171'];
const BEANS = ['#fb7185', '#fbbf24', '#a3e635', '#22d3ee', '#c084fc', '#fdba74'];
const SKILL: Record<Pace, number> = { chill: 0.2, normal: 0.45, crazy: 0.8 };
/** Room for the wall round the arena. */
const EDGE = 0.55;

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dot' | 'star' | 'paper';
}
interface Float {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  t: number;
}
interface Ring {
  x: number;
  y: number;
  color: string;
  size: number;
  t: number;
}
/** A piece of a burst body, waiting for its turn to pop. */
interface Pop extends Pt {
  color: string;
  wait: number;
}
interface Look {
  id: string | null;
  name: string;
  color: string;
  bot: Bot | null;
  /** Meals travelling down the body, by distance from the head. */
  lumps: number[];
  gulp: number;
  sick: number;
}

/** The rules have been shown since the app opened. */
let told = false;

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const length = Number(ctx.settings.time ?? '90');
  const pace = (ctx.settings.pace ?? 'normal') as Pace;
  const mods: Mods = {
    wrap: ctx.modifiers.includes('wrap'),
    flip: ctx.modifiers.includes('flip'),
    poison: ctx.modifiers.includes('poison'),
    squeeze: ctx.modifiers.includes('squeeze'),
  };
  const humans = ctx.players.length;

  const root = document.createElement('div');
  root.style.cssText = `position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#14342b;font-family:${FONT};`;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;left:0;width:100%;';
  const banner = document.createElement('div');
  banner.style.cssText =
    'position:absolute;left:50%;transform:translate(-50%,-50%);width:max-content;max-width:88%;box-sizing:border-box;text-align:center;white-space:pre-line;' +
    `pointer-events:none;color:#fff;line-height:1.4;background:rgba(35,25,66,.88);border:3px solid #fff;border-radius:20px;padding:10px 18px;text-shadow:0 2px 0 ${INK};`;
  root.append(canvas, banner);
  host.append(root);

  // Buttons: two along the bottom edge, and two along the top facing the other side of the table.
  const BAR = 84;
  const barTop = humans > 2 ? BAR : 0;
  canvas.style.top = `${barTop}px`;
  canvas.style.height = `calc(100% - ${BAR + barTop}px)`;
  const pips: HTMLElement[] = [];
  const arrows: HTMLElement[] = [];
  const buttons = ctx.players.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    const top = i >= 2;
    const alone = solo || (humans === 3 && i === 2);
    const left = top ? i === 3 : i === 0;
    b.style.cssText =
      `position:absolute;${top ? 'top' : 'bottom'}:5px;height:${BAR - 10}px;` +
      (alone ? 'left:5px;right:5px;' : `${left ? 'left' : 'right'}:5px;width:calc(50% - 8px);`) +
      `border:4px solid ${INK};border-radius:20px;background:${p.color.hex};color:${p.color.onHex};font-family:${FONT};` +
      `box-shadow:0 5px 0 ${INK};touch-action:none;cursor:pointer;padding:0;`;
    const label = document.createElement('div');
    label.style.cssText = `line-height:1.15;${top ? 'transform:rotate(180deg);' : ''}`;
    const big = document.createElement('div');
    big.style.cssText = 'font-size:25px;font-weight:700;';
    const arrow = document.createElement('span');
    arrow.style.cssText = 'display:inline-block;margin-right:6px;transition:transform 140ms;';
    arrow.textContent = '↻';
    arrows.push(arrow);
    big.append(arrow, t.turn);
    const small = document.createElement('div');
    small.style.cssText =
      'font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px;';
    small.textContent = p.name;
    const pip = document.createElement('span');
    pip.style.fontWeight = '700';
    pips.push(pip);
    small.append(' · ⭐ ', pip);
    label.append(big, small);
    b.append(label);
    root.append(b);
    return b;
  });

  // The arena takes the shape of the screen it starts on, and keeps it.
  const shape = () => {
    const w = host.clientWidth || 390;
    const h = (host.clientHeight || 700) - BAR - barTop;
    return Math.max(20, Math.min(38, Math.round(((W + EDGE * 2) * h) / w - EDGE * 2)));
  };
  const H = shape();

  const crew = (): Look[] => {
    const base = { gulp: 0, sick: 0 };
    const mine: Look[] = ctx.players.map((p) => ({
      ...base,
      lumps: [],
      id: p.id,
      name: p.name,
      color: p.color.hex,
      bot: null,
    }));
    if (!solo) return mine;
    const colors = BOT_COLORS.filter((c) => c !== mine[0]!.color);
    return [
      ...mine,
      ...t.bots.map((name, i) => ({
        ...base,
        lumps: [],
        id: null,
        name,
        color: colors[i]!,
        bot: new Bot(ctx.rng, Math.min(1, SKILL[pace] * (0.75 + i * 0.25))),
      })),
    ];
  };
  const fresh = () => new Arena(ctx.rng, H, looks.length, mods, SPEED[pace], length);

  type Phase = 'ready' | 'rules' | 'count' | 'run' | 'end';
  let phase: Phase = 'ready';
  let run = 0; // bumps on reset, so late timers from an old game do nothing
  let looks = crew();
  let arena = fresh();
  let bits: Bit[] = [];
  let floats: Float[] = [];
  let rings: Ring[] = [];
  let pops: Pop[] = [];
  let shake = 0;
  let slow = 0;
  let flash = 0;
  let turnabout = 0;
  let clock = 0;
  let lastTick = 99;
  let winner = -1;
  let rulesAt = 0;

  const say = (text: string, small = false) => {
    banner.textContent = text;
    banner.style.display = text ? 'block' : 'none';
    banner.style.fontSize = small ? '17px' : '32px';
    // Out of the way while snakes are moving.
    banner.style.top = phase === 'run' ? `${barTop + 46}px` : '50%';
    if (phase === 'run') banner.style.fontSize = '20px';
  };
  const later = (ms: number, fn: () => void) => {
    const mine = run;
    ctx.timer.after(ms, () => mine === run && fn());
  };
  const flashText = (text: string, ms = 1400) => {
    say(text);
    later(ms, () => phase === 'run' && banner.textContent === text && say(''));
  };
  const showPips = () =>
    looks.forEach((l, i) => {
      if (l.id) pips[i]!.textContent = arena.snakes[i]!.score.toLocaleString();
    });
  const showArrows = () =>
    arrows.forEach((a, i) => {
      const s = arena.snakes[i]!;
      a.style.transform = s.held ? 'scale(1.3)' : `scaleX(${s.side})`;
      const mark = s.held ? '➤' : '↻';
      if (a.textContent !== mark) a.textContent = mark;
    });

  // --- effects, positioned in cells ---
  const spray = (kind: Bit['kind'], p: Pt, color: string, n: number, speed: number) => {
    for (let i = 0; i < n; i++) {
      const a = fx(0, Math.PI * 2);
      const v = fx(speed * 0.25, speed);
      const max = kind === 'paper' ? fx(1.2, 2.2) : fx(0.35, 0.8);
      bits.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        rot: a,
        life: max,
        max,
        size: fx(0.1, kind === 'dot' ? 0.26 : 0.2),
        color,
        kind,
      });
    }
    if (bits.length > 450) bits.splice(0, bits.length - 450);
  };
  const word = (p: Pt, text: string, color: string, size = 1.1) => {
    const half = Math.min(W / 2, text.length * size * 0.36); // keep it all on screen
    floats.push({ x: Math.max(half, Math.min(W - half, p.x)), y: p.y, text, color, size, t: 0 });
  };
  const ring = (p: Pt, color: string, size = 2.4) => rings.push({ x: p.x, y: p.y, color, size, t: 0 });

  const score = (i: number, n: number) => {
    const id = looks[i]!.id;
    if (id && n) {
      ctx.reportScore(id, n);
      showPips();
    }
  };

  const show = (evs: Ev[]) => {
    for (const e of evs) {
      switch (e.type) {
        case 'eat': {
          const l = looks[e.i]!;
          const mine = !l.bot;
          score(e.i, e.n);
          l.lumps.push(0);
          l.gulp = 1;
          if (e.kind === 'bean') {
            spray('dot', e, BEANS[e.hue]!, 5, 4);
            if (mine) {
              word(e, `+${e.n}`, l.color, 0.85);
              ctx.audio.play('tap');
            }
          } else if (e.kind === 'gold') {
            spray('star', e, '#fde047', 22, 9);
            ring(e, '#fde047', 3.5);
            word(e, `+${e.n}`, '#fde047', 1.7);
            if (mine) {
              ctx.audio.play('score');
              ctx.haptics.vibrate('success');
            }
          } else {
            l.sick = 1.5;
            spray('dot', e, '#a855f7', 24, 7);
            ring(e, '#a855f7', 3);
            word(e, t.yuck, '#d8b4fe', 1.4);
            if (mine) {
              ctx.audio.play('miss');
              ctx.haptics.vibrate('medium');
            }
          }
          break;
        }
        case 'die': {
          const l = looks[e.i]!;
          const head = e.body[0]!;
          const mine = !l.bot;
          // The body goes off from head to tail.
          e.body.forEach((p, k) => {
            if (k % 3 === 0) pops.push({ ...p, color: l.color, wait: k * 0.011 });
          });
          spray('star', head, '#fff', 14, 10);
          ring(head, '#fff', 4.5);
          ring(head, l.color, 3);
          word(
            head,
            e.how === 'wall' ? t.wall : e.how === 'head' ? t.head : t.hit[Math.floor(fx(0, 2.99))]!,
            '#fff',
            1.9,
          );
          l.lumps = [];
          l.sick = 0;
          const near = mine || (e.by !== null && !looks[e.by]!.bot);
          shake = Math.max(shake, near ? 0.6 : 0.2);
          if (near) {
            slow = Math.max(slow, 0.3);
            ctx.audio.play('bang');
          }
          if (mine) {
            if (solo) flash = 0.6;
            ctx.haptics.vibrate('heavy');
          }
          break;
        }
        case 'kill': {
          const s = arena.snakes[e.i]!;
          score(e.i, e.n);
          word(s, `+${e.n}`, looks[e.i]!.color, 2);
          ring(s, looks[e.i]!.color, 3);
          if (!looks[e.i]!.bot) ctx.audio.play('score');
          break;
        }
        case 'spawn':
          ring(arena.snakes[e.i]!, looks[e.i]!.color, 4);
          spray('star', arena.snakes[e.i]!, looks[e.i]!.color, 10, 6);
          if (!looks[e.i]!.bot) ctx.audio.play('click');
          break;
        case 'zone':
          ring(arena.zone!, '#fde047', 7);
          ring(arena.zone!, '#fff', 5);
          spray('star', arena.zone!, '#fde047', 26, 11);
          flashText(t.zone);
          ctx.audio.play('go');
          break;
        case 'hold': {
          score(e.i, e.n);
          const z = arena.zone!;
          word({ x: z.x + fx(-1.4, 1.4), y: z.y + fx(-1, 0.6) }, `+${e.n}`, looks[e.i]!.color, 1);
          spray('star', arena.snakes[e.i]!, '#fde047', 3, 4);
          if (!looks[e.i]!.bot) ctx.audio.play('tap');
          break;
        }
        case 'gold':
          ring(e, '#fde047', 4);
          word(e, t.gold, '#fde047', 1.1);
          break;
        case 'flipWarn':
          flashText(t.flipWarn, 1500);
          ctx.audio.play('countdown');
          break;
        case 'flip':
          turnabout = 1;
          shake = Math.max(shake, 0.25);
          for (const s of arena.snakes) if (s.dead <= 0) ring(s, '#fff', 2.5);
          flashText(t.flip, 900);
          ctx.audio.play('dryfire');
          ctx.haptics.vibrate('medium');
          break;
        case 'rush':
          flashText(t.rush, 2200);
          shake = Math.max(shake, 0.3);
          ctx.audio.play('go');
          ctx.haptics.vibrate('medium');
          break;
        case 'time':
          end();
          break;
      }
    }
  };

  function end() {
    phase = 'end';
    letGo();
    slow = 0;
    const scores = arena.snakes.map((s) => s.score);
    const top = Math.max(...scores);
    const firsts = scores.flatMap((s, i) => (s === top ? [i] : []));
    winner = firsts.length === 1 ? firsts[0]! : -1;
    say(t.time);
    ctx.audio.play('bang');
    later(1100, () => {
      const place = 1 + scores.filter((s) => s > scores[0]!).length;
      const name = winner >= 0 ? t.wins(looks[winner]!.name) : t.tie;
      say(solo ? `${name}\n${t.place(place)}` : name);
      const happy = !solo || place === 1;
      ctx.audio.play(happy ? 'win' : 'miss');
      ctx.haptics.vibrate(happy ? 'success' : 'medium');
      for (const i of firsts) {
        const s = arena.snakes[i]!;
        const p = s.dead > 0 ? { x: W / 2, y: H / 2 } : s;
        for (const c of ['#fde047', '#fb7185', '#7dd3fc', '#86efac', '#fff']) spray('paper', p, c, 22, 14);
        ring(p, '#fff', 8);
        ring(p, looks[i]!.color, 5);
      }
    });
    later(3700, () => {
      ctx.finish(
        resultFromScores(
          Object.fromEntries(looks.flatMap((l, i) => (l.id ? [[l.id, arena.snakes[i]!.score]] : []))),
          {
            scoreUnit: 'points',
            stats: {
              kills: arena.snakes.reduce((n, s, i) => n + (looks[i]!.id ? s.kills : 0), 0),
              longest: Math.round(Math.max(...arena.snakes.map((s, i) => (looks[i]!.id ? s.best : 0)))),
            },
          },
        ),
      );
    });
  }

  /** The first time, the rules stay up until someone taps (or a few seconds pass). */
  function start() {
    if (told) return count3();
    phase = 'rules';
    say(`${t.howTo}\n${t.skip}`, true);
    later(9000, () => phase === 'rules' && count3());
    rulesAt = clock;
  }

  function count3() {
    told = true;
    phase = 'count';
    const count = (n: number) => {
      if (n > 0) {
        say(String(n));
        ctx.audio.play('countdown');
        later(600, () => count(n - 1));
        return;
      }
      phase = 'run';
      flashText(t.go, 500);
      ctx.audio.play('go');
    };
    count(3);
  }

  // --- input ---
  const down = (i: number) => {
    if (phase === 'rules' && clock - rulesAt > 0.6) return count3();
    if (phase !== 'run' || arena.snakes[i]!.held) return;
    const s = arena.snakes[i]!;
    arena.press(i);
    if (s.dead <= 0) spray('dot', s, '#ecfccb', 4, 3);
    ctx.haptics.vibrate('light');
  };
  const lift = (i: number) => {
    arena.release(i);
    const b = buttons[i]!;
    b.style.transform = '';
    b.style.boxShadow = `0 5px 0 ${INK}`;
  };
  function letGo() {
    buttons.forEach((_, i) => lift(i));
  }
  const hold = (i: number) => {
    const b = buttons[i]!;
    b.style.transform = 'translateY(4px)';
    b.style.boxShadow = `0 1px 0 ${INK}`;
    down(i);
  };
  const wire = (el: HTMLElement, i: number) => {
    // Follow the finger that pressed, wherever it slides.
    let finger: number | null = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finger !== null) return;
      finger = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Already gone: the release below still comes.
      }
      hold(i);
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== finger) return;
      finger = null;
      lift(i);
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, up);
  };
  if (solo) wire(root, 0);
  else buttons.forEach(wire);
  const onKey = (e: KeyboardEvent) => {
    if (!solo || e.code !== 'Space') return;
    e.preventDefault();
    if (e.type === 'keyup') lift(0);
    else if (!e.repeat) hold(0);
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  ctx.onFrame((ms) => {
    const real = Math.min(0.1, ms / 1000);
    slow = Math.max(0, slow - real);
    const dt = real * (slow > 0 ? 0.35 : 1);
    clock += real;
    if (phase === 'run') {
      looks.forEach((l, i) => l.bot?.think(arena, i, dt));
      show(arena.step(dt));
      const left = Math.ceil(arena.left);
      if (left !== lastTick && left <= 5 && left > 0) ctx.audio.play('countdown');
      lastTick = left;
      showArrows();
    }
    const view = prepareCanvas(canvas);
    if (view) draw(view.g, view.w, view.h, real, dt);
  });

  // --- drawing ---
  function draw(g: CanvasRenderingContext2D, w: number, h: number, real: number, dt: number) {
    const u = Math.min(w / (W + EDGE * 2), h / (H + EDGE * 2));
    shake = Math.max(0, shake - real * 1.3);
    flash = Math.max(0, flash - real * 1.5);
    turnabout = Math.max(0, turnabout - real * 1.6);
    const box = arena.box();
    const bw = box.x1 - box.x0;
    const bh = box.y1 - box.y0;
    const rush = phase === 'run' && arena.mult > 1;

    g.fillStyle = '#14342b';
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    if (turnabout > 0) g.rotate(Math.sin(turnabout * Math.PI * 2) * 0.03);
    g.scale(u, u);
    g.translate(-W / 2, -H / 2);
    if (shake > 0) g.translate(fx(-shake, shake), fx(-shake, shake));

    // Walls, then the lawn
    const wall = rush ? `hsl(${350 + Math.sin(clock * 9) * 14} 85% 58%)` : mods.wrap ? '#0e7490' : '#b45309';
    g.fillStyle = INK;
    g.beginPath();
    g.roundRect(-EDGE, -EDGE, W + EDGE * 2, H + EDGE * 2, 0.9);
    g.fill();
    g.fillStyle = mods.squeeze ? '#7f1d1d' : wall;
    g.beginPath();
    g.roundRect(-EDGE + 0.14, -EDGE + 0.14, W + EDGE * 2 - 0.28, H + EDGE * 2 - 0.28, 0.75);
    g.fill();
    if (mods.squeeze) {
      g.save();
      g.clip();
      g.strokeStyle = 'rgba(253,224,71,.28)';
      g.lineWidth = 0.5;
      g.beginPath();
      for (let x = -H; x < W + 2; x += 1.6) {
        g.moveTo(x + ((clock * 0.6) % 1.6), H + 1);
        g.lineTo(x + H + 2 + ((clock * 0.6) % 1.6), -1);
      }
      g.stroke();
      g.restore();
      g.fillStyle = wall;
      g.fillRect(box.x0 - 0.35, box.y0 - 0.35, bw + 0.7, bh + 0.7);
    }
    g.save();
    g.beginPath();
    g.rect(box.x0, box.y0, bw, bh);
    g.clip();
    g.fillStyle = '#65a30d';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#74b816';
    for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2 ? 2 : 0; x < W; x += 4) g.fillRect(x, y, 2, 2);

    // The clock is painted on the grass
    if (phase === 'run' || phase === 'end') {
      const left = Math.ceil(arena.left);
      const beat = left <= 5 ? 1 + (arena.left % 1) * 0.35 : 1;
      g.fillStyle = rush ? 'rgba(127,29,29,.5)' : 'rgba(20,52,43,.3)';
      put(g, String(left), W / 2, H / 2, 7.5 * beat);
      if (rush) put(g, 'x2', W / 2, H / 2 + 4.6, 2.6);
    }

    drawZone(g);

    // Food
    for (const f of arena.food) {
      const bob = Math.sin(clock * 4 + f.id) * 0.06;
      if (f.kind === 'gold') {
        g.save();
        g.translate(f.x, f.y);
        g.rotate(clock);
        g.fillStyle = 'rgba(253,224,71,.4)';
        star(g, 8, 1.35 + bob * 3, 0.7);
        g.restore();
        disc(g, f.x, f.y, 0.55 + bob, '#facc15', 0.12);
        g.strokeStyle = '#4d7c0f';
        g.lineWidth = 0.18;
        g.beginPath();
        g.moveTo(f.x, f.y - 0.5);
        g.quadraticCurveTo(f.x + 0.1, f.y - 0.85, f.x + 0.4, f.y - 0.85);
        g.stroke();
        disc(g, f.x - 0.2, f.y - 0.2, 0.13, '#fff', 0);
      } else if (f.kind === 'poison') {
        g.fillStyle = '#fef3c7';
        g.strokeStyle = INK;
        g.lineWidth = 0.1;
        g.beginPath();
        g.roundRect(f.x - 0.2, f.y - 0.05, 0.4, 0.6, 0.14);
        g.fill();
        g.stroke();
        g.fillStyle = '#9333ea';
        g.beginPath();
        g.arc(f.x, f.y + 0.05, 0.6 + bob, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
        for (const [dx, dy] of [
          [-0.3, -0.12],
          [0.05, -0.33],
          [0.33, -0.1],
        ] as const)
          disc(g, f.x + dx, f.y + dy, 0.1, '#fff', 0);
      } else {
        disc(g, f.x, f.y, 0.3 + bob, BEANS[f.hue]!, 0.09);
        disc(g, f.x - 0.09, f.y - 0.1, 0.08, 'rgba(255,255,255,.9)', 0);
      }
    }

    // Snakes, longest first so short ones stay visible
    const order = arena.snakes.map((_, i) => i).sort((a, b) => arena.snakes[b]!.len - arena.snakes[a]!.len);
    const top = Math.max(1, ...arena.snakes.map((s) => s.score));
    for (const i of order) {
      const s = arena.snakes[i]!;
      const l = looks[i]!;
      l.gulp = Math.max(0, l.gulp - real * 5);
      l.sick = Math.max(0, l.sick - real);
      l.lumps = l.lumps.map((q) => q + dt * 16).filter((q) => q < s.len);
      if (s.dead <= 0) drawSnake(g, s, l, s.score === top, winner === i);
      else if (!l.bot && phase === 'run' && s.dead < RESPAWN_S - 0.6) {
        const at = s.trail[0] ?? s;
        g.fillStyle = l.color;
        put(g, String(Math.ceil(s.dead)), at.x, at.y, 1.8, true);
      }
    }

    // Bodies going off, head to tail
    pops = pops.filter((p) => {
      p.wait -= real;
      if (p.wait > 0) {
        disc(g, p.x, p.y, R * 1.1, '#fff', 0.1);
        return true;
      }
      spray('dot', p, p.color, 5, 6);
      ring(p, p.color, 1.5);
      return false;
    });

    bits = bits.filter((b) => (b.life -= real) > 0);
    for (const b of bits) {
      const drag = 1 - Math.min(0.9, real * (b.kind === 'paper' ? 2 : 2.6));
      b.vx *= drag;
      b.vy *= drag;
      if (b.kind === 'paper') b.vy += real * 3;
      b.x += b.vx * real;
      b.y += b.vy * real;
      b.rot += real * 5;
      const k = b.life / b.max;
      g.globalAlpha = Math.min(1, k * 1.7);
      g.fillStyle = b.color;
      if (b.kind === 'dot') disc(g, b.x, b.y, b.size * (0.4 + k * 0.6), b.color, 0);
      else {
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        if (b.kind === 'star') star(g, 4, b.size * 1.9, b.size * 0.6);
        else g.fillRect(-b.size, -b.size * 0.6, b.size * 2, b.size * 1.2);
        g.restore();
      }
    }
    rings = rings.filter((q) => (q.t += real * 2) < 1);
    for (const q of rings) {
      g.globalAlpha = 1 - q.t;
      g.strokeStyle = q.color;
      g.lineWidth = 0.4 * (1 - q.t) + 0.04;
      g.beginPath();
      g.arc(q.x, q.y, 0.4 + q.size * (1 - (1 - q.t) ** 2), 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.restore(); // the lawn's edge

    floats = floats.filter((f) => (f.t += real * 1.2) < 1);
    for (const f of floats) {
      const pop = f.t < 0.15 ? 0.5 + (f.t / 0.15) * 0.8 : 1.3 - Math.min(0.3, (f.t - 0.15) * 2);
      g.globalAlpha = f.t > 0.7 ? (1 - f.t) / 0.3 : 1;
      g.fillStyle = f.color;
      put(g, f.text, f.x, Math.max(1, f.y - f.t * 2), f.size * pop, true);
    }
    g.globalAlpha = 1;
    g.restore();

    if (flash > 0) {
      g.fillStyle = `rgba(239,68,68,${flash * 0.6})`;
      g.fillRect(0, 0, w, h);
    }
  }

  function drawZone(g: CanvasRenderingContext2D) {
    const z = arena.zone;
    if (!z) return;
    const mine = z.holder === null ? null : looks[z.holder]!;
    const grow = Math.min(1, z.t * 3);
    const r = ZONE_R * grow * (1 + Math.sin(clock * 5) * 0.015);
    const leaving = ZONE_S - z.t < 2 && Math.floor(clock * 7) % 2 === 0;
    const color = z.crowded ? '#ef4444' : (mine?.color ?? '#fde047');
    g.save();
    g.translate(z.x, z.y);
    g.globalAlpha = leaving ? 0.2 : 0.42;
    disc(g, 0, 0, r, color, 0);
    g.globalAlpha = leaving ? 0.4 : 1;
    g.rotate(clock * (z.crowded ? 2.4 : 0.7));
    g.lineCap = 'butt';
    for (const [c, lw] of [
      [INK, 0.42],
      [z.crowded ? '#ef4444' : '#fde047', 0.24],
    ] as const) {
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.setLineDash([(r * Math.PI) / 12, (r * Math.PI) / 12]);
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    g.restore();
    g.fillStyle = '#fff';
    put(g, '👑', z.x, z.y - Math.abs(Math.sin(clock * 3)) * 0.3, 1.7);
    if (z.crowded || mine) {
      g.fillStyle = color;
      const y = z.y + (z.y + ZONE_R + 1.4 > H ? -ZONE_R - 0.7 : ZONE_R + 0.7);
      put(g, z.crowded ? t.crowded : t.mine(mine!.name), z.x, y, 0.95, true);
    }
  }

  function drawSnake(g: CanvasRenderingContext2D, s: Snake, l: Look, first: boolean, won: boolean) {
    const dash = arena.dashing(s) && phase === 'run';
    g.save();
    if (s.shield > 0 && phase === 'run') g.globalAlpha = 0.45 + 0.35 * Math.sin(clock * 16);
    const pts = [s as Pt, ...s.trail];
    // One line per stretch: through an open wall it starts again on the other side.
    g.lineJoin = g.lineCap = 'round';
    const line = (color: string, width: number) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      let prev: Pt | null = null;
      for (const p of pts) {
        if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 2) g.moveTo(p.x, p.y);
        g.lineTo(p.x, p.y);
        prev = p;
      }
      g.stroke();
    };
    const skin = l.sick > 0 && Math.floor(clock * 12) % 2 ? '#a855f7' : l.color;
    if (dash) line('rgba(255,255,255,.35)', R * 2 + 0.7);
    line(INK, R * 2 + 0.24);
    // Meals on their way down
    const lumps = l.lumps.flatMap((q) => pts[Math.min(pts.length - 1, Math.round(q / STEP))] ?? []);
    for (const p of lumps) disc(g, p.x, p.y, R * 1.45, skin, 0.12);
    line(skin, R * 2);
    g.setLineDash([0.45, 0.75]);
    g.lineCap = 'butt';
    line('rgba(255,255,255,.4)', R * 2 - 0.1);
    line(skin, R * 0.9);
    g.setLineDash([]);
    if (dash && fx(0, 1) < 0.6) {
      const tail = pts[pts.length - 1]!;
      spray('dot', tail, l.color, 1, 2);
    }

    // Where the curve is taking you
    if (!l.bot && phase !== 'end') {
      let dir = s.dir;
      let x = s.x;
      let y = s.y;
      g.fillStyle = '#fff';
      for (let k = 1; k <= 7; k++) {
        if (!s.held) dir += (s.side * 0.5) / RADIUS;
        x += Math.cos(dir) * 0.5;
        y += Math.sin(dir) * 0.5;
        if (k < 3) continue;
        disc(g, x, y, 0.15, `rgba(255,255,255,${0.95 - k * 0.09})`, 0);
      }
    }

    // Head
    g.translate(s.x, s.y);
    if (won) g.scale(1.25 + Math.sin(clock * 10) * 0.12, 1.25 + Math.sin(clock * 10) * 0.12);
    g.save();
    g.rotate(s.dir);
    if ((clock * 1.3 + s.kills) % 1 < 0.35) {
      g.strokeStyle = '#ef4444';
      g.lineWidth = 0.13;
      g.beginPath();
      g.moveTo(0.6, 0);
      g.lineTo(1.15, 0);
      g.lineTo(1.4, -0.18);
      g.moveTo(1.15, 0);
      g.lineTo(1.4, 0.18);
      g.stroke();
    }
    const big = 1 + l.gulp * 0.25;
    g.scale(big, big);
    g.beginPath();
    g.ellipse(0.08, 0, 0.82, 0.7, 0, 0, 7);
    g.fillStyle = skin;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 0.13;
    g.stroke();
    const blink = (clock + s.x * 0.01) % 2.7 < 0.1;
    for (const e of [-1, 1]) {
      if (blink) {
        g.beginPath();
        g.moveTo(0.1, e * 0.36);
        g.lineTo(0.5, e * 0.36);
        g.stroke();
        continue;
      }
      disc(g, 0.27, e * 0.36, 0.27, '#fff', 0.08);
      disc(g, dash ? 0.4 : 0.34, e * 0.36 + s.side * 0.05, 0.13, INK, 0);
    }
    g.restore();
    if (first && (phase === 'run' || phase === 'end') && s.score > 0) {
      g.fillStyle = '#fff';
      put(g, '👑', 0, -1.25 + Math.sin(clock * 4) * 0.08, 1);
    }
    if (phase !== 'end' && (phase !== 'run' || arena.t < 2.5 || s.shield > 0)) {
      g.globalAlpha = 1;
      g.fillStyle = l.color;
      put(g, l.name, 0, s.y > H - 3 ? -1.9 : 1.7, 0.95, true);
    }
    g.restore();
  }

  function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, line: number) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fillStyle = color;
    g.fill();
    if (line) {
      g.strokeStyle = INK;
      g.lineWidth = line;
      g.stroke();
    }
  }
  function star(g: CanvasRenderingContext2D, points: number, r: number, inner: number) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const q = i % 2 ? inner : r;
      g.lineTo(Math.cos((i * Math.PI) / points) * q, Math.sin((i * Math.PI) / points) * q);
    }
    g.fill();
  }
  /** Text in cells. Drawn at 20× and scaled, since browsers round tiny fonts. */
  function put(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, outline = false) {
    g.save();
    g.translate(x, y);
    g.scale(0.05, 0.05);
    g.font = `700 ${size * 20}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (outline) {
      g.lineJoin = 'round';
      g.lineWidth = size * 5;
      g.strokeStyle = INK;
      g.strokeText(s, 0, 0);
    }
    g.fillText(s, 0, 0);
    g.restore();
  }

  const begin = () => {
    run++;
    phase = 'ready';
    looks = crew();
    arena = fresh();
    bits = [];
    floats = [];
    rings = [];
    pops = [];
    shake = slow = flash = turnabout = 0;
    lastTick = 99;
    winner = -1;
    letGo();
    showPips();
    showArrows();
    say(t.howTo, true);
  };
  begin();

  return {
    start,
    pause: letGo,
    resume() {},
    reset: begin,
    dispose() {
      run++;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      root.remove();
    },
  };
}
