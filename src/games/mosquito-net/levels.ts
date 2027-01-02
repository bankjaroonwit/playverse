import { SOLUTIONS } from './solutions';

/** [x, y] with y up; the picture is 10 wide and the ground is usually at y = 2. */
export type Pt = [number, number];
type Rect = [x0: number, y0: number, x1: number, y1: number];

export interface Level {
  cat: Pt;
  /** Where mosquitoes come from. */
  jars: Pt[];
  bugs: number;
  solids: Rect[];
  /** Ground with sloping sides: corners anticlockwise. */
  slopes?: Pt[][];
  spikes?: Rect[];
  water?: Rect[];
  /** Centre, and size if not 0.9. */
  crates?: [x: number, y: number, size?: number][];
  /** Centre and length. */
  planks?: [x: number, y: number, len: number][];
  durians?: Pt[];
}

const G: Rect = [0, 0, 10, 2];
/** Ground with a gap between x0 and x1. */
const gap = (x0: number, x1: number, y = 2): Rect[] => [
  [0, 0, x0, y],
  [x1, 0, 10, y],
];

export const TIERS = ['easy', 'normal', 'hard'] as const;
export type Tier = (typeof TIERS)[number];

export const LEVELS: Record<Tier, Level[]> = {
  easy: [
    { cat: [5, 2.5], jars: [[1, 7.5]], bugs: 6, solids: [G] },
    {
      cat: [5, 2.5],
      jars: [
        [1, 6],
        [9, 6],
      ],
      bugs: 8,
      solids: [G],
    },
    { cat: [5, 4], jars: [[9, 7.5]], bugs: 7, solids: [G, [4, 2, 6, 3.5]] },
    { cat: [5, 1.5], jars: [[2, 7.5]], bugs: 7, solids: [...gap(3.7, 6.3, 3.4), [3.7, 0, 6.3, 1]] },
    { cat: [1.1, 2.5], jars: [[8.5, 7]], bugs: 7, solids: [G, [2.9, 2, 3.5, 2.8]] },
    { cat: [5, 4.6], jars: [[8.8, 7.8]], bugs: 7, solids: [G] },
    { cat: [6, 3.6], jars: [[1.2, 7.2]], bugs: 7, solids: [G, [4.6, 2, 10, 3.1], [7.4, 3.1, 10, 4.4]] },
    {
      cat: [5, 2.5],
      jars: [
        [1, 4.6],
        [9, 4.6],
      ],
      bugs: 8,
      solids: [G, [3.4, 4.1, 6.6, 4.5]],
    },
  ],
  normal: [
    { cat: [5, 4], jars: [[1.2, 7.5]], bugs: 7, solids: gap(3.4, 6.6, 2.6), water: [[3.4, 0, 6.6, 1.4]] },
    {
      cat: [2.6, 2.5],
      jars: [[1.2, 7.4]],
      bugs: 7,
      solids: [[0, 0, 10, 2]],
      slopes: [
        [
          [4.6, 2],
          [10, 2],
          [10, 5.6],
        ],
      ],
      durians: [[9.1, 6]],
    },
    {
      cat: [5, 4.2],
      jars: [[8.8, 7.5]],
      bugs: 7,
      solids: [...gap(3.3, 6.7, 3), [3.3, 0, 6.7, 0.4]],
      spikes: [[3.3, 0.4, 6.7, 1.1]],
    },
    { cat: [5, 2.5], jars: [[1, 5.5]], bugs: 7, solids: [G], durians: [[5, 7.6]] },
    {
      cat: [5, 5],
      jars: [
        [5, 1.2],
        [9, 7.6],
      ],
      bugs: 9,
      solids: [...gap(3.4, 6.6, 2.4), [3.4, 0, 6.6, 0.5]],
      crates: [
        [2.7, 2.85],
        [2.7, 3.75],
        [7.3, 2.85],
        [7.3, 3.75],
      ],
      planks: [[5, 4.4, 5]],
    },
    {
      cat: [7.6, 2.5],
      jars: [
        [1, 7.5],
        [5, 8.3],
      ],
      bugs: 9,
      solids: [G],
      crates: [
        [5.6, 2.45],
        [5.6, 3.35],
        [5.6, 4.25],
      ],
    },
    {
      cat: [5, 4.4],
      jars: [
        [1, 7.4],
        [9, 7.4],
      ],
      bugs: 9,
      solids: [[4, 0, 6, 3.9]],
      water: [
        [0, 0, 4, 1.2],
        [6, 0, 10, 1.2],
      ],
    },
    {
      cat: [3.2, 4.3],
      jars: [
        [9, 7.4],
        [1, 3],
      ],
      bugs: 9,
      solids: [G, [4.5, 2, 5.5, 3.4]],
      planks: [[5, 3.6, 5.4]],
      crates: [[6.9, 4.2, 1]],
    },
  ],
  hard: [
    {
      cat: [5.2, 4.2],
      jars: [[8.8, 7.2]],
      bugs: 7,
      solids: [
        [0, 0, 3.4, 3],
        [7.4, 0, 10, 2.2],
      ],
      water: [[3.4, 0, 7.4, 1]],
    },
    {
      cat: [5, 2.5],
      jars: [[5, 8]],
      bugs: 7,
      solids: [[0, 0, 10, 2]],
      slopes: [
        [
          [0, 2],
          [3.3, 2],
          [0, 5.2],
        ],
        [
          [6.7, 2],
          [10, 2],
          [10, 5.2],
        ],
      ],
      durians: [
        [0.8, 5.5],
        [9.2, 5.5],
      ],
    },
    {
      cat: [5, 5.4],
      jars: [
        [5, 1.4],
        [1, 8],
      ],
      bugs: 9,
      solids: [
        [2.2, 0, 3.2, 4],
        [6.8, 0, 7.8, 4],
        [3.2, 0, 6.8, 0.3],
      ],
      spikes: [
        [3.2, 0.3, 6.8, 0.9],
        [0, 0, 2.2, 0.9],
        [7.8, 0, 10, 0.9],
      ],
    },
    {
      cat: [2.4, 2.5],
      jars: [
        [7.6, 2.6],
        [5, 5.2],
      ],
      bugs: 9,
      solids: [G, [0, 6, 10, 6.5]],
    },
    {
      cat: [3.4, 5.1],
      jars: [[8.8, 7.6]],
      bugs: 7,
      solids: [[7, 0, 10, 2.2]],
      slopes: [
        [
          [0, 0],
          [5.2, 0],
          [5.2, 2.6],
          [0, 5.6],
        ],
      ],
      water: [[5.2, 0, 7, 1.3]],
    },
    {
      cat: [5, 3.8],
      jars: [[1, 6.8]],
      bugs: 7,
      solids: gap(3.5, 6.5, 2.4),
      water: [[3.5, 0, 6.5, 1.2]],
      durians: [[5, 8]],
    },
    {
      cat: [5, 5],
      jars: [
        [1.5, 8.2],
        [8.5, 8.2],
      ],
      bugs: 9,
      solids: [
        [0, 0, 3.8, 4.4],
        [6.2, 0, 10, 4.4],
      ],
      water: [[3.8, 0, 6.2, 1.2]],
    },
    {
      cat: [5, 5.2],
      jars: [
        [1, 7.6],
        [9, 7.6],
        [1, 3.4],
      ],
      bugs: 10,
      solids: [G],
      crates: [
        [5, 2.45],
        [5, 3.35],
        [5, 4.25],
      ],
    },
  ],
};

