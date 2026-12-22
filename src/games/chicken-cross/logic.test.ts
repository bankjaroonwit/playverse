import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  BITE_S,
  Bot,
  COLS,
  DOWN_S,
  HOP_S,
  Race,
  ROWS,
  START,
  VEHICLE,
  deadly,
  makeLanes,
  moverX,
  trainSpan,
  type Ev,
  type Lane,
  type Mods,
} from './logic';

const OFF: Mods = { rain: false, dark: false, dog: false, corn: false };
const grass = (): Lane[] => [
  { kind: 'goal' },
  ...Array.from({ length: ROWS - 2 }, (): Lane => ({ kind: 'grass' })),
  { kind: 'start' },
];
const types = (evs: Ev[]) => evs.map((e) => e.type);
const run = (r: Race, s: number) => {
  const evs: Ev[] = [];
  for (let k = 0; k < s; k += 1 / 60) evs.push(...r.step(1 / 60));
  return evs;
};

describe('chicken cross: streets', () => {
  it('always have a railway, places to rest, and gaps wide enough to cross', () => {
    for (const traffic of ['chill', 'normal', 'crazy'] as const)
      for (let seed = 1; seed <= 80; seed++) {
        const lanes = makeLanes(createRng(seed), traffic);
        expect(lanes).toHaveLength(ROWS);
        expect(lanes[0]!.kind).toBe('goal');
        expect(lanes[START]!.kind).toBe('start');
        expect(lanes.filter((l) => l.kind === 'rail')).toHaveLength(1);
        expect(lanes.filter((l) => l.kind === 'grass')).toHaveLength(2);
        for (const l of lanes) {
          if (l.kind !== 'road') continue;
          // In any 12 s there's a window of at least 0.7 s in the middle of the road.
          let best = 0;
          let free = 0;
          for (let t = 0; t < 12; t += 0.02) {
            free = deadly(l, COLS / 2, t) ? 0 : free + 0.02;
            best = Math.max(best, free);
          }
          expect(best, `${l.type} ${traffic} seed ${seed}`).toBeGreaterThan(0.7);
          // Vehicles in a lane never overlap.
          const xs = l.movers.map((m) => moverX(l, m, 3)).sort((a, b) => a - b);
          for (let i = 1; i < xs.length; i++)
            expect(xs[i]! - xs[i - 1]!).toBeGreaterThan(VEHICLE[l.type].len);
        }
      }
  });

  it('the train warns first, then sweeps the whole row', () => {
    const l = { dir: -1 as const, period: 7, phase: 0 };
    expect(trainSpan(l, 1)).toBeNull();
    const hit = [0.5, 4.5, 8.5].map((x) => {
      for (let t = 1.4; t < 3; t += 0.01) if (deadly({ kind: 'rail', ...l }, x, t)) return true;
      return false;
    });
    expect(hit).toEqual([true, true, true]);
    expect(trainSpan(l, 3)).toBeNull();
  });
});

describe('chicken cross: the race', () => {
  it('one tap is one row, and the first to the top wins', () => {
    const r = new Race(createRng(1), grass(), 2, OFF);
    for (let i = 0; i < START; i++) {
      expect(r.hens[0]!.row).toBe(START - i);
      r.press(0);
      expect(r.press(0)).toEqual([]); // too soon
      r.step(HOP_S + 0.01);
    }
    expect(r.winner).toBe(0);
    expect(r.press(1)).toEqual([]);
  });

  it('getting hit sends a chicken back to its own spot', () => {
    const lanes = grass();
    lanes[START - 1] = { kind: 'road', type: 'car', dir: 1, v: 3, loop: 15, movers: [{ base: 3, hue: 0 }] };
    const r = new Race(createRng(1), lanes, 2, OFF);
    r.press(0);
    const evs = run(r, 3);
    expect(evs.find((e) => e.type === 'fall')).toMatchObject({ i: 0, how: 'car', row: START - 1 });
    expect(r.hens[0]).toMatchObject({ row: START, x: r.hens[0]!.home, down: 0 });
    expect(DOWN_S).toBeLessThan(3);
  });

  it('boats carry chickens; missing the boat means a swim', () => {
    const canal: Lane = { kind: 'canal', dir: 1, v: 1, loop: 15, movers: [{ base: 6, hue: 0 }] };
    const lanes = grass();
    lanes[START - 1] = canal;
    const r = new Race(createRng(1), lanes, 2, OFF); // homes at 3 and 6; the boat is at 3
    r.press(0);
    r.press(1);
    const evs = run(r, 0.5);
    expect(evs).toEqual([{ type: 'fall', i: 1, how: 'water', x: 6, row: START - 1 }]);
    expect(r.hens[0]!.x).toBeGreaterThan(3.2);
  });

  it('landing on another chicken shoves it back a row', () => {
    const r = new Race(createRng(1), grass(), 2, OFF);
    r.hens[1]!.x = r.hens[0]!.x;
    r.hens[1]!.row = START - 1;
    expect(r.press(0)).toContainEqual({ type: 'bump', i: 1, by: 0 });
    expect(r.hens[1]!.row).toBe(START);
  });

  it('modifiers: slipping, the dog, and corn', () => {
    const wet = new Race(createRng(2), grass(), 1, { ...OFF, rain: true });
    let slips = 0;
    let hops = 0;
    while (wet.winner === null) {
      if (types(wet.press(0)).includes('hop')) hops++;
      slips += types(run(wet, 0.3)).filter((x) => x === 'slip').length;
    }
    expect(slips + hops).toBe(START);

    const dog = new Race(createRng(1), grass(), 1, { ...OFF, dog: true });
    expect(run(dog, BITE_S + 1)).toEqual([]); // the start is safe
    dog.press(0);
    expect(types(run(dog, BITE_S + 0.2))).toEqual(['bark', 'fall']);

    const corn = new Race(createRng(1), grass(), 1, OFF);
    corn.corns = [{ id: 1, row: START - 1, x: corn.hens[0]!.x }];
    corn.press(0);
    expect(run(corn, 0.4)).toEqual([]);
    expect(types(run(corn, 0.4))).toEqual(['corn']);
  });

  it('computer chickens get across every street, in a reasonable time', () => {
    const times: number[] = [];
    for (const traffic of ['chill', 'normal', 'crazy'] as const)
      for (let seed = 1; seed <= 25; seed++) {
        const rng = createRng(seed);
        const r = new Race(rng, makeLanes(rng, traffic), 3, { ...OFF, corn: true, dog: true });
        const bots = [0, 1, 2].map(() => new Bot(rng, 1));
        while (r.winner === null && r.t < 120) {
          bots.forEach((b, i) => b.think(r, i, 1 / 60) && r.press(i));
          r.step(1 / 60);
        }
        expect(r.winner, `${traffic} seed ${seed}`).not.toBeNull();
        times.push(r.t);
      }
    times.sort((a, b) => a - b);
    const mid = times[Math.floor(times.length / 2)]!;
    expect(mid).toBeGreaterThan(5);
    expect(mid).toBeLessThan(30);
  });
});
