import type { GameContext, GameInstance, ZoneRect } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { el } from '../dom';

/**
 * Zone Race — developer fixture for same-screen play (NOT one of the 20 games).
 * Each player owns a zone; first to N taps in their own zone wins. Exercises
 * ctx.input zones + pointer ownership, re-layout on rotation, audio and haptics.
 */
export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  const target = Number(ctx.settings.target ?? '15');
  const n = ctx.players.length;
  const counts = new Map(ctx.players.map((p) => [p.id, 0]));
  let running = false;
  let unbind: (() => void) | null = null;
  let orientation = ctx.orientation;
  const labels: HTMLElement[] = [];

  const root = el('div', { position: 'absolute', inset: '0' });
  host.appendChild(root);

  const render = (zones: ZoneRect[]) => {
    root.replaceChildren();
    labels.length = 0;
    for (const z of zones) {
      const p = ctx.players[z.index]!;
      const zone = el('div', {
        position: 'absolute',
        left: `${z.x * 100}%`,
        top: `${z.y * 100}%`,
        width: `${z.w * 100}%`,
        height: `${z.h * 100}%`,
        background: `${p.color.hex}33`,
        outline: `3px solid ${p.color.hex}`,
        outlineOffset: '-6px',
        borderRadius: '18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      });
      const inner = el('div', {
        transform: `rotate(${z.rotate}deg)`,
        textAlign: 'center',
        pointerEvents: 'none',
        fontFamily: 'Mitr, Kanit, sans-serif',
        color: '#231942',
      });
      inner.appendChild(el('div', { fontSize: '18px' }, p.name));
      const count = el('div', { fontSize: '64px', lineHeight: '1' }, String(counts.get(p.id)));
      inner.appendChild(count);
      inner.appendChild(el('div', { fontSize: '13px', opacity: '0.7' }, `/ ${target}`));
      labels[z.index] = count;
      zone.appendChild(inner);
      root.appendChild(zone);
    }
    if (n > ctx.input.maxTouchPoints) {
      root.appendChild(
        el(
          'div',
          {
            position: 'absolute',
            left: '8px',
            bottom: '8px',
            fontSize: '12px',
            color: '#c2185b',
            pointerEvents: 'none',
          },
          `⚠ ${n} players > ${ctx.input.maxTouchPoints} touch points on this device`,
        ),
      );
    }
  };

  const layout = () => {
    unbind?.();
    const zones = ctx.input.layoutZones(n);
    render(zones);
    unbind = ctx.input.bindZones(root, zones, {
      down: ({ zone }) => {
        if (!running) return;
        const p = ctx.players[zone]!;
        const next = (counts.get(p.id) ?? 0) + 1;
        counts.set(p.id, next);
        labels[zone]!.textContent = String(next);
        ctx.reportScore(p.id, 1);
        ctx.audio.play('tap');
        ctx.haptics.vibrate('light');
        if (next >= target) {
          running = false;
          ctx.audio.play('score');
          ctx.finish(resultFromScores(Object.fromEntries(counts), { scoreUnit: 'count' }));
        }
      },
    });
  };

  layout();
  ctx.disposer.observeResize(host, () => {
    if (ctx.orientation !== orientation) {
      orientation = ctx.orientation;
      layout();
    }
  });

  return {
    start: () => void (running = true),
    pause: () => void (running = false),
    resume: () => void (running = true),
    reset() {
      running = false;
      for (const p of ctx.players) counts.set(p.id, 0);
      layout();
    },
    dispose() {
      running = false;
      unbind?.();
    },
  };
}
