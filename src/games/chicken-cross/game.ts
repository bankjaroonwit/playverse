import type { GameContext, GameInstance } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { fx, prepareCanvas } from '../_shared/canvas';
import { INK, boat, box, disc, dog, hen, trainCar, vehicle } from './art';
import {
  BARK_S,
  BITE_S,
  Bot,
  CORN_PTS,
  COLS,
  DOWN_S,
  EAT_S,
  GOAL_PTS,
  HOP_S,
  ROWS,
  Race,
  START,
  TRAIN_LEN,
  VEHICLE,
  WARN_S,
  makeLanes,
  moverX,
  trainClock,
  trainSpan,
  type Ev,
  type Mods,
  type Traffic,
} from './logic';
import { TEXT } from './text';

/** Chicken Cross: see README.md. The race itself is in logic.ts; this file shows it. */
const FONT = 'Mitr, Kanit, sans-serif';
const BOT_COLORS = ['#7dd3fc', '#fdba74', '#c4b5fd', '#86efac', '#fca5a5'];
/** How quick the computer chickens are: a careful person should beat them about half the time. */
const NERVE: Record<Traffic, number> = { chill: 0.35, normal: 0.45, crazy: 0.6 };
/** Solo points: each new row, corn, and a finish (less for losing time). */
const ROW_PTS = 10;
const SOLO_CORN = 50;
const SOLO_GOAL = 200;

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'feather' | 'drop' | 'dust' | 'paper' | 'star';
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
  t: number;
}
interface Runner {
  id: string | null;
  name: string;
  color: string;
  bot: Bot | null;
  /** Drawn position, eased towards the real one. */
  vx: number;
  vy: number;
  hop: number;
  squash: number;
  /** Stuck to the glass after a big hit. */
  splat: { x: number; y: number; t: number } | null;
}

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const target = Number(ctx.settings.target ?? '9');
  const traffic = (ctx.settings.traffic ?? 'normal') as Traffic;
  const mods: Mods = {
    rain: ctx.modifiers.includes('rain'),
    dark: ctx.modifiers.includes('dark'),
    dog: ctx.modifiers.includes('dog'),
    corn: ctx.modifiers.includes('corn'),
  };
  const humans = ctx.players.length;

  const root = document.createElement('div');
  root.style.cssText = `position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#365314;font-family:${FONT};`;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;left:0;width:100%;';
  const night = document.createElement('canvas');
  const banner = document.createElement('div');
  banner.style.cssText =
    'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:86%;box-sizing:border-box;text-align:center;white-space:pre-line;' +
    `pointer-events:none;color:#fff;line-height:1.35;background:rgba(35,25,66,.85);border:3px solid #fff;border-radius:20px;padding:10px 18px;text-shadow:0 2px 0 ${INK};`;
  root.append(canvas, banner);
  host.append(root);

  // Buttons: two along the bottom edge, and two along the top facing the other side of the table.
  const BAR = 84;
  const barTop = humans > 2 ? BAR : 0;
  canvas.style.top = `${barTop}px`;
  canvas.style.height = `calc(100% - ${BAR + barTop}px)`;
  const pips: HTMLElement[] = [];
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
      `box-shadow:0 5px 0 ${INK};touch-action:none;cursor:pointer;padding:0;transition:filter 90ms;`;
    const label = document.createElement('div');
    label.style.cssText = `line-height:1.15;${top ? 'transform:rotate(180deg);' : ''}`;
    const big = document.createElement('div');
    big.style.cssText = 'font-size:25px;font-weight:700;';
    big.textContent = t.step;
    const small = document.createElement('div');
    small.style.cssText =
      'font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px;';
    small.textContent = p.name;
    const pip = document.createElement('span');
    pip.style.fontWeight = '700';
    pips.push(pip);
    small.append(' · ', pip);
    label.append(big, small);
    b.append(label);
    root.append(b);
    return b;
  });

  const crew = (): Runner[] => {
    const base = { vx: 0, vy: START, hop: 1, squash: 0, splat: null };
    const mine: Runner[] = ctx.players.map((p) => ({
      ...base,
      id: p.id,
      name: p.name,
      color: p.color.hex,
      bot: null,
    }));
    if (!solo) return mine;
    const colors = BOT_COLORS.filter((c) => c !== mine[0]!.color);
    const bots = t.bots.map((name, i) => ({
      ...base,
      id: null,
      name,
      color: colors[i]!,
      bot: new Bot(ctx.rng, NERVE[traffic] * (0.85 + i * 0.15)),
    }));
    // You in the middle of the pack, not at the edge.
    return [bots[0]!, mine[0]!, bots[1]!, bots[2]!];
  };

  type Phase = 'ready' | 'intro' | 'run' | 'goal' | 'over';
  let phase: Phase = 'ready';
  let run = 0; // bumps on reset, so late timers from an old game do nothing
  let round = 1;
  let runners = crew();
  let race = new Race(ctx.rng, makeLanes(ctx.rng, traffic), runners.length, mods);
  let points = runners.map(() => 0);
  let soloScore = 0;
  let hits = 0;
  let closeCalls = 0;
  let bits: Bit[] = [];
  let floats: Float[] = [];
  let rings: Ring[] = [];
  let shake = 0;
  let slow = 0;
  let flash = 0;
  let clock = 0;
  let cw = 38;
  let ch = 38;
  let size = { w: 0, h: 0 };

  const say = (text: string, small = false) => {
    banner.textContent = text;
    banner.style.display = text ? 'block' : 'none';
    banner.style.fontSize = small ? '17px' : '34px';
  };
  const later = (ms: number, fn: () => void) => {
    const mine = run;
    ctx.timer.after(ms, () => mine === run && fn());
  };
  const showPips = () => {
    ctx.players.forEach((p, i) => {
      pips[i]!.textContent =
        `${points[runners.findIndex((r) => r.id === p.id)]!}/${target}${solo ? ` · ⭐ ${soloScore.toLocaleString()}` : ''}`;
    });
  };
  const place = () =>
    race.hens.forEach((h, i) =>
      Object.assign(runners[i]!, { vx: h.x, vy: h.row, hop: 1, squash: 0, splat: null }),
    );

  // --- effects, positioned in cells ---
  const spray = (
    kind: Bit['kind'],
    x: number,
    y: number,
    color: string,
    n: number,
    speed: number,
    up = 0,
  ) => {
    for (let i = 0; i < n; i++) {
      const a = fx(0, Math.PI * 2);
      const v = fx(speed * 0.3, speed);
      const max = kind === 'feather' || kind === 'paper' ? fx(0.9, 1.7) : fx(0.35, 0.7);
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - up,
        rot: a,
        spin: fx(-9, 9),
        life: max,
        max,
        size: kind === 'dust' ? fx(0.1, 0.22) : fx(0.07, 0.15),
        color,
        kind,
      });
    }
    if (bits.length > 420) bits.splice(0, bits.length - 420);
  };
  const word = (x: number, y: number, text: string, color: string, sz = 0.62) =>
    floats.push({ x: Math.max(1.3, Math.min(COLS - 1.3, x)), y, text, color, size: sz, t: 0 });
  const ring = (x: number, y: number, color: string) => rings.push({ x, y, color, t: 0 });

  const score = (i: number, n: number, soloPts: number) => {
    points[i]! += n;
    const r = runners[i]!;
    if (r.id) {
      if (solo) {
        soloScore += soloPts;
        ctx.reportScore(r.id, soloPts);
      } else ctx.reportScore(r.id, n);
    }
    showPips();
  };

  const show = (evs: Ev[]) => {
    for (const e of evs) {
      if (e.type === 'warn') {
        if (phase === 'run') ctx.audio.play('countdown');
        continue;
      }
      const r = runners[e.i]!;
      const h = race.hens[e.i]!;
      const mine = !r.bot;
      switch (e.type) {
        case 'hop':
          r.hop = 0;
          spray('dust', h.x, h.row + 1.3, '#e7e5e4', 3, 1.2);
          if (mine) {
            ctx.audio.play('tap');
            ctx.haptics.vibrate('light');
          }
          break;
        case 'row':
          if (solo && mine) {
            soloScore += ROW_PTS;
            ctx.reportScore(r.id!, ROW_PTS);
            showPips();
          }
          break;
        case 'close':
          if (mine) {
            closeCalls++;
            slow = Math.max(slow, 0.22);
            word(h.x, h.row + 0.6, t.close, '#a7f3d0', 0.55);
          }
          break;
        case 'slip':
          r.hop = 0;
          spray('drop', h.x, h.row + 0.5, '#bae6fd', 12, 3);
          word(h.x, h.row, t.slip, '#7dd3fc', 0.55);
          if (mine) ctx.audio.play('dryfire');
          break;
        case 'bump':
          r.hop = 0;
          r.squash = 1;
          ring(h.x, h.row - 0.5, '#fde047');
          spray('star', h.x, h.row - 0.4, '#fde047', 10, 4);
          word(h.x, h.row - 0.6, t.bump, '#fde047');
          ctx.audio.play('click');
          ctx.haptics.vibrate('medium');
          break;
        case 'bark':
          word(h.x < COLS / 2 ? 0.8 : COLS - 0.8, h.row, t.bark, '#fca5a5');
          ctx.audio.play('dryfire');
          break;
        case 'corn':
          score(e.i, CORN_PTS, SOLO_CORN);
          spray('star', e.x, e.row, '#fde047', 16, 4.5);
          ring(e.x, e.row, '#fde047');
          word(e.x, e.row - 0.3, solo ? (mine ? `🌽 +${SOLO_CORN}` : '🌽') : `🌽 +${CORN_PTS}`, '#fde047');
          ctx.audio.play('score');
          break;
        case 'fall': {
          const water = e.how === 'water';
          spray('feather', e.x, e.row, r.color, water ? 8 : 20, 5.5, 2);
          spray(
            water ? 'drop' : 'star',
            e.x,
            e.row,
            water ? '#7dd3fc' : '#fff',
            water ? 26 : 12,
            5,
            water ? 3 : 0,
          );
          ring(e.x, e.row, water ? '#bae6fd' : '#fff');
          word(
            e.x,
            e.row - 0.4,
            water ? t.splash : e.how === 'dog' ? t.bite : t.hit[Math.floor(fx(0, 2.99))]!,
            water ? '#7dd3fc' : '#fb7185',
            0.8,
          );
          shake = Math.max(shake, e.how === 'train' ? 0.42 : water ? 0.1 : 0.26);
          if (!water && (e.how === 'train' || (mine && fx(0, 1) < 0.2)))
            r.splat = { x: Math.max(1.6, Math.min(COLS - 1.6, e.x)), y: fx(3.2, 6), t: 0 };
          ctx.audio.play(water ? 'miss' : 'bang');
          if (mine) {
            hits++;
            flash = 0.5;
            ctx.haptics.vibrate('heavy');
          }
          break;
        }
        case 'goal':
          goal(e.i);
          break;
      }
    }
  };

  function goal(i: number) {
    phase = 'goal';
    const r = runners[i]!;
    r.hop = 0;
    // A finish is worth more the sooner it comes; coming second to a computer pays nothing.
    score(i, GOAL_PTS, SOLO_GOAL + Math.max(0, Math.round((40 - race.t) * 5)));
    const x = race.hens[i]!.x;
    for (const [k, c] of ['#fde047', '#fb7185', '#7dd3fc', '#86efac', '#fff'].entries())
      spray('paper', x + (k - 2) * 0.7, 0.6, c, 16, 6, 3);
    ring(x, 0.4, '#fff');
    ring(x, 0.4, r.color);
    const champion = points[i]! >= target;
    say(champion ? t.wins(r.name) : t.goal(r.name));
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    later(champion ? 2800 : 1900, () => (champion ? finish() : nextRound()));
  }

  function nextRound() {
    round++;
    race = new Race(ctx.rng, makeLanes(ctx.rng, traffic), runners.length, mods);
    place();
    intro();
  }

  function intro() {
    phase = 'intro';
    say(t.round(round));
    later(1100, () => {
      phase = 'run';
      say(t.go);
      ctx.audio.play('go');
      later(500, () => banner.textContent === t.go && say(''));
    });
  }

  function finish() {
    phase = 'over';
    const scores = solo
      ? { [ctx.players[0]!.id]: soloScore }
      : Object.fromEntries(runners.map((r, i) => [r.id!, points[i]!]));
    ctx.finish(resultFromScores(scores, { scoreUnit: 'points', stats: { hits, closeCalls } }));
  }

  const press = (player: number) => {
    if (phase !== 'run') return;
    show(race.press(runners.findIndex((r) => r.id === ctx.players[player]!.id)));
  };
  const lift = () =>
    buttons.forEach((b) => {
      b.style.transform = '';
      b.style.boxShadow = `0 5px 0 ${INK}`;
    });
  buttons.forEach((b, i) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.style.transform = 'translateY(4px)';
      b.style.boxShadow = `0 1px 0 ${INK}`;
      press(i);
    });
    const up = () => {
      b.style.transform = '';
      b.style.boxShadow = `0 5px 0 ${INK}`;
    };
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, up);
  });
  if (solo)
    root.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      press(0);
    });
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || !solo || (e.code !== 'Space' && e.code !== 'ArrowUp')) return;
    e.preventDefault();
    press(0);
  };
  window.addEventListener('keydown', onKey);

  ctx.onFrame((ms) => {
    const real = ms / 1000;
    slow = Math.max(0, slow - real);
    const dt = real * (slow > 0 ? 0.4 : 1);
    clock += real;
    if (phase === 'run') {
      runners.forEach((r, i) => {
        if (phase === 'run' && r.bot?.think(race, i, dt)) show(race.press(i));
      });
      if (phase === 'run') show(race.step(dt));
    } else show(race.idle(dt));
    const view = prepareCanvas(canvas);
    if (view) draw(view.g, view.w, view.h, real, dt);
  });

  // --- drawing ---
  function draw(g: CanvasRenderingContext2D, w: number, h: number, real: number, dt: number) {
    size = { w, h };
    ch = h / ROWS;
    cw = Math.min(w / COLS, ch * 1.5);
    const s = Math.min(cw, ch * 1.06);
    const left = (w - cw * COLS) / 2;
    shake = Math.max(0, shake - real * 0.8);
    flash = Math.max(0, flash - real * 1.6);
    const px = (x: number) => left + x * cw;
    const py = (row: number) => (row + 0.5) * ch;
    const at = (x: number, row: number, k: number, fn: () => void) => {
      g.save();
      g.translate(px(x), py(row));
      g.scale(k, k);
      fn();
      g.restore();
    };
    g.save();
    if (shake > 0) g.translate(fx(-shake, shake) * s, fx(-shake, shake) * s);

    // Ground
    race.lanes.forEach((l, row) => {
      const y = row * ch;
      const road = l.kind === 'road';
      g.fillStyle = road
        ? mods.rain
          ? '#3f4654'
          : '#57534e'
        : l.kind === 'canal'
          ? '#0ea5e9'
          : l.kind === 'rail'
            ? '#a8a29e'
            : l.kind === 'goal'
              ? '#fbbf24'
              : row % 2
                ? '#84cc16'
                : '#a3e635';
      g.fillRect(-20, y - 0.5, w + 40, ch + 1);
      if (road) {
        if (race.lanes[row - 1]!.kind === 'road') {
          g.fillStyle = '#fef3c7';
          for (let x = -0.3; x < w / cw + 1; x += 1.4) g.fillRect(x * cw, y - 2, cw * 0.7, 4);
        } else {
          g.fillStyle = '#d6d3d1';
          g.fillRect(-20, y, w + 40, ch * 0.08);
        }
        if (mods.rain) {
          g.fillStyle = 'rgba(186,230,253,.22)';
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            g.ellipse(((row * 137 + i * 211) % 100) * 0.01 * w, y + ch * 0.6, cw * 0.7, ch * 0.13, 0, 0, 7);
            g.fill();
          }
        }
      } else if (l.kind === 'canal') {
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          const x = ((((i * 1.7 + race.t * l.dir * l.v) % 13) + 13) % 13) - 1;
          const yy = y + ch * (0.2 + ((i * 7) % 5) * 0.15);
          g.beginPath();
          g.moveTo(px(x), yy);
          g.quadraticCurveTo(px(x + 0.2), yy - 4, px(x + 0.4), yy);
          g.stroke();
        }
      } else if (l.kind === 'rail') {
        g.fillStyle = '#78350f';
        for (let x = 0; x < w / cw + 1; x += 0.55) g.fillRect(x * cw, y + ch * 0.12, cw * 0.22, ch * 0.76);
        g.fillStyle = '#44403c';
        g.fillRect(-20, y + ch * 0.26, w + 40, ch * 0.09);
        g.fillRect(-20, y + ch * 0.66, w + 40, ch * 0.09);
        const k = trainClock(l, race.t);
        if (k < WARN_S) {
          g.fillStyle = `rgba(239,68,68,${0.2 + 0.2 * Math.sin(clock * 18)})`;
          g.fillRect(-20, y, w + 40, ch);
        }
      } else if (l.kind === 'grass' || l.kind === 'start') {
        g.font = `${s * 0.4}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (let i = 0; i < 5; i++)
          g.fillText(
            ['🌼', '🌿', '🍄', '🌱', '🌷'][(i + row) % 5]!,
            ((i * 37 + row * 53) % 100) * 0.01 * w,
            y + ch * (i % 2 ? 0.25 : 0.8),
          );
      } else if (l.kind === 'goal') {
        const c = ch * 0.17;
        for (let x = 0, i = 0; x < w; x += c, i++)
          for (const j of [0, 1]) {
            g.fillStyle = (i + j) % 2 ? '#fff' : INK;
            g.fillRect(x, y + ch - c * (2 - j), c + 0.5, c + 0.5);
          }
        text(g, t.finish, w / 2, y + ch * 0.34, ch * 0.46, '#fff');
      }
    });

    // Corn on the road
    for (const c of race.corns) {
      at(c.x, c.row, s, () => {
        const eater = race.hens.find((o) => o.row === c.row && Math.abs(o.x - c.x) < 0.6 && o.eat > 0);
        disc(g, 0, 0, 0.42 + Math.sin(clock * 5) * 0.04, 'rgba(253,224,71,.35)', 0);
        g.font = '0.62px sans-serif';
        g.fillStyle = '#fff'; // emoji take the fill's opacity
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('🌽', eater ? 0.42 : 0, Math.sin(clock * 5) * 0.05);
      });
    }

    // Movers, then chickens, row by row so nearer rows overlap farther ones
    race.lanes.forEach((l, row) => {
      if (l.kind === 'canal')
        for (const m of l.movers) at(moverX(l, m, race.t), row, s, () => boat(g, m.hue, clock));
      if (l.kind === 'rail') {
        const k = trainClock(l, race.t);
        const on = k < WARN_S + 1 && Math.floor(clock * 6) % 2;
        for (const [n, x] of [0.4, COLS - 0.4].entries())
          at(x, row - 0.42, s, () => {
            box(g, -0.04, 0, 0.08, 0.45, 0.02, '#e5e7eb', 0.03);
            disc(g, 0, -0.04, 0.17, k < WARN_S + 1 && (n ? !on : on) ? '#ef4444' : '#7f1d1d', 0.05);
          });
      }
      runners.forEach((r, i) => {
        if (Math.round(r.vy) === row && !race.hens[i]!.down) drawHen(r, i);
      });
      if (l.kind === 'road')
        for (const m of l.movers)
          at(moverX(l, m, race.t), row, s, () => {
            g.scale(l.dir, 1);
            vehicle(g, l.type, m.hue, race.t);
          });
      if (l.kind === 'rail') {
        const span = trainSpan(l, race.t);
        if (span) {
          shake = Math.max(shake, 0.05);
          const n = 4;
          const len = TRAIN_LEN / n;
          for (let i = 0; i < n; i++) {
            const lead = l.dir > 0 ? i === n - 1 : i === 0;
            at(span[0] + i * len + len / 2, row, s, () =>
              trainCar(g, (-len / 2) * (cw / s) + 0.03, len * (cw / s) - 0.06, lead ? l.dir : 0, race.t),
            );
          }
          if (fx(0, 1) < 0.5) spray('dust', l.dir > 0 ? span[0] : span[1], row, '#d6d3d1', 1, 1.5);
        }
      }
    });

    function drawHen(r: Runner, i: number) {
      const h = race.hens[i]!;
      r.vx += (h.x - r.vx) * Math.min(1, dt * 26);
      r.vy += (h.row - r.vy) * Math.min(1, dt * 24);
      r.hop = Math.min(1, r.hop + dt / (HOP_S * 1.5));
      r.squash = Math.max(0, r.squash - real * 3);
      const lane = race.lanes[h.row]!;
      const barked =
        mods.dog && h.idle >= BARK_S && lane.kind !== 'canal' && h.row !== START && phase === 'run';
      const won = race.winner === i;
      const jump = won ? Math.abs(Math.sin(clock * 9)) * 0.45 : Math.sin(r.hop * Math.PI) * 0.4;
      at(r.vx, r.vy, s, () => {
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath();
        g.ellipse(0, 0.4, 0.28 - jump * 0.2, 0.08, 0, 0, 7);
        g.fill();
        if (!r.bot && solo) {
          disc(g, 0, 0.1, 0.52 + Math.sin(clock * 6) * 0.03, 'rgba(255,255,255,.35)', 0);
        }
        g.translate(0, -jump);
        if (won) g.translate(0, 0.45); // room for the crown below the top edge
        const q = r.squash * 0.45;
        g.translate(0, 0.4 * q);
        g.scale(1.12 + q * 0.5, 1.12 - q);
        hen(g, {
          body: r.color,
          hop: r.hop < 1 ? r.hop : 0,
          scared: barked,
          blink: (clock + i * 0.7) % 3 < 0.12,
          t: clock,
          crown: won,
        });
      });
      if (h.eat > 0) {
        g.beginPath();
        g.arc(px(r.vx), py(r.vy), s * 0.58, -Math.PI / 2, -Math.PI / 2 + (h.eat / EAT_S) * Math.PI * 2);
        g.strokeStyle = '#fde047';
        g.lineWidth = s * 0.1;
        g.stroke();
      }
      if (barked) {
        const k = (h.idle - BARK_S) / (BITE_S - BARK_S);
        const side = r.vx < COLS / 2 ? -1 : 1;
        at(r.vx + side * (0.5 + (1 - k) * (side < 0 ? r.vx + 1 : COLS - r.vx + 1)), h.row, s * 1.1, () => {
          g.scale(-side, 1);
          dog(g, clock);
        });
      }
    }

    // Flying chickens: up and over, spinning, back to the start line
    runners.forEach((r, i) => {
      const h = race.hens[i]!;
      if (h.down <= 0) return;
      const k = 1 - h.down / DOWN_S;
      const x = h.from.x + (h.home - h.from.x) * k + Math.sin(k * Math.PI) * h.from.dir * 1.6;
      const y = h.from.row + (START - h.from.row) * k - Math.sin(k * Math.PI) * 3.4;
      r.vx = h.home;
      r.vy = START;
      r.hop = 1;
      if (r.splat) return;
      at(x, y, s * (1.1 + Math.sin(k * Math.PI) * 0.9), () => {
        if (h.fall === 'water' && k < 0.3) g.globalAlpha = k / 0.3;
        g.rotate(k * Math.PI * 6 * h.from.dir);
        hen(g, { body: r.color, hop: 0, scared: true, blink: false, t: clock, crown: false });
      });
      if (fx(0, 1) < 0.3)
        spray(h.fall === 'water' ? 'drop' : 'feather', x, y, h.fall === 'water' ? '#7dd3fc' : r.color, 1, 1);
    });

    // Name tags at the start
    if (phase !== 'run' || race.t < 3)
      runners.forEach((r, i) => {
        const h = race.hens[i]!;
        if (h.row === START && !h.down)
          text(
            g,
            `${r.name} ${points[i]!}`,
            px(r.vx),
            Math.min(h_(h.row), size.h - ch * 0.12),
            ch * 0.3,
            '#fff',
          );
      });

    if (mods.dark) darkness(g, w, h, s, px, py);
    if (mods.rain) {
      g.strokeStyle = 'rgba(224,242,254,.5)';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = 0; i < 46; i++) {
        const x = ((i * 97 + clock * 130) % (w + 40)) - 20;
        const y = (i * 61 + clock * 900 * (0.8 + (i % 4) * 0.1)) % (h + 30);
        g.moveTo(x, y - 14);
        g.lineTo(x + 3, y);
      }
      g.stroke();
    }

    // Particles, rings, words
    bits = bits.filter((b) => (b.life -= real) > 0);
    for (const b of bits) {
      const soft = b.kind === 'feather' || b.kind === 'paper';
      b.vx *= soft ? 1 - real * 1.8 : 1;
      b.vy = soft ? b.vy * (1 - real * 1.8) + real * 4 : b.vy + real * (b.kind === 'dust' ? 0 : 9);
      b.x += b.vx * real;
      b.y += b.vy * real;
      b.rot += b.spin * real;
      g.save();
      g.globalAlpha = Math.min(1, (b.life / b.max) * 1.6);
      g.translate(px(b.x), py(b.y));
      g.rotate(b.rot);
      g.scale(s, s);
      if (b.kind === 'feather') {
        g.beginPath();
        g.ellipse(0, 0, b.size * 1.7, b.size * 0.6, 0, 0, 7);
        g.fillStyle = b.color;
        g.fill();
        g.lineWidth = 0.025;
        g.strokeStyle = INK;
        g.stroke();
      } else if (b.kind === 'paper') {
        g.fillStyle = b.color;
        g.fillRect(-b.size, -b.size * 0.6, b.size * 2, b.size * 1.2);
      } else if (b.kind === 'star') {
        g.fillStyle = b.color;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const q = i % 2 ? b.size * 0.45 : b.size * 1.5;
          g.lineTo(Math.cos((i * Math.PI) / 4) * q, Math.sin((i * Math.PI) / 4) * q);
        }
        g.fill();
      } else disc(g, 0, 0, b.size, b.color, 0);
      g.restore();
    }
    rings = rings.filter((q) => (q.t += real * 2.2) < 1);
    for (const q of rings) {
      g.globalAlpha = 1 - q.t;
      g.strokeStyle = q.color;
      g.lineWidth = s * 0.16 * (1 - q.t) + 1;
      g.beginPath();
      g.arc(px(q.x), py(q.y), s * (0.3 + q.t * 1.7), 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    floats = floats.filter((f) => (f.t += real * 1.15) < 1);
    for (const f of floats) {
      const pop = f.t < 0.15 ? 0.5 + (f.t / 0.15) * 0.7 : 1.2 - Math.min(0.2, (f.t - 0.15) * 2);
      g.globalAlpha = f.t > 0.7 ? (1 - f.t) / 0.3 : 1;
      text(g, f.text, px(f.x), Math.max(s * 0.5, py(f.y - f.t * 1.1)), s * f.size * pop, f.color);
    }
    g.globalAlpha = 1;
    g.restore();

    // Splat on the glass: sticks, then slides down
    for (const r of runners) {
      if (!r.splat) continue;
      const q = r.splat;
      q.t += real;
      if (q.t > 1.1) {
        r.splat = null;
        continue;
      }
      const grow = Math.min(1, q.t / 0.14);
      const slide = Math.max(0, q.t - 0.4) ** 2 * 9;
      g.save();
      g.globalAlpha = q.t > 0.9 ? (1.1 - q.t) / 0.2 : 1;
      g.translate(px(q.x), py(q.y + slide));
      g.scale(s * 3.1 * grow, s * 2.7 * grow);
      g.rotate(-0.15);
      hen(g, { body: r.color, hop: 0.5, scared: true, blink: false, t: 0, crown: false });
      g.restore();
    }
    if (flash > 0) {
      g.fillStyle = `rgba(239,68,68,${flash * 0.6})`;
      g.fillRect(0, 0, w, h);
    }
  }

  const h_ = (row: number) => (row + 0.98) * ch;

  function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string) {
    g.font = `700 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = px * 0.24;
    g.strokeStyle = INK;
    g.strokeText(s, x, y);
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  /** A dark sheet with holes: a glow round each chicken, headlight beams, the finish and warning lights. */
  function darkness(
    out: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: number,
    px: (x: number) => number,
    py: (r: number) => number,
  ) {
    const W = Math.ceil(w);
    const H = Math.ceil(h);
    if (night.width !== W || night.height !== H) {
      night.width = W;
      night.height = H;
    }
    const g = night.getContext('2d');
    if (!g) return;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(8,6,28,.93)';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    const glow = (x: number, y: number, r: number, a = 1) => {
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(0,0,0,${a})`);
      q.addColorStop(0.5, `rgba(0,0,0,${a * 0.7})`);
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (const r of runners) glow(px(r.vx), py(r.vy), s * 1.5);
    race.lanes.forEach((l, row) => {
      if (l.kind === 'goal') {
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.fillRect(0, 0, W, ch);
      } else if (l.kind === 'road')
        for (const m of l.movers) {
          const x = moverX(l, m, race.t) + (l.dir * VEHICLE[l.type].len) / 2;
          glow(px(x), py(row), s * 0.75, 0.9);
          g.beginPath();
          g.moveTo(px(x), py(row));
          g.lineTo(px(x + l.dir * 2.4), py(row) - ch * 0.5);
          g.lineTo(px(x + l.dir * 2.4), py(row) + ch * 0.5);
          g.closePath();
          g.fillStyle = 'rgba(0,0,0,.45)';
          g.fill();
        }
      else if (l.kind === 'rail') {
        const span = trainSpan(l, race.t);
        if (trainClock(l, race.t) < WARN_S) {
          glow(px(0.4), py(row - 0.4), s);
          glow(px(COLS - 0.4), py(row - 0.4), s);
        }
        if (span) {
          g.fillStyle = 'rgba(0,0,0,.8)';
          g.fillRect(px(span[0]), row * ch, px(span[1]) - px(span[0]), ch);
        }
      } else if (l.kind === 'canal')
        for (const m of l.movers) glow(px(moverX(l, m, race.t)), py(row), s * 1.1, 0.55);
    });
    for (const c of race.corns) glow(px(c.x), py(c.row), s * 0.8, 0.8);
    out.drawImage(night, 0, 0, w, h);
  }

  const begin = () => {
    run++;
    phase = 'ready';
    round = 1;
    runners = crew();
    race = new Race(ctx.rng, makeLanes(ctx.rng, traffic), runners.length, mods);
    points = runners.map(() => 0);
    soloScore = hits = closeCalls = 0;
    bits = [];
    floats = [];
    rings = [];
    shake = slow = flash = 0;
    place();
    showPips();
    lift();
    say(`${solo ? t.soloHowTo : t.howTo}\n${t.target(target)}`, true);
  };
  begin();

  return {
    start: intro,
    pause: lift,
    resume() {},
    reset: begin,
    dispose() {
      run++;
      window.removeEventListener('keydown', onKey);
      root.remove();
    },
  };
}