/** A level ready to play: facing either way, with what its known solution says about ink. */
export interface Play extends Level {
  /** A stroke known to work. */
  solution: Pt[];
  /** Longest stroke for 3 and 2 stars, and the most the pen can draw. */
  ink: { three: number; two: number; most: number };
}

const flipRect = ([x0, y0, x1, y1]: Rect): Rect => [10 - x1, y0, 10 - x0, y1];
const flipPt = ([x, y]: Pt): Pt => [10 - x, y];

export function playOf(tier: Tier, n: number, flip: boolean, lessInk: boolean): Play {
  const l = LEVELS[tier][n]!;
  const { length, points } = SOLUTIONS[tier][n]!;
  const ink = {
    three: length * 1.25,
    two: length * 1.7,
    most: lessInk ? length * 1.3 : Math.max(9, length * 2.4),
  };
  if (!flip) return { ...l, solution: points, ink };
  return {
    cat: flipPt(l.cat),
    jars: l.jars.map(flipPt),
    bugs: l.bugs,
    solids: l.solids.map(flipRect),
    // Mirroring turns the corners clockwise: read them backwards.
    slopes: l.slopes?.map((s) => s.map(flipPt).reverse()),
    spikes: l.spikes?.map(flipRect),
    water: l.water?.map(flipRect),
    crates: l.crates?.map(([x, y, s]) => [10 - x, y, s]),
    planks: l.planks?.map(([x, y, w]) => [10 - x, y, w]),
    durians: l.durians?.map(flipPt),
    solution: points.map(flipPt),
    ink,
  };
}
