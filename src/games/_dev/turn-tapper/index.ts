import type { GameContext, GameInstance } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { el } from '../dom';

/**
 * Turn Tapper — developer fixture for pass & play (NOT one of the 20 games).
 * Each turn: pass-the-phone screen, then tap as fast as you can for 5 seconds.
 * Exercises ctx.turns (order, rounds, handoff), game-time timers and the HUD timer.
 */
const TURN_MS = 5000;

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const rounds = Number(ctx.settings.rounds ?? '1');
  const totals = new Map(ctx.players.map((p) => [p.id, 0]));
  let generation = 0; // bumps on reset/dispose to abandon an in-flight turn loop
  let accepting = false;
  let turnTaps = 0;

  const root = el('div', {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    fontFamily: 'Mitr, Kanit, sans-serif',
    color: '#231942',
  });
  const title = el('div', { fontSize: '22px' });
  const button = el('button', {
    width: 'min(70vw, 260px)',
    aspectRatio: '1',
    borderRadius: '50%',
    border: '4px solid #231942',
    fontSize: '56px',
    fontFamily: 'inherit',
    boxShadow: '0 6px 0 #231942',
    touchAction: 'none',
  });
  const info = el('div', { fontSize: '14px', opacity: '0.7' });
  root.append(title, button, info);
  host.appendChild(root);

  const show = (playerId: string) => {
    const p = ctx.players.find((x) => x.id === playerId)!;
    title.textContent = p.name;
    button.style.background = p.color.hex;
    button.style.color = p.color.onHex;
    button.textContent = String(turnTaps);
    info.textContent = `round ${ctx.turns.round}/${rounds}`;
  };

  ctx.disposer.listen(button, 'pointerdown', (e: PointerEvent) => {
    e.preventDefault();
    if (!accepting) return;
    turnTaps += 1;
    button.textContent = String(turnTaps);
    ctx.audio.play('tap');
  });

  const wait = (ms: number) => new Promise<void>((resolve) => ctx.timer.after(ms, resolve));

  async function play(gen: number) {
    while (gen === generation) {
      const id = ctx.turns.current;
      turnTaps = 0;
      show(id);
      await ctx.turns.handoff(id);
      if (gen !== generation) return;
      accepting = true;
      const startedAt = ctx.timer.now();
      const stopHud = ctx.onFrame((_dt, now) => ctx.hud.setTimer(Math.max(0, TURN_MS - (now - startedAt))));
      await wait(TURN_MS);
      stopHud();
      accepting = false;
      if (gen !== generation) return;
      totals.set(id, (totals.get(id) ?? 0) + turnTaps);
      ctx.reportScore(id, turnTaps);
      ctx.audio.play('score');
      const isLastPlayer = ctx.turns.peekNext() === ctx.turns.order[0];
      if (isLastPlayer && ctx.turns.round >= rounds) {
        ctx.hud.setTimer(null);
        ctx.finish(resultFromScores(Object.fromEntries(totals), { scoreUnit: 'count' }));
        return;
      }
      ctx.turns.next();
    }
  }

  return {
    start() {
      void play(generation);
    },
    pause() {},
    resume() {},
    reset() {
      generation += 1;
      accepting = false;
      turnTaps = 0;
      for (const p of ctx.players) totals.set(p.id, 0);
      show(ctx.turns.current);
    },
    dispose() {
      generation += 1;
      accepting = false;
    },
  };
}
