import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { judge, left, newMatch, plan, type Level, type Match } from './rules';
import { BALL_R, TABLE, Table, type TableEvent } from './sim';

const ORDER = Array.from({ length: 15 }, (_, i) => i + 1);

/** A table with only the given balls on it (the rest already potted), at given spots. */
function setup(spots: Record<number, [number, number]>) {
  const t = new Table(ORDER);
  for (const b of t.balls) {
    const s = spots[b.id];
    if (s) Object.assign(b, { x: s[0], y: s[1], potted: false });
    else Object.assign(b, { potted: true });
  }
  return t;
}

function play(t: Table, angle: number, power: number): TableEvent[] {
  t.shoot(angle, power);
  t.settle(30);
  return t.drain();
}

const at = (t: Table, id: number, x: number, y: number) => Math.atan2(y - t.ball(id).y, x - t.ball(id).x);

describe('pool table', () => {
  it('racks 15 balls in a triangle with the 8 in the middle, none touching', () => {
    const t = new Table(ORDER);
    expect(t.balls).toHaveLength(16);
    const eight = t.ball(8);
    const rack = t.balls.filter((b) => b.id !== 0);
    const mx = rack.reduce((s, b) => s + b.x, 0) / 15;
    expect(Math.abs(eight.x - mx)).toBeLessThan(0.01);
    for (const a of t.balls)
      for (const b of t.balls)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(BALL_R * 2 - 0.01);
  });

  it(
    'a break spreads the rack, everything comes to rest on the cloth or in a pocket',
    { timeout: 60_000 },
    () => {
      for (let s = 1; s <= 10; s++) {
        const t = new Table(createRng(s).shuffle(ORDER));
        t.shoot(-Math.PI / 2 + createRng(s).range(-0.02, 0.02), 1, true);
        t.settle(30);
        expect(t.moving).toBe(false);
        // The pack burst apart: no more than a few balls left near the rack.
        const near = t.balls.filter((b) => !b.potted && b.id !== 0 && Math.hypot(b.x - 50, b.y - 46) < 16);
        expect(near.length).toBeLessThanOrEqual(4);
        for (const b of t.balls) {
          if (b.potted) continue;
          expect(b.x).toBeGreaterThanOrEqual(BALL_R - 0.5);
          expect(b.x).toBeLessThanOrEqual(TABLE.W - BALL_R + 0.5);
          expect(b.y).toBeGreaterThanOrEqual(BALL_R - 0.5);
          expect(b.y).toBeLessThanOrEqual(TABLE.H - BALL_R + 0.5);
        }
      }
    },
  );

  it('a straight shot sends the object ball into the corner pocket', () => {
    const t = setup({ 0: [30, 30], 3: [20, 20] });
    const ev = play(t, at(t, 0, 20, 20), 0.5);
    expect(ev.some((e) => e.kind === 'pot' && e.id === 3)).toBe(true);
    expect(t.cue.potted).toBe(false);
  });

  it('never loses a ball off the table, whatever you do', { timeout: 60_000 }, () => {
    const rng = createRng(4);
    for (let s = 0; s < 40; s++) {
      const t = new Table(rng.shuffle(ORDER));
      for (let k = 0; k < 4; k++) {
        if (t.cue.potted) t.placeCue(50, 150);
        play(t, rng.range(0, Math.PI * 2), rng.range(0.2, 1));
        for (const b of t.balls)
          if (!b.potted) expect(b.x > -1 && b.x < TABLE.W + 1 && b.y > -1 && b.y < TABLE.H + 1).toBe(true);
      }
    }
  });
});

