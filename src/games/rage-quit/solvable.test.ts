import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  BLINK_OFF_MS,
  BLINK_ON_MS,
  parseLevel,
  spawn,
  stepPlayer,
  type Input,
  type Player,
  type World,
} from './logic';

/**
 * Proof that every level can be finished with the real physics: a beam search over
 * button presses (decided every 100 ms), keeping the states closest to the goal.
 * If a level ever becomes impossible after an edit, this test fails.
 */
const DT = 1000 / 60;
const DECIDE = 6; // frames per decision (100 ms)

interface Node {
  w: World;
  p: Player;
}

const clone = (n: Node): Node => ({
  w: {
    level: { ...n.w.level, saws: n.w.level.saws.map((s) => ({ ...s })) },
    fakeTouched: new Map(n.w.fakeTouched),
    trolls: new Set(n.w.trolls),
    timeMs: n.w.timeMs,
  },
  p: { ...n.p },
});

const ACTIONS: { input: Input; press: boolean }[] = [];
for (const dir of [-1, 0, 1])
  for (const jump of ['none', 'tap', 'hold'] as const)
    ACTIONS.push({
      input: { left: dir < 0, right: dir > 0, jumpHeld: jump === 'hold' },
      press: jump !== 'none',
    });

const reach = { x: 0, y: 99 };
const BEAM = 2500;

function solve(map: string[], maxSteps = 400): boolean {
  reach.x = 0;
  reach.y = 99;
  const w: World = { level: parseLevel(map), fakeTouched: new Map(), trolls: new Set(), timeMs: 0 };
  const start: Node = { w, p: spawn(w.level) };
  const seen = new Set<string>();
  let frontier: Node[] = [start];
  const period = BLINK_ON_MS + BLINK_OFF_MS;
  let goal = { x: 22, y: 8 };
  map.forEach((row, r) => {
    const c = row.indexOf('G');
    if (c >= 0) goal = { x: c + 0.5, y: r + 1 };
  });
  const h = (n: Node) => Math.abs(n.p.x - goal.x) + Math.abs(n.p.y - goal.y) * 1.5;
  for (let step = 0; step < maxSteps && frontier.length; step++) {
    const next: Node[] = [];
    for (const n of frontier) {
      for (const a of ACTIONS) {
        const c = clone(n);
        if (a.press) c.p.jumpPressedAt = c.w.timeMs;
        let dead = false;
        for (let f = 0; f < DECIDE && !dead; f++) {
          const r = stepPlayer(c.w, c.p, a.input, DT);
          c.p = r.p;
          if (r.events.includes('goal')) return true;
          if (r.events.includes('die')) dead = true;
        }
        if (dead) continue;
        if (c.p.x > reach.x) reach.x = c.p.x;
        if (c.p.y < reach.y) reach.y = c.p.y;
        const key = [
          Math.round(c.p.x * 8),
          Math.round(c.p.y * 8),
          Math.round(c.p.vy),
          c.p.jumping ? 1 : 0,
          c.p.grounded ? 1 : 0,
          Math.floor((c.w.timeMs % period) / 300),
          c.w.fakeTouched.size,
          c.w.level.saws.map((s) => Math.round(s.x)).join(':'),
        ].join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(c);
      }
    }
    frontier = next.sort((a, b) => h(a) - h(b)).slice(0, BEAM);
  }
  return false;
}

describe('rage quit levels are beatable', () => {
  LEVELS.forEach((level, i) => {
    it(`level ${i + 1}: ${level.name.en}`, () => {
      const ok = solve(level.map);
      expect(ok, `stuck: furthest x ${reach.x.toFixed(2)}, highest y ${reach.y.toFixed(2)}`).toBe(true);
    }, 60_000);
  });
});
