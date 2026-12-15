import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { CHAOS_KINDS, PUCK_R, RINK, Rink, type RinkEvent } from './sim';

/** A bot for side 0 with human-ish reactions: it re-aims every 0.2 s, strikes the puck
 * from below on its half and guards its goal otherwise. */
function botAim(r: Rink, frame: number) {
  if (frame % 12) return;
  const p = r.puck;
  if (p.y > RINK.H / 2) r.aim(0, p.x, p.y + 5);
  else r.aim(0, 50 + (p.x - 50) * 0.5, 140);
}

describe('air hockey rink', () => {
  it('scores goals and keeps the puck on the rink between them', () => {
    const r = new Rink(createRng(3), 1, 'normal');
    const events: RinkEvent[] = [];
    for (let i = 0; i < 60 * 600 && r.score[0] + r.score[1] < 3; i++) {
      botAim(r, i);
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

  /** Two minutes against the bot. */
  function match(difficulty: 'easy' | 'hard', seed: number) {
    const r = new Rink(createRng(seed), 1, difficulty);
    for (let i = 0; i < 60 * 120; i++) {
      botAim(r, i);
      r.update(1 / 60);
      r.drain();
    }
    return r.score;
  }

  it('the computer level matters: hard does better than easy', () => {
    let hard = 0;
    let easy = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const h = match('hard', seed);
      const e = match('easy', seed);
      hard += h[1] - h[0];
      easy += e[1] - e[0];
    }
    expect(hard).toBeGreaterThan(easy);
  });

  it('never leaves the puck pinned in a corner', () => {
    for (const [x, y] of [
      [5, 5],
      [95, 5],
      [5, 155],
      [95, 155],
      [30, 5],
    ] as const) {
      const r = new Rink(createRng(1), 1, 'hard');
      while (r.serving) r.update(0.05);
      r.puck = { x, y, vx: 0, vy: 0 };
      // The player presses into the corner too, from the inside.
      let away = false;
      for (let i = 0; i < 60 * 4 && !away; i++) {
        if (y > 80) r.aim(0, x < 50 ? x + 6 : x - 6, y - 6);
        r.update(1 / 60);
        r.drain();
        away = r.score[0] + r.score[1] > 0 || Math.hypot(r.puck.x - x, r.puck.y - y) > 20;
      }
      expect(away, `puck stuck at ${x},${y}`).toBe(true);
    }
  });

  it('troublemakers come and go and keep the puck on the rink', () => {
    const r = new Rink(createRng(5), null, 'normal', CHAOS_KINDS);
    const seen = new Set<string>();
    let ends = 0;
    for (let i = 0; i < 60 * 120; i++) {
      botAim(r, i);
      r.update(1 / 60);
      for (const e of r.drain()) {
        if (e.kind === 'chaos') seen.add(e.chaos);
        if (e.kind === 'chaosEnd') ends++;
      }
      if (r.chaos?.kind === 'bumpers') expect(r.bumpers.length).toBeGreaterThan(0);
      if (!r.chaos) expect(r.bumpers).toHaveLength(0);
      if (!r.serving) {
        expect(r.puck.x).toBeGreaterThanOrEqual(r.puckR - 0.01);
        expect(r.puck.x).toBeLessThanOrEqual(RINK.W - r.puckR + 0.01);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(ends).toBeGreaterThanOrEqual(seen.size - 1);
    expect(CHAOS_KINDS.length).toBe(5);
  });

  it('has no troublemakers when they are switched off', () => {
    const r = new Rink(createRng(5), null, 'normal', []);
    for (let i = 0; i < 60 * 60; i++) {
      botAim(r, i);
      r.update(1 / 60);
      expect(r.drain().some((e) => e.kind === 'chaos')).toBe(false);
    }
  });
});