describe('eight-ball rules', () => {
  const shot = (m: Match, t: Table, angle: number, power: number) => {
    const before = left(t, m.groups[m.turn]);
    return judge(m, t, play(t, angle, power), before);
  };

  it('a scratch is a foul: the other player gets ball in hand', () => {
    const t = setup({ 0: [20, 20], 3: [60, 100] });
    const m = { ...newMatch(), breakShot: false };
    const o = shot(m, t, at(t, 0, -2, -2), 0.4);
    expect(o.foul).toBe('scratch');
    expect(m.turn).toBe(1);
    expect(m.inHand).toBe(true);
    expect(t.cue.potted).toBe(false);
  });

  it('missing everything, or hitting their ball first, is a foul', () => {
    const t = setup({ 0: [50, 150], 3: [90, 20], 11: [50, 100] });
    const m: Match = { ...newMatch(), breakShot: false, groups: ['solids', 'stripes'] };
    expect(shot(m, t, at(t, 0, 50, 100), 0.3).foul).toBe('wrong');
    const t2 = setup({ 0: [50, 150], 3: [90, 20] });
    const m2: Match = { ...newMatch(), breakShot: false, groups: ['solids', 'stripes'] };
    expect(shot(m2, t2, Math.PI / 2, 0.2).foul).toBe('miss');
  });

  it('the first legal pot picks the groups and the shooter goes again', () => {
    const t = setup({ 0: [30, 30], 11: [20, 20], 3: [70, 150] });
    const m = { ...newMatch(), breakShot: false };
    const o = shot(m, t, at(t, 0, 20, 20), 0.5);
    expect(o.assigned).toBe('stripes');
    expect(m.groups).toEqual(['stripes', 'solids']);
    expect(o.again).toBe(true);
    expect(m.turn).toBe(0);
  });

  it('the 8 wins after clearing your group, and loses if sunk early', () => {
    const t = setup({ 0: [30, 30], 8: [20, 20] });
    const m: Match = { ...newMatch(), breakShot: false, groups: ['solids', 'stripes'] };
    expect(shot(m, t, at(t, 0, 20, 20), 0.5).winner).toBe(0);
    const t2 = setup({ 0: [30, 30], 8: [20, 20], 2: [80, 150] });
    const m2: Match = { ...newMatch(), breakShot: false, groups: ['solids', 'stripes'] };
    const o = shot(m2, t2, at(t2, 0, 20, 20), 0.5);
    expect(o.winner).toBe(1);
    expect(o.end).toBe('early-eight');
  });

  it('the 8 on the break goes back on the spot', () => {
    const t = setup({ 0: [30, 30], 8: [20, 20], 5: [70, 120] });
    const m = newMatch();
    const o = shot(m, t, at(t, 0, 20, 20), 0.5);
    expect(o.respotted).toBe(true);
    expect(t.ball(8).potted).toBe(false);
    expect(m.winner).toBeNull();
  });
});

describe('the computer', () => {
  const game = (seed: number, levels: [Level, Level]) => {
    const rng = createRng(seed);
    const t = new Table(rng.shuffle(ORDER));
    const m = newMatch();
    const pots: [number, number] = [0, 0];
    while (m.winner === null && m.shots < 200) {
      const side = m.turn;
      const p = plan(m, t, side, levels[side], rng);
      const before = left(t, m.groups[side]);
      t.shoot(p.angle, p.power, m.breakShot);
      t.settle(30);
      const o = judge(m, t, t.drain(), before);
      if (!o.foul) pots[side] += o.potted.length;
    }
    return { m, pots };
  };

  it('plays whole games to a winner', { timeout: 60_000 }, () => {
    for (let s = 1; s <= 4; s++) {
      const { m } = game(s, ['normal', 'normal']);
      expect(m.winner === 0 || m.winner === 1).toBe(true);
      expect(m.shots).toBeLessThan(160);
    }
  });

  it('hard beats easy more often than not', { timeout: 120_000 }, () => {
    let hard = 0;
    for (let s = 1; s <= 6; s++) {
      if (game(s * 7, ['hard', 'easy']).m.winner === 0) hard++;
      if (game(s * 7 + 1, ['easy', 'hard']).m.winner === 1) hard++;
    }
    expect(hard).toBeGreaterThanOrEqual(8);
  });
});
