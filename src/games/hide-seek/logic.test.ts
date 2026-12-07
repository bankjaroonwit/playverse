import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  BACK_Y,
  HIT_RADIUS,
  MIN_VISIBLE,
  THEMES,
  WORLD_H,
  WORLD_W,
  buildResult,
  clampPlacement,
  generateScene,
  hiderColors,
  ITEM_COLORS,
  isHit,
  itemCenter,
  propBox,
  startPlacement,
  turnPlayers,
  turnPoints,
  visibleFraction,
  type Prop,
} from './logic';

describe('scene generation', () => {
  it('fills each theme with plenty of clutter, inside the picture, back to front', () => {
    for (const theme of THEMES) {
      for (let seed = 1; seed <= 20; seed++) {
        const props = generateScene(createRng(seed), theme, 'duck');
        expect(props.length).toBeGreaterThanOrEqual(60);
        for (const p of props) {
          const b = propBox(p);
          expect(b.x0).toBeGreaterThanOrEqual(0);
          expect(b.x1).toBeLessThanOrEqual(WORLD_W);
          expect(p.y).toBeLessThanOrEqual(WORLD_H);
          expect(p.y).toBeGreaterThan(BACK_Y);
        }
        for (let i = 1; i < props.length; i++) expect(props[i]!.y).toBeGreaterThanOrEqual(props[i - 1]!.y);
      }
    }
  });

  it('is the same for the same seed', () => {
    expect(generateScene(createRng(9), 'room', 'key')).toEqual(generateScene(createRng(9), 'room', 'key'));
  });
});

describe('decoys', () => {
  it('scatters fake copies, and the real item never shares their colour', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const props = generateScene(createRng(seed), seed % 2 ? 'market' : 'room', 'duck');
      const decoys = props.filter((p) => p.kind === 'decoy');
      expect(decoys.length).toBeGreaterThanOrEqual(3);
      const free = hiderColors(props, 'duck');
      expect(free.length).toBeGreaterThan(0);
      for (const d of decoys) {
        expect(d.item).toBe('duck');
        expect(free).not.toContain(d.color);
        expect(ITEM_COLORS.duck).toContain(d.color);
      }
    }
  });
});

describe('hiding', () => {
  const crate: Prop = { kind: 'crate', x: 200, y: 400, color: '#000', accent: '#fff', flip: false };

  it('counts only props standing in front of the item', () => {
    expect(visibleFraction([crate], { x: 200, y: 395 })).toBeLessThan(0.1); // right behind the crate
    expect(visibleFraction([crate], { x: 200, y: 405 })).toBe(1); // in front of it
    expect(visibleFraction([crate], { x: 300, y: 395 })).toBe(1); // off to the side
  });

  it('peeking out from behind counts as partly visible', () => {
    const f = visibleFraction([crate], { x: 222, y: 395 });
    expect(f).toBeGreaterThan(0.2);
    expect(f).toBeLessThan(0.8);
  });

  it('starts the item somewhere fully in view', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const rng = createRng(seed);
      const props = generateScene(rng, seed % 2 ? 'market' : 'room', 'cat');
      const p = startPlacement(rng, props, 'cat');
      expect(visibleFraction(props, p)).toBeGreaterThanOrEqual(MIN_VISIBLE);
    }
  });

  it('keeps the item on the floor', () => {
    expect(clampPlacement(-50, 0).y).toBeGreaterThan(BACK_Y);
    expect(clampPlacement(-50, 0).x).toBeGreaterThan(0);
    expect(clampPlacement(9999, 9999).y).toBeLessThanOrEqual(WORLD_H);
  });
});

describe('seeking', () => {
  it('hits near the item centre only', () => {
    const p = { x: 100, y: 300 };
    const c = itemCenter(p);
    expect(isHit(p, c)).toBe(true);
    expect(isHit(p, { x: c.x + HIT_RADIUS - 1, y: c.y })).toBe(true);
    expect(isHit(p, { x: c.x + HIT_RADIUS + 5, y: c.y })).toBe(false);
  });
});

describe('turns and points', () => {
  it('everyone hides once a round for the next player', () => {
    expect([0, 1, 2].map((k) => turnPlayers(k, 3))).toEqual([
      { hider: 0, seeker: 1 },
      { hider: 1, seeker: 2 },
      { hider: 2, seeker: 0 },
    ]);
    expect(turnPlayers(3, 2)).toEqual({ hider: 1, seeker: 0 });
  });

  it('rewards fast seekers and sneaky hiders', () => {
    expect(turnPoints(true, 4000, 30000)).toEqual({ seeker: 36, hider: 4 });
    expect(turnPoints(true, 29500, 30000)).toEqual({ seeker: 11, hider: 29 });
    expect(turnPoints(false, 30000, 30000)).toEqual({ seeker: 0, hider: 40 });
  });

  it('ranks the highest total first', () => {
    const r = buildResult({ a: 10, b: 30 }, 1, 2);
    expect(r.rankings[0]!.playerId).toBe('b');
  });
});
