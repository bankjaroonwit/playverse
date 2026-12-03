import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  COLS,
  ROWS,
  levelPoints,
  parseLevel,
  spawn,
  stepPlayer,
  type Event,
  type Input,
  type Player,
  type World,
} from './logic';

const world = (map: string[]): World => ({
  level: parseLevel(map),
  fakeTouched: new Map(),
  trolls: new Set(),
  timeMs: 0,
});
const blank = (rows: Record<number, string>): string[] =>
  Array.from({ length: ROWS }, (_, r) => rows[r] ?? '.'.repeat(COLS));

/** Run with a scripted input for `ms`; returns the final player and every event. */
function run(w: World, p: Player, ms: number, input: (t: number) => Input, jumpAt: number[] = []) {
  const events: Event[] = [];
  let player = p;
  for (let t = 0; t < ms; t += 1000 / 60) {
    if (jumpAt.some((j) => Math.abs(j - t) < 9)) player = { ...player, jumpPressedAt: w.timeMs };
    const r = stepPlayer(w, player, input(t), 1000 / 60);
    player = r.p;
    events.push(...r.events);
    if (r.events.includes('die') || r.events.includes('goal')) break;
  }
  return { p: player, events };
}

const right = (held = false): Input => ({ left: false, right: true, jumpHeld: held });

describe('rage quit levels', () => {
  it('are 24×12 with one start and a goal', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(8);
    for (const l of LEVELS) {
      expect(l.map).toHaveLength(ROWS);
      for (const row of l.map) expect(row).toHaveLength(COLS);
      const all = l.map.join('');
      expect(all.split('P').length - 1).toBe(1);
      expect(all).toContain('G');
    }
  });
});

describe('rage quit physics', () => {
  const floor = '#'.repeat(COLS);

  it('runs along the floor to the goal', () => {
    const w = world(blank({ 10: '.P....................G.', 11: floor }));
    const { events } = run(w, spawn(w.level), 5000, () => right());
    expect(events).toContain('goal');
  });

  it('dies on spikes and by falling out', () => {
    const w = world(blank({ 10: '.P...^..................', 11: floor }));
    expect(run(w, spawn(w.level), 3000, () => right()).events).toContain('die');
    const pit = world(blank({ 10: '.P......................', 11: '#####...................' }));
    expect(run(pit, spawn(pit.level), 4000, () => right()).events).toContain('die');
  });

  it('a full jump clears a 2-tile step, a short hop clears only 1', () => {
    const two = world(
      blank({
        8: '..............G.........',
        9: '.......###########......',
        10: '.P.....###########......',
        11: floor,
      }),
    );
    expect(run(two, spawn(two.level), 4000, () => right(true), [380]).events).toContain('goal');
    const hop = world(blank({ 10: '.P.....#..........G.....', 11: floor }));
    expect(run(hop, spawn(hop.level), 4000, () => right(false), [560]).events).toContain('goal');
    const tooHigh = world(
      blank({ 9: '.......#................', 10: '.P.....#..........G.....', 11: floor }),
    );
    const r = run(tooHigh, spawn(tooHigh.level), 3000, () => right(false), [560]);
    expect(r.events).not.toContain('goal');
  });

  it('fake floors crumble under you', () => {
    const w = world(blank({ 10: '.P......................', 11: '#####FFFF###############' }));
    const r = run(w, spawn(w.level), 4000, (t) => ({ left: false, right: t < 650, jumpHeld: false }));
    expect(r.events).toContain('crumble');
    expect(r.events).toContain('die');
  });

  it('troll spikes appear when you get close', () => {
    const w = world(blank({ 10: '.P....T.................', 11: floor }));
    const r = run(w, spawn(w.level), 3000, () => right());
    expect(w.trolls.size).toBe(1);
    expect(r.events).toContain('die');
  });

  it('springs launch you higher than a jump', () => {
    let minY = 99;
    const w2 = world(blank({ 10: '.P......................', 11: '###S####################' }));
    let p = spawn(w2.level);
    const events: Event[] = [];
    for (let t = 0; t < 1500; t += 1000 / 60) {
      const r = stepPlayer(w2, p, { left: false, right: t < 280, jumpHeld: false }, 1000 / 60);
      p = r.p;
      events.push(...r.events);
      minY = Math.min(minY, p.y);
    }
    expect(events).toContain('spring');
    expect(11 - minY).toBeGreaterThan(3.5);
  });

  it('scores levels with a speed bonus', () => {
    expect(levelPoints(0)).toBe(1400);
    expect(levelPoints(15)).toBe(1250);
    expect(levelPoints(999)).toBe(1000);
  });
});
