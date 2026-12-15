/**
 * The courses. The field is 100 × 160 units (portrait). Each hole is a closed outline
 * plus whatever sits on it. `spots` are open points (clear of walls, water and the tee)
 * where troublemakers may appear: spots[0] takes the spinner, spots[1] and spots[2] the
 * two ends of a portal.
 */
export type Pt = readonly [number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Hole {
  par: number;
  shape: readonly Pt[];
  /** Solid blocks inside the course (closed outlines). */
  islands?: readonly (readonly Pt[])[];
  /** Extra straight walls: x1, y1, x2, y2. */
  walls?: readonly (readonly [number, number, number, number])[];
  water?: readonly Rect[];
  sand?: readonly Rect[];
  /** Speed pads pushing along (dx, dy). */
  boosts?: readonly (Rect & { dx: number; dy: number })[];
  bumpers?: readonly { x: number; y: number; r: number }[];
  windmill?: { x: number; y: number; len: number; speed: number };
  tee: Pt;
  cup: Pt;
  spots: readonly [Pt, Pt, Pt];
}

const rect = (x1: number, y1: number, x2: number, y2: number): Pt[] => [
  [x1, y1],
  [x2, y1],
  [x2, y2],
  [x1, y2],
];

export const HOLES: readonly Hole[] = [
  // 1. Straight warm-up.
  {
    par: 2,
    shape: rect(25, 10, 75, 150),
    tee: [50, 136],
    cup: [50, 28],
    spots: [
      [50, 82],
      [36, 58],
      [64, 106],
    ],
  },
  // 2. Dog-leg right.
  {
    par: 3,
    shape: [
      [10, 150],
      [48, 150],
      [48, 58],
      [90, 58],
      [90, 10],
      [10, 10],
    ],
    tee: [29, 138],
    cup: [74, 32],
    spots: [
      [29, 96],
      [28, 30],
      [56, 36],
    ],
  },
  // 3. Pinball bumpers.
  {
    par: 3,
    shape: rect(10, 10, 90, 150),
    bumpers: [
      { x: 35, y: 86, r: 5 },
      { x: 65, y: 86, r: 5 },
      { x: 50, y: 62, r: 5 },
      { x: 50, y: 110, r: 5 },
      { x: 26, y: 46, r: 5 },
      { x: 74, y: 46, r: 5 },
    ],
    tee: [50, 140],
    cup: [50, 26],
    spots: [
      [24, 122],
      [76, 122],
      [24, 70],
    ],
  },
  // 4. Pond: go round it on the right.
  {
    par: 3,
    shape: rect(10, 10, 90, 150),
    water: [{ x: 10, y: 68, w: 58, h: 22 }],
    tee: [30, 138],
    cup: [30, 26],
    spots: [
      [50, 116],
      [79, 40],
      [20, 110],
    ],
  },
  // 5. Zig-zag with a bunker by the cup.
  {
    par: 4,
    shape: rect(10, 10, 90, 150),
    walls: [
      [10, 108, 64, 108],
      [36, 62, 90, 62],
    ],
    sand: [{ x: 40, y: 14, w: 16, h: 30 }],
    tee: [24, 138],
    cup: [72, 30],
    spots: [
      [50, 85],
      [78, 128],
      [20, 36],
    ],
  },
  // 6. Windmill.
  {
    par: 3,
    shape: rect(25, 10, 75, 150),
    windmill: { x: 50, y: 80, len: 20, speed: 1.5 },
    tee: [50, 138],
    cup: [50, 24],
    spots: [
      [40, 116],
      [62, 46],
      [38, 46],
    ],
  },
  // 7. Speed pad up the right side.
  {
    par: 3,
    shape: rect(10, 10, 90, 150),
    walls: [[10, 96, 68, 96]],
    boosts: [{ x: 70, y: 100, w: 20, h: 42, dx: 0, dy: -1 }],
    tee: [24, 136],
    cup: [24, 26],
    spots: [
      [42, 124],
      [50, 60],
      [78, 40],
    ],
  },
  // 8. Diamond round a block.
  {
    par: 3,
    shape: [
      [50, 8],
      [92, 80],
      [50, 152],
      [8, 80],
    ],
    islands: [rect(40, 70, 60, 90)],
    tee: [50, 138],
    cup: [50, 24],
    spots: [
      [50, 112],
      [26, 80],
      [74, 80],
    ],
  },
  // 9. Finale: bridge over the water, windmill, bumpers by the cup.
  {
    par: 4,
    shape: rect(10, 10, 90, 150),
    water: [
      { x: 10, y: 94, w: 32, h: 14 },
      { x: 58, y: 94, w: 32, h: 14 },
    ],
    sand: [{ x: 10, y: 118, w: 22, h: 32 }],
    windmill: { x: 50, y: 62, len: 15, speed: -1.8 },
    bumpers: [
      { x: 32, y: 34, r: 5 },
      { x: 68, y: 34, r: 5 },
    ],
    tee: [75, 138],
    cup: [50, 22],
    spots: [
      [50, 128],
      [24, 70],
      [76, 70],
    ],
  },
  // 10. S-bend.
  {
    par: 3,
    shape: [
      [10, 150],
      [60, 150],
      [60, 100],
      [90, 100],
      [90, 10],
      [40, 10],
      [40, 60],
      [10, 60],
    ],
    sand: [{ x: 62, y: 64, w: 24, h: 12 }],
    tee: [35, 138],
    cup: [65, 26],
    spots: [
      [50, 82],
      [24, 82],
      [76, 44],
    ],
  },
  // 11. Island green: one narrow bridge over the moat.
  {
    par: 3,
    shape: rect(10, 10, 90, 150),
    water: [
      { x: 10, y: 40, w: 54, h: 12 },
      { x: 76, y: 40, w: 14, h: 12 },
    ],
    bumpers: [
      { x: 34, y: 92, r: 5 },
      { x: 66, y: 92, r: 5 },
    ],
    tee: [30, 140],
    cup: [42, 24],
    spots: [
      [50, 70],
      [24, 122],
      [80, 70],
    ],
  },
  // 12. Funnel with a bumper in the throat.
  {
    par: 2,
    shape: [
      [10, 150],
      [90, 150],
      [62, 16],
      [38, 16],
    ],
    bumpers: [{ x: 50, y: 70, r: 5 }],
    tee: [50, 140],
    cup: [50, 30],
    spots: [
      [50, 104],
      [30, 126],
      [70, 126],
    ],
  },
  // 13. Bank shots off two slanted walls.
  {
    par: 4,
    shape: rect(10, 10, 90, 150),
    walls: [
      [10, 100, 60, 80],
      [90, 60, 40, 40],
    ],
    tee: [24, 140],
    cup: [76, 24],
    spots: [
      [75, 112],
      [30, 66],
      [72, 74],
    ],
  },
  // 14. Speed ramp through a gate, bunkers by the cup.
  {
    par: 3,
    shape: rect(10, 10, 90, 150),
    walls: [
      [10, 70, 40, 70],
      [60, 70, 90, 70],
    ],
    boosts: [{ x: 40, y: 96, w: 20, h: 30, dx: 0, dy: -1 }],
    sand: [
      { x: 10, y: 14, w: 26, h: 30 },
      { x: 64, y: 14, w: 26, h: 30 },
    ],
    tee: [50, 140],
    cup: [50, 26],
    spots: [
      [50, 54],
      [24, 110],
      [76, 110],
    ],
  },
  // 15. Pinball zig-zag.
  {
    par: 4,
    shape: rect(10, 10, 90, 150),
    walls: [
      [10, 116, 66, 116],
      [34, 76, 90, 76],
      [10, 40, 62, 40],
    ],
    bumpers: [
      { x: 78, y: 98, r: 4 },
      { x: 22, y: 58, r: 4 },
    ],
    tee: [24, 138],
    cup: [80, 24],
    spots: [
      [50, 96],
      [50, 58],
      [78, 132],
    ],
  },
  // 16. Moat round a block.
  {
    par: 3,
    shape: rect(10, 10, 90, 150),
    islands: [rect(36, 60, 64, 92)],
    water: [
      { x: 10, y: 66, w: 14, h: 20 },
      { x: 76, y: 66, w: 14, h: 20 },
    ],
    tee: [50, 140],
    cup: [50, 24],
    spots: [
      [50, 114],
      [28, 40],
      [72, 40],
    ],
  },
  // 17. Hourglass: squeeze through the neck.
  {
    par: 3,
    shape: [
      [10, 150],
      [90, 150],
      [90, 120],
      [58, 80],
      [90, 40],
      [90, 10],
      [10, 10],
      [10, 40],
      [42, 80],
      [10, 120],
    ],
    bumpers: [{ x: 50, y: 44, r: 4 }],
    tee: [50, 140],
    cup: [50, 22],
    spots: [
      [50, 108],
      [24, 24],
      [76, 24],
    ],
  },
  // 18. Grand finale: speed pad, pond and windmill gauntlet, bumpers guarding the cup.
  {
    par: 4,
    shape: rect(10, 10, 90, 150),
    walls: [[10, 112, 62, 112]],
    boosts: [{ x: 66, y: 116, w: 22, h: 26, dx: 0, dy: -1 }],
    water: [
      { x: 10, y: 80, w: 22, h: 14 },
      { x: 68, y: 80, w: 22, h: 14 },
    ],
    windmill: { x: 50, y: 66, len: 14, speed: 2 },
    bumpers: [
      { x: 32, y: 40, r: 4 },
      { x: 68, y: 40, r: 4 },
    ],
    sand: [{ x: 36, y: 12, w: 28, h: 10 }],
    tee: [24, 138],
    cup: [50, 30],
    spots: [
      [44, 130],
      [20, 60],
      [80, 60],
    ],
  },
];

/** How many holes a game can have (the setting's options). */
export const COURSE_LENGTHS = ['6', '9', '18', '3'] as const;

/**
 * The holes one game plays: a seeded random pick of that many, in course order
 * (so it gets harder as it goes). 18 plays every hole.
 */
export function pickCourse(rng: { range(a: number, b: number): number }, length: string): number[] {
  const n = Math.max(1, Math.min(HOLES.length, Number(length) || 6));
  const all = HOLES.map((_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng.range(0, i + 1)));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all.slice(0, n).sort((a, b) => HOLES[a]!.par - HOLES[b]!.par || a - b);
}
