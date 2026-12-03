import type { GameContext, GameInstance, Locale } from '@/core/game/contract';
import { edgeButtons, matchOver, roundOutcome, soloResult, survivalScore, versusResult } from './arena';
import { prepareCanvas } from './canvas';

/**
 * Imperative shell for same-screen landscape canvas games where players are knocked out
 * (Falling Floor, Random Disaster). It owns the DOM (canvas, edge buttons, banner), the
 * round / match flow and the result; the game supplies only its world.
 *
 * Multiplayer: last one standing wins a round; first to N round wins takes the match.
 * Solo: survive as long as you can; 10 points per second plus the game's bonus.
 */
export interface ArenaApi {
  ctx: GameContext;
  solo: boolean;
  /** Show a banner (empty string hides it). */
  say(text: string, small?: boolean): void;
  /** Briefly flash a banner. */
  flash(text: string, ms?: number): void;
  /** Milliseconds into the current round (game time, pauses with the game). */
  roundTime(): number;
  /** Add solo bonus points (e.g. a star). */
  bonus(points: number): void;
}

export interface ArenaWorld {
  /** Fresh world for round `n` (1-based). */
  setup(round: number): void;
  /** Advance only while fighting. */
  step(dtMs: number): void;
  /** Draw every frame (also during intros and round ends). */
  draw(g: CanvasRenderingContext2D, w: number, h: number, dtMs: number): void;
  /** Player `index` pressed or released their button. */
  input(index: number, down: boolean): void;
  /** Ids of players still in. */
  alive(): string[];
}

export interface ArenaConfig {
  text: Record<
    Locale,
    {
      howTo: string;
      soloHowTo: string;
      button: string;
      round: (n: number) => string;
      go: string;
      win: (name: string) => string;
      draw: string;
      firstTo: (n: number) => string;
    }
  >;
  make(api: ArenaApi): ArenaWorld;
}

const INK = '#231942';

export function mountArena(host: HTMLElement, ctx: GameContext, config: ArenaConfig): GameInstance {
  const t = config.text[ctx.locale];
  const solo = ctx.mode === 'solo';
  const target = Number(ctx.settings.wins ?? '2');

  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  root.append(canvas);

  const zones = edgeButtons(ctx.players.length);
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
        `transform:rotate(${z.rotate}deg);white-space:nowrap;text-align:center;font-family:Mitr,Kanit,sans-serif;` +
        `color:#fff;text-shadow:0 2px 0 ${INK};`;
      const name = document.createElement('div');
      name.style.fontSize = '20px';
      name.textContent = p.name;
      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:12px;opacity:.85;line-height:1.25';
      hint.textContent = t.button;
      const pip = document.createElement('div');
      pip.style.cssText = 'font-size:16px;letter-spacing:2px;margin-top:2px;';
      label.append(name, hint, pip);
      pips[z.index] = pip;
      b.append(label);
    }
    root.append(b);
    return b;
  });

  const banner = document.createElement('div');
  banner.style.cssText =
    'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:56%;text-align:center;white-space:pre-line;' +
    'pointer-events:none;font-family:Mitr,Kanit,sans-serif;color:#fff;' +
    `text-shadow:0 2px 0 ${INK};line-height:1.3;background:rgba(35,25,66,0.78);border-radius:18px;padding:8px 16px;`;
  root.append(banner);
  host.append(root);

  type Phase = 'ready' | 'intro' | 'fight' | 'roundEnd' | 'over';
  let phase: Phase = 'ready';
  let roundNo = 1;
  let roundTime = 0;
  let bonusPts = 0;
  const wins: Record<string, number> = {};

  const say = (text: string, small = false) => {
    banner.textContent = text;
    banner.style.display = text ? 'block' : 'none';
    banner.style.fontSize = small ? 'clamp(15px,3.4vmin,24px)' : 'clamp(22px,6vmin,46px)';
  };
  const flash = (text: string, ms = 1300) => {
    say(text, true);
    ctx.timer.after(ms, () => banner.textContent === text && say(''));
  };
  const renderPips = () =>
    ctx.players.forEach((p, i) => {
      const el = pips[i];
      if (el)
        el.textContent = '★'.repeat(wins[p.id] ?? 0) + '☆'.repeat(Math.max(0, target - (wins[p.id] ?? 0)));
    });
  const clearScores = () => {
    for (const p of ctx.players) wins[p.id] = 0;
    bonusPts = 0;
    renderPips();
  };

  const api: ArenaApi = {
    ctx,
    solo,
    say,
    flash,
    roundTime: () => roundTime,
    bonus: (n) => {
      bonusPts += n;
      if (solo) ctx.reportScore(ctx.players[0]!.id, n);
    },
  };
  const world = config.make(api);

  const fight = () => {
    phase = 'fight';
    say(t.go);
    ctx.audio.play('go');
    ctx.timer.after(700, () => phase === 'fight' && banner.textContent === t.go && say(''));
  };

  const endRound = (winner: string | null) => {
    phase = 'roundEnd';
    if (winner) {
      wins[winner] = (wins[winner] ?? 0) + 1;
      ctx.reportScore(winner, 1);
      renderPips();
      say(t.win(ctx.players.find((p) => p.id === winner)!.name));
    } else say(t.draw, true);
    ctx.audio.play('score');
    ctx.timer.after(2200, () => {
      if (matchOver(wins, target)) {
        phase = 'over';
        ctx.finish(versusResult(wins));
        return;
      }
      roundNo += 1;
      roundTime = 0;
      world.setup(roundNo);
      phase = 'intro';
      say(t.round(roundNo));
      ctx.timer.after(1000, fight);
    });
  };

  let lastSoloTick = 0;
  ctx.onFrame((dt) => {
    if (phase === 'fight') {
      roundTime += dt;
      world.step(dt);
      const alive = world.alive();
      if (solo) {
        const score = survivalScore(roundTime, 0);
        if (score !== lastSoloTick) {
          ctx.reportScore(ctx.players[0]!.id, score - lastSoloTick);
          lastSoloTick = score;
        }
        if (alive.length === 0) {
          phase = 'over';
          ctx.audio.play('miss');
          const final = survivalScore(roundTime, bonusPts);
          ctx.timer.after(1200, () => ctx.finish(soloResult(ctx.players[0]!.id, final)));
        }
      } else {
        const out = roundOutcome(alive);
        if (out.over) endRound(out.winner);
      }
    }
    const view = prepareCanvas(canvas);
    if (view) world.draw(view.g, view.w, view.h, dt);
  });

  const press = (zone: number, down: boolean) => {
    if (!solo) {
      const b = buttons[zone]!;
      const c = ctx.players[zone]!.color.hex;
      b.style.background = down ? `${c}88` : `${c}33`;
      b.style.transform = down ? 'scale(0.96)' : '';
    }
    if (phase === 'fight') world.input(solo ? 0 : zone, down);
  };
  ctx.input.bindZones(root, zones, {
    down: ({ zone }) => press(zone, true),
    up: ({ zone }) => press(zone, false),
  });

  const begin = () => {
    roundNo = 1;
    roundTime = 0;
    lastSoloTick = 0;
    clearScores();
    world.setup(1);
    phase = 'ready';
    say(solo ? t.soloHowTo : `${t.howTo}\n${t.firstTo(target)}`, true);
  };
  begin();

  return {
    start: fight,
    pause() {
      for (let i = 0; i < ctx.players.length; i++) world.input(i, false);
    },
    resume() {},
    reset: begin,
    dispose() {
      phase = 'over';
    },
  };
}
