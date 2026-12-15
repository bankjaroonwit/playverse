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
];

/** Which holes each course length plays. */
export const COURSES: Record<string, readonly number[]> = {
  '3': [0, 5, 8],
  '6': [0, 1, 3, 5, 6, 8],
  '9': [0, 1, 2, 3, 4, 5, 6, 7, 8],
};
