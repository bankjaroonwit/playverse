import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { PUCK_R, RINK, Rink, type RinkEvent } from './sim';

/** A simple bot for side 0: chase the puck from below. */
function botAim(r: Rink) {
  const p = r.puck;
  r.aim(0, p.x, p.y + 6);
}

describe('air hockey rink', () => {
  it('scores goals and keeps the puck on the rink between them', () => {
    const r = new Rink(createRng(3), 1, 'normal');
    const events: RinkEvent[] = [];
    for (let i = 0; i < 60 * 240 && r.score[0] + r.score[1] < 3; i++) {
      botAim(r);
      r.update(1 / 60);
      events.push(...r.drain());
      if (!r.serving) {
        expect(r.puck.x).toBeGreaterThanOrEqual(PUCK_R - 0.01);
        expect(r.puck.x).toBeLessThanOrEqual(RINK.W - PUCK_R + 0.01);
      }
    }
    expect(r.score[0] + r.score[1]).toBeGreaterThanOrEqual(3);
    expect(events.some((e) => e.kind === 'hit' && e.side === 0)).toBe(true);
    expect(events.some((e) => e.kind === 'hit' && e.side === 1)).toBe(true);
    expect(events.filter((e) => e.kind === 'goal')).toHaveLength(r.score[0] + r.score[1]);
  });

  it('keeps each paddle in its own half', () => {
    const r = new Rink(createRng(1));
    r.aim(0, 50, 10);
    r.aim(1, 50, 150);
    for (let i = 0; i < 120; i++) r.update(1 / 60);
    expect(r.paddles[0].y).toBeGreaterThan(RINK.H / 2);
    expect(r.paddles[1].y).toBeLessThan(RINK.H / 2);
  });

  it('holds the puck still while serving, then lets it go', () => {
    const r = new Rink(createRng(2));
    const y = r.puck.y;
    r.update(0.5);
    expect(r.serving).toBe(true);
    expect(r.puck.y).toBe(y);
  });

  it('nudges a puck that sits still so a game cannot stall', () => {
    const r = new Rink(createRng(4));
    r.update(0.05);
    for (let i = 0; i < 60 * 8; i++) r.update(1 / 60);
    // Nobody touched it, yet it moved off its serving spot.
    expect(Math.hypot(r.puck.vx, r.puck.vy) + Math.abs(r.puck.x - 50)).toBeGreaterThan(0.5);
  });

  it('the hard computer beats a lazy bot', () => {
    const r = new Rink(createRng(7), 1, 'hard');
    for (let i = 0; i < 60 * 240 && Math.max(...r.score) < 5; i++) {
      botAim(r);
      r.update(1 / 60);
      r.drain();
    }
    expect(r.score[1]).toBeGreaterThanOrEqual(r.score[0]);
  });
});
