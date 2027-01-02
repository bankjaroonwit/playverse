import { describe, expect, it } from 'vitest';
import { LEVELS, TIERS, playOf, type Level, type Pt } from './levels';
import { pointsFor, starsFor } from './score';
import { HOLD_MS, MIN_GAP, Sim, lengthOf, penTo, thin, type Mods } from './sim';
import { SOLUTIONS } from './solutions';

const OFF: Mods = { swarm: false, wind: false, giant: false };
const run = (level: Level, stroke: readonly Pt[], seed = 1, mods = OFF) => {
  const s = new Sim(level, mods, seed);
  expect(s.release(stroke)).toBe(true);
  for (let n = 0; s.state === 'run' && n < 600; n++) s.step();
  return s;
};
const flat = LEVELS.easy[0]!;
const arch: Pt[] = [
  [3.9, 2.1],
  [4, 3.2],
  [5, 3.6],
  [6, 3.2],
  [6.1, 2.1],
];

describe('mosquito net: the world', () => {
  it('stands still until the net is drawn', () => {
    const s = new Sim(LEVELS.easy[5]!, OFF, 1); // the kitten starts in mid-air
    const y = s.cat.getPosition().y;
    for (let i = 0; i < 60; i++) s.step();
    expect(s.cat.getPosition().y).toBe(y);
    expect(s.bugs).toHaveLength(0);
  });

  it('bites without a proper net, and holds with one', () => {
    for (const stroke of [
      [
        [8, 3],
        [9, 3],
      ],
      [
        [4.3, 3.2],
        [5.7, 3.2],
      ],
      [
        [4, 2.1],
        [4, 4],
      ],
    ] as Pt[][])
      expect(run(flat, stroke)).toMatchObject({ state: 'lost', loss: 'bitten' });
    const held = run(flat, arch);
    expect(held.state).toBe('won');
    expect(held.ms).toBeGreaterThanOrEqual(HOLD_MS);
  });

  it('is the same every time for the same stroke and seed', () => {
    const a = run(flat, arch, 5);
    const b = run(flat, arch, 5);
    expect(a.bugs.map((x) => x.body.getPosition())).toEqual(b.bugs.map((x) => x.body.getPosition()));
  });

  it('knows water, spikes and durians', () => {
    const far: Pt[] = [
      [0.5, 8],
      [1.2, 8],
    ];
    expect(run(LEVELS.normal[0]!, far).loss).toBe('splash');
    expect(run(LEVELS.normal[2]!, far).loss).toBe('prick');
    expect(run({ ...LEVELS.normal[3]!, bugs: 0 }, far).loss).toBe('prick');
  });

  it('keeps the pen out of the ground, the kitten and the edges', () => {
    const s = new Sim(flat, OFF, 1);
    expect(s.open([5, 1])).toBe(false);
    expect(s.open([5, 2.5])).toBe(false);
    expect(s.open([5, 5])).toBe(true);
    expect(s.open([-1, 5])).toBe(false);
    expect(s.open([5, 20])).toBe(false);
    expect(s.clear([3, 2.5], [7, 2.5])).toBe(false); // straight through the kitten
    expect(s.clear([3, 4], [7, 4])).toBe(true);
    const wet = new Sim(LEVELS.normal[0]!, OFF, 1);
    expect(wet.open([5, 1])).toBe(true); // rope may hang into water
  });

  it('sends more mosquitoes in a swarm and one giant when asked', () => {
    const count = (m: Mods) => run(flat, arch, 1, m).bugs;
    expect(count(OFF)).toHaveLength(flat.bugs);
    expect(count({ ...OFF, swarm: true }).length).toBeGreaterThan(flat.bugs * 1.5);
    expect(count({ ...OFF, giant: true }).filter((b) => b.r > 0.2)).toHaveLength(1);
  });

  it('thins long scribbles without moving their ends', () => {
    const scribble = Array.from({ length: 2000 }, (_, i): Pt => [
      5 + Math.cos(i / 9) * 3,
      5 + Math.sin(i / 7) * 3,
    ]);
    const t = thin(scribble, 130);
    expect(t.length).toBeLessThanOrEqual(130);
    expect(t[0]).toEqual(scribble[0]);
    expect(t[t.length - 1]).toEqual(scribble[1999]);
    expect(new Sim(flat, OFF, 1).release([[5, 5]])).toBe(false);
  });
});

describe('mosquito net: levels', () => {
  for (const tier of TIERS)
    it(`every ${tier} level can be won, facing either way`, { timeout: 60_000 }, () => {
      expect(LEVELS[tier]).toHaveLength(8);
      expect(SOLUTIONS[tier]).toHaveLength(8);
      LEVELS[tier].forEach((_, n) => {
        for (const flip of [false, true]) {
          const play = playOf(tier, n, flip, true);
          const name = `${tier} ${n + 1}${flip ? ' flipped' : ''}`;
          // Drawn with the player's own pen, with the rope there is: nothing in the way, and it holds.
          const s = new Sim(play, OFF, 1);
          const drawn: Pt[] = [];
          for (const p of play.solution) expect(penTo(s, drawn, p, play.ink.most), name).toBe(true);
          const end = drawn[drawn.length - 1]!;
          const goal = play.solution[play.solution.length - 1]!;
          expect(Math.hypot(end[0] - goal[0], end[1] - goal[1]), `${name}: blocked`).toBeLessThan(0.3);
          expect(starsFor(lengthOf(drawn), play.ink), name).toBe(3);
          const wins = [1, 2, 3, 4, 5, 6].filter((seed) => run(play, drawn, seed).state === 'won').length;
          expect(wins, name).toBeGreaterThanOrEqual(4);
        }
        // And still can with each troublemaker about.
        const play = playOf(tier, n, false, false);
        for (const mod of ['swarm', 'wind', 'giant'] as const)
          expect(
            [1, 2, 3, 4].some(
              (seed) => run(play, play.solution, seed, { ...OFF, [mod]: true }).state === 'won',
            ),
            `${tier} ${n + 1} with ${mod}`,
          ).toBe(true);
      });
    });

  it('needs a net: no level wins with a scrap of rope in the corner', () => {
    for (const tier of TIERS)
      for (const level of LEVELS[tier]) {
        const s = new Sim(level, OFF, 1);
        const x = [0.3, 9].find((c) => s.open([c, 9.2]) && s.clear([c, 9.2], [c + 0.6, 9.2]))!;
        expect(
          run(level, [
            [x, 9.2],
            [x + 0.6, 9.2],
          ]).state,
        ).toBe('lost');
      }
  });
});

describe('mosquito net: scoring', () => {
  const ink = { three: 5, two: 7, most: 10 };
  it('gives more stars for less rope', () => {
    expect([4, 5, 6, 7, 9].map((x) => starsFor(x, ink))).toEqual([3, 3, 2, 2, 1]);
    expect(MIN_GAP).toBeLessThan(0.3);
  });
  it('takes off misses and the hint, and pays a little for holding out', () => {
    const base = { won: true, stars: 3, bonus: 50, fails: 0, hint: false, bestMs: 0 };
    expect(pointsFor(base)).toBe(350);
    expect(pointsFor({ ...base, fails: 2, hint: true })).toBe(260);
    expect(pointsFor({ ...base, stars: 1, fails: 50 })).toBe(10);
    expect(pointsFor({ ...base, won: false, bestMs: 6900 })).toBe(30);
  });
});
