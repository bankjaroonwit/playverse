import type { SeededRng } from '@/core/services';
import { BALLS, DAMAGE_PER_RAW, type BallDef, type BallId } from './balls';

/**
 * Ball Clash battle simulation (pure apart from the seeded rng, unit-tested).
 *
 * Two balls sit still until both players have aimed; `launch` sends them off. They
 * keep a cruising speed, bounce off walls and off each other with momentum (mass
 * matters), and bumping deals damage (randomised a little, with the odd critical).
 * Each ball's ability runs on its own clock or on hits; some fire projectiles
 * (hooks, bolts, bubbles, mirror clones) or leave spore patches. A fight lasts at most
 * TIME_LIMIT_S seconds: then the ball with the bigger share of its HP left wins.
 *
 * Players can "cheer": a tap pushes their own ball towards the tap (with a cooldown).
 * The sim reports what happened as events for the screen to draw and play sounds.
 */
export const ARENA = { W: 100, H: 150 } as const;
/** When time runs out, the ball with more of its HP left wins. */
export const TIME_LIMIT_S = 75;
const STEP = 1 / 120;
const BUMP_COOLDOWN = 0.3;
/**
 * Damage numbers in this file are "raw"; what comes off the HP is raw × DMG_SCALE
 * (× the attacker's skill power for skill damage). An ordinary bump deals exactly 1;
 * skills that power up a bump add their raw bonus on top. BUMP_RAW is the base the
 * old bump-scaling skills (×2 and so on) measure their bonus against.
 */
const DMG_SCALE = DAMAGE_PER_RAW;
const BUMP_RAW = 5;
export const CHEER_COOLDOWN = 1.4;
const CHEER_PUSH = 25;
export const HATCH_S = 8;

/** What landed a hit, so the screen can show each ball's own hit effect. */
export type HitSrc =
  | 'bump'
  | 'blade'
  | 'hook'
  | 'bolt'
  | 'bubble'
  | 'clone'
  | 'boomerang'
  | 'laser'
  | 'meteor'
  | 'echo'
  | 'tree'
  | 'magic'
  | 'counter'
  | 'iai'
  | 'punch'
  | 'wave'
  | 'web'
  | 'ink'
  | 'stomp'
  | 'zap'
  | 'thorns'
  | 'shock'
  | 'slam'
  | 'blast'
  | 'hazard'
  | 'dice'
  | 'snipe'
  | 'quill'
  | 'tail'
  | 'cracker'
  | 'seed'
  | 'curse'
  | 'self';

export type GachaRoll = 'dash' | 'heal' | 'freeze' | 'bolt' | 'blast';

export interface Fighter {
  side: 0 | 1;
  def: BallDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  mass: number;
  speed: number;
  /** Bump strength multiplier (1 = a 1-damage bump). */
  power: number;
  /** Ability clock: seconds until the next use. */
  cd: number;
  heat: number;
  shell: number;
  healed: boolean;
  hideUntil: number;
  stored: number;
  dashUntil: number;
  stunUntil: number;
  chill: number;
  chillUntil: number;
  frozenUntil: number;
  trappedUntil: number;
  invulnUntil: number;
  slamUntil: number;
  slamDmg: number;
  bladeAngle: number;
  bladeSpin: number;
  bladeReadyAt: number;
  lives: number;
  hatched: boolean;
  gacha: GachaRoll | null;
  cheerReadyAt: number;
  dealt: number;
  /** Magnet: pulling or pushing the enemy. */
  polarity: 'pull' | 'push';
  /** Ghost: passes through everything until then. */
  phaseUntil: number;
  /** Ghost: the next bump after phasing hits double. */
  nextDouble: boolean;
  /** Bee venom: loses HP until then. */
  poisonUntil: number;
  /** Laser: beam firing until then, pointing at `laserAngle`. */
  laserUntil: number;
  laserAngle: number;
  /** Tornado: spinning fast until then. */
  spinUntil: number;
  /** Basketball: wall bounces stored for the next hit. */
  bounces: number;
  /** Pufferfish: puffed up until then. */
  puffUntil: number;
  /** Clock: HP a few seconds ago, sampled every half second (oldest first). */
  hpLog: number[];
  /** Mask: its one HP swap is used up. */
  masked: boolean;
  /** Raccoon: how many times it has stolen. */
  steals: number;
  /** Drum: beats stored for the next hit. */
  beats: number;
  /** Seer: sees the next attack coming and will dodge it. */
  foresight: boolean;
  /** Samurai: sword drawn back, waiting for the enemy to come close. */
  stance: boolean;
  /** Energy wave: charging until then, aimed at `waveAngle`. */
  chargeUntil: number;
  waveAngle: number;
  /** Barrier: up until then. */
  barrierUntil: number;
  /** Spider web: pinned to (webX, webY) until then. */
  webUntil: number;
  webX: number;
  webY: number;
  /** Octopus ink: cannot use its skill until then. */
  silenceUntil: number;
  /** Kangaroo: in the air until then, landing at (jumpX, jumpY). */
  jumpUntil: number;
  jumpX: number;
  jumpY: number;
  /** Arena mushroom: runs faster until then. */
  hasteUntil: number;
  /** Dice: the face it rolled for its next hit (0 = none). */
  face: number;
  /** Coin: how its latest flip landed. */
  coin: 'heads' | 'tails' | null;
  /** Sniper: aiming until then (the aim locks at aimLockAt), at (aimX, aimY). */
  aimUntil: number;
  aimLockAt: number;
  aimX: number;
  aimY: number;
  /** Hedgehog: when it can bristle again. */
  quillReadyAt: number;
  /** Snake: its body, newest point first (x, y, x, y, …), how many points long, and the bite cooldown. */
  trail: number[];
  segs: number;
  tailReadyAt: number;
  trailTick: number;
  /** Watermelon: it has burst. */
  split: boolean;
}

/** Sprout's trees: round obstacles every ball bounces off. */
export interface Tree {
  owner: 0 | 1;
  x: number;
  y: number;
  r: number;
  born: number;
  until: number;
  hitReadyAt: number;
}

/** Bell: a hit that rings again later. */
interface Echo {
  at: number;
  target: 0 | 1;
  raw: number;
}

export interface Meteor {
  owner: 0 | 1;
  x: number;
  y: number;
  /** When it lands. */
  at: number;
  /** When it was called. */
  from: number;
}

export interface Projectile {
  kind: 'hook' | 'bolt' | 'bubble' | 'clone' | 'boomerang' | 'web' | 'quill' | 'seed';
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  until: number;
  bounces: number;
  /** Boomerang: on its way back; which passes have already hit. */
  back?: boolean;
  hits?: number;
}

export interface Spore {
  x: number;
  y: number;
  r: number;
  born: number;
  until: number;
}

export type BattleEvent =
  | { kind: 'hit'; x: number; y: number; dmg: number; side: 0 | 1; big?: boolean; by?: BallId; src: HitSrc }
  | { kind: 'bump'; x: number; y: number; power: number }
  | { kind: 'crit'; x: number; y: number }
  | { kind: 'wall'; x: number; y: number; side: 0 | 1; power: number }
  | { kind: 'explode'; x: number; y: number; side: 0 | 1 }
  | { kind: 'heal'; x: number; y: number; amount: number; side: 0 | 1 }
  | { kind: 'shell-break'; x: number; y: number; side: 0 | 1 }
  | { kind: 'hide'; side: 0 | 1 }
  | { kind: 'shockwave'; x: number; y: number; side: 0 | 1; dmg: number }
  | { kind: 'dash'; side: 0 | 1 }
  | { kind: 'stun'; x: number; y: number; side: 0 | 1 }
  | { kind: 'freeze'; x: number; y: number; side: 0 | 1 }
  | { kind: 'math'; x: number; y: number; text: string; dmg: number }
  | { kind: 'cast'; side: 0 | 1; what: Projectile['kind'] }
  | { kind: 'yank'; x: number; y: number; side: 0 | 1 }
  | { kind: 'pop'; x: number; y: number; what: Projectile['kind'] }
  | { kind: 'trap'; x: number; y: number; side: 0 | 1 }
  | { kind: 'slam'; x: number; y: number; side: 0 | 1 }
  | { kind: 'blade'; x: number; y: number }
  | { kind: 'gacha'; side: 0 | 1; roll: GachaRoll }
  | { kind: 'hatch'; x: number; y: number; side: 0 | 1 }
  | { kind: 'revive'; x: number; y: number; side: 0 | 1; lives: number }
  | { kind: 'cheer'; x: number; y: number; side: 0 | 1 }
  | { kind: 'zap'; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'polarity'; side: 0 | 1; polarity: 'pull' | 'push' }
  | { kind: 'phase'; side: 0 | 1 }
  | { kind: 'fuse'; side: 0 | 1 }
  | { kind: 'poison'; x: number; y: number; side: 0 | 1 }
  | { kind: 'laser'; side: 0 | 1 }
  | { kind: 'spin'; side: 0 | 1 }
  | { kind: 'rewind'; x: number; y: number; side: 0 | 1; amount: number }
  | { kind: 'meteor-call'; x: number; y: number }
  | { kind: 'meteor'; x: number; y: number }
  | { kind: 'puff'; side: 0 | 1 }
  | { kind: 'swish'; x: number; y: number; side: 0 | 1; stacks: number }
  | { kind: 'mask'; x: number; y: number; side: 0 | 1 }
  | { kind: 'swap'; x1: number; y1: number; x2: number; y2: number; side: 0 | 1 }
  | { kind: 'backstab'; x: number; y: number }
  | { kind: 'steal'; x: number; y: number; side: 0 | 1; stacks: number }
  | { kind: 'echo'; x: number; y: number }
  | { kind: 'beat'; x: number; y: number; side: 0 | 1; beats: number }
  | { kind: 'grow'; x: number; y: number }
  | { kind: 'tree-hit'; x: number; y: number; side: 0 | 1 }
  | { kind: 'foresee'; side: 0 | 1 }
  | { kind: 'stance'; side: 0 | 1 }
  | { kind: 'iai'; x1: number; y1: number; x2: number; y2: number; side: 0 | 1 }
  | { kind: 'punch'; x1: number; y1: number; x2: number; y2: number; side: 0 | 1 }
  | { kind: 'charge'; side: 0 | 1 }
  | { kind: 'wave'; x: number; y: number; angle: number; side: 0 | 1; hit: boolean }
  | { kind: 'barrier'; side: 0 | 1 }
  | { kind: 'reflect'; x: number; y: number }
  | { kind: 'web'; x: number; y: number; side: 0 | 1 }
  | { kind: 'web-snap'; x: number; y: number; side: 0 | 1 }
  | { kind: 'ink'; x: number; y: number; side: 0 | 1 }
  | { kind: 'jump'; side: 0 | 1 }
  | { kind: 'stomp'; x: number; y: number; side: 0 | 1; hit: boolean }
  | { kind: 'dodge'; x: number; y: number; side: 0 | 1 }
  | { kind: 'dice'; side: 0 | 1; face: number }
  | { kind: 'dice-hit'; x: number; y: number; side: 0 | 1; face: number }
  | { kind: 'flip'; x: number; y: number; side: 0 | 1; heads: boolean }
  | { kind: 'aim'; side: 0 | 1 }
  | { kind: 'snipe'; x1: number; y1: number; x2: number; y2: number; side: 0 | 1; hit: boolean }
  | { kind: 'quills'; x: number; y: number; side: 0 | 1 }
  | { kind: 'tail-bite'; x: number; y: number; side: 0 | 1 }
  | { kind: 'cracker-drop'; x: number; y: number; side: 0 | 1 }
  | { kind: 'cracker'; x: number; y: number; hit: boolean }
  | { kind: 'split'; x: number; y: number; side: 0 | 1 }
  | { kind: 'shell-block'; x: number; y: number; side: 0 | 1 }
  | { kind: 'curse'; x: number; y: number; side: 0 | 1; dmg: number }
  | { kind: 'portal'; x1: number; y1: number; x2: number; y2: number; side: 0 | 1 }
  | { kind: 'timeup'; side: 0 | 1 }
  | { kind: 'hazard'; hazard: HazardKind; x: number; y: number }
  | { kind: 'hazard-end'; hazard: HazardKind }
  | { kind: 'strike-call'; x: number; y: number }
  | { kind: 'strike'; x: number; y: number; hit: boolean }
  | { kind: 'boon'; x: number; y: number; side: 0 | 1; boon: Boon }
  | { kind: 'ko'; side: 0 | 1; x: number; y: number };

const ABILITY_CD: Partial<Record<BallId, number>> = {
  turtle: 5,
  rocket: 3.5,
  hook: 3.5,
  mirror: 4,
  crossbow: 2.4,
  bubble: 4,
  mushroom: 1,
  gacha: 3.6,
  magnet: 4,
  lightning: 3.5,
  bomb: 5,
  ghost: 4,
  boomerang: 3,
  laser: 4,
  tornado: 3.5,
  clock: 6,
  meteor: 4,
  puffer: 4,
  magician: 5,
  drum: 2.2,
  sprout: 4,
  seer: 5,
  samurai: 5,
  rubber: 3.5,
  wave: 5.5,
  barrier: 4.5,
  spider: 5,
  octopus: 5,
  kangaroo: 4.5,
  dice: 3,
  sniper: 5,
  firecracker: 1,
  snail: 1,
  portal: 5,
};

/** Sniper: how long it aims (the aim locks this long before the shot), and how wide the shot is. */
export const AIM_S = 1.5;
const AIM_LOCK_S = 0.35;
/** Snake: body points at the start and at most; how far apart they are sampled. */
const SNAKE_START = 16;
const SNAKE_MAX = 36;
const TRAIL_TICK = 0.05;
/** Snake body thickness. */
export const SNAKE_BODY_R = 4.6;
/** Firecracker: fuse time and blast size. */
export const CRACKER_FUSE = 0.9;
export const CRACKER_R = 18;
/** Snail slime: size and how long it lasts. */
export const SLIME_R = 9;
const SLIME_S = 6;
/** Voodoo: the share of its pain the attacker feels too. */
const VOODOO_SHARE = 0.5;

export interface Cracker {
  owner: 0 | 1;
  x: number;
  y: number;
  /** Where it was thrown from. */
  fromX: number;
  fromY: number;
  /** When it was thrown, and when it pops. */
  from: number;
  at: number;
}

export interface Slime {
  x: number;
  y: number;
  born: number;
  until: number;
}

/** Kangaroo: how long a leap takes, and how wide the stomp is. */
export const JUMP_S = 0.8;
const STOMP_R = 20;
/** Spider: how far a pinned ball can stray from the web. */
export const WEB_LEASH = 14;

/** Energy wave: how long it charges, and how wide the wave is. */
export const WAVE_CHARGE = 1;
export const WAVE_HALF_WIDTH = 6;

/** Balls that would rather keep their distance: a sensible push moves them away. */
const KEEP_AWAY: ReadonlySet<BallId> = new Set([
  'crossbow',
  'laser',
  'mirror',
  'meteor',
  'boomerang',
  'bubble',
  'hook',
  'mushroom',
  'sprout',
]);

const MAX_BEATS = 4;
const MAX_STEALS = 5;
const SHARP: readonly HitSrc[] = ['blade', 'bolt', 'hook', 'thorns'];

function makeFighter(id: BallId, side: 0 | 1, rng: SeededRng): Fighter {
  const def = BALLS[id];
  return {
    side,
    def,
    x: ARENA.W / 2 + rng.range(-24, 24),
    y: side === 0 ? ARENA.H * 0.78 : ARENA.H * 0.22,
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    r: def.radius,
    mass: def.mass,
    speed: def.speed,
    power: 1,
    cd: (ABILITY_CD[id] ?? 0) * rng.range(0.6, 1),
    heat: 0,
    shell: id === 'coconut' ? 25 : 0,
    healed: false,
    hideUntil: 0,
    stored: 0,
    dashUntil: 0,
    stunUntil: 0,
    chill: 0,
    chillUntil: 0,
    frozenUntil: 0,
    trappedUntil: 0,
    invulnUntil: 0,
    slamUntil: 0,
    slamDmg: 0,
    bladeAngle: rng.range(0, Math.PI * 2),
    bladeSpin: 4,
    bladeReadyAt: 0,
    lives: id === 'cat' ? 1 : 0,
    hatched: false,
    gacha: null,
    cheerReadyAt: 0,
    dealt: 0,
    polarity: 'pull',
    phaseUntil: 0,
    nextDouble: false,
    poisonUntil: 0,
    laserUntil: 0,
    laserAngle: 0,
    spinUntil: 0,
    bounces: 0,
    puffUntil: 0,
    hpLog: [],
    masked: false,
    steals: 0,
    beats: 0,
    foresight: false,
    stance: false,
    chargeUntil: 0,
    waveAngle: 0,
    barrierUntil: 0,
    webUntil: 0,
    webX: 0,
    webY: 0,
    silenceUntil: 0,
    jumpUntil: 0,
    jumpX: 0,
    jumpY: 0,
    hasteUntil: 0,
    face: 0,
    coin: null,
    aimUntil: 0,
    aimLockAt: 0,
    aimX: 0,
    aimY: 0,
    quillReadyAt: 0,
    trail: [],
    segs: SNAKE_START,
    tailReadyAt: 0,
    trailTick: 0,
    split: false,
  };
}

/** How far things reach out from a ball, in multiples of its radius (the art draws them this long). */
export const REACH = { blade: 2.7, thorn: 1.7, puffSpike: 1.35 } as const;

/** Distance from a point to the segment a–b. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}

/** A dagger ball's three blades, each from its base by the ball to its tip. */
export function bladeSegments(f: Fighter): { x1: number; y1: number; x2: number; y2: number }[] {
  return [0, 1, 2].map((i) => {
    const a = f.bladeAngle + (i * Math.PI * 2) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return {
      x1: f.x + c * f.r * 0.9,
      y1: f.y + s * f.r * 0.9,
      x2: f.x + c * f.r * REACH.blade,
      y2: f.y + s * f.r * REACH.blade,
    };
  });
}

/**
 * Arena troublemakers (the game's "ตัวป่วน" modifiers). The ones picked before the game
 * take turns: one at a time for HAZARD_S seconds, with a short gap, and none once the
 * clock is about to run out.
 */
export type HazardKind = 'vortex' | 'lightning' | 'ice' | 'mushroom';
export const HAZARD_KINDS: readonly HazardKind[] = ['vortex', 'lightning', 'ice', 'mushroom'];
export const HAZARD_S = 5;
const HAZARD_FIRST_S = 6;
/** Vortex: how far it pulls, and how hard at its heart. */
export const VORTEX_R = 46;
const VORTEX_PULL = 110;
/** Lightning: strike size, warning time, and the gap between strikes. */
export const STRIKE_R = 13;
export const STRIKE_WARN = 1.1;
const STRIKE_EVERY = 1.5;
const STRIKE_RAW = 7;
/** Ice: how quickly a ball eases back to its cruising speed (normally 1.4). */
const ICE_GRIP = 0.12;
/** Mushroom: what touching it gives. */
export type Boon = 'heal' | 'haste' | 'shield';
const BOONS: readonly Boon[] = ['heal', 'haste', 'shield'];
export const MUSHROOM_R = 4;

export interface Strike {
  x: number;
  y: number;
  /** When it lands. */
  at: number;
  /** When it was called. */
  from: number;
}

export class Battle {
  readonly f: [Fighter, Fighter];
  shots: Projectile[] = [];
  spores: Spore[] = [];
  meteors: Meteor[] = [];
  trees: Tree[] = [];
  crackers: Cracker[] = [];
  slimes: Slime[] = [];
  private echoes: Echo[] = [];
  /** Velocities just before the latest bump (for the shark's from-behind check). */
  private preVel: [[number, number], [number, number]] = [
    [0, 0],
    [0, 0],
  ];
  /** How hard the latest bump was (for the balloon). */
  private bumpRel = 0;
  private logTick = 0;
  t = 0;
  launched = false;
  winner: 0 | 1 | null = null;
  private bumpReadyAt = 0;
  private acc = 0;
  private events: BattleEvent[] = [];
  /** The arena troublemaker that is on now, if any. */
  hazard: { kind: HazardKind; x: number; y: number; from: number; until: number } | null = null;
  strikes: Strike[] = [];
  /** Mushroom: where it sits, while nobody has eaten it. */
  mushroom: { x: number; y: number } | null = null;
  private nextHazardAt = HAZARD_FIRST_S;
  private lastHazard: HazardKind | null = null;
  private nextStrikeAt = 0;
  private strikeTarget: 0 | 1 = 0;

  constructor(
    a: BallId,
    b: BallId,
    private readonly rng: SeededRng,
    /** Arena troublemakers picked for this game (none by default). */
    readonly hazards: readonly HazardKind[] = [],
  ) {
    this.f = [makeFighter(a, 0, rng), makeFighter(b, 1, rng)];
  }

  get over() {
    return this.winner !== null;
  }

  /** A sensible aim for the computer: at the enemy, a little off. */
  autoAim(side: 0 | 1): number {
    const me = this.f[side];
    const foe = this.f[side === 0 ? 1 : 0];
    return Math.atan2(foe.y - me.y, foe.x - me.x) + this.rng.range(-0.5, 0.5);
  }

  /** Send both balls off at their aimed angles (radians). */
  launch(a0: number, a1: number) {
    if (this.launched) return;
    this.launched = true;
    for (const [f, a] of [
      [this.f[0], a0],
      [this.f[1], a1],
    ] as const) {
      f.vx = Math.cos(a) * f.speed * 1.4;
      f.vy = Math.sin(a) * f.speed * 1.4;
    }
  }

  /** Events since the last call. */
  drain(): BattleEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Where a sensible push goes for this side: at the enemy, or away from it for keep-away balls. */
  cheerPoint(side: 0 | 1): { x: number; y: number } {
    const me = this.f[side];
    const foe = this.foeOf(me);
    const jitter = () => this.rng.range(-12, 12);
    if (!KEEP_AWAY.has(me.def.id)) return { x: foe.x + jitter(), y: foe.y + jitter() };
    const { nx, ny } = this.dirTo(foe, me);
    return {
      x: Math.max(4, Math.min(ARENA.W - 4, me.x + nx * 30 + jitter())),
      y: Math.max(4, Math.min(ARENA.H - 4, me.y + ny * 30 + jitter())),
    };
  }

  /** Push your own ball towards an arena point (a cheer tap). Returns false while on cooldown. */
  cheer(side: 0 | 1, x: number, y: number): boolean {
    const me = this.f[side];
    if (!this.launched || this.over || this.t < me.cheerReadyAt || this.held(me)) return false;
    const dx = x - me.x;
    const dy = y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    me.vx += (dx / d) * CHEER_PUSH;
    me.vy += (dy / d) * CHEER_PUSH;
    me.cheerReadyAt = this.t + CHEER_COOLDOWN;
    this.events.push({ kind: 'cheer', x, y, side });
    if (me.def.id === 'drum') this.addBeat(me, 0.35);
    return true;
  }

  /** Advance by `ms` of game time in fixed steps. */
  update(ms: number) {
    if (!this.launched) return;
    this.acc += Math.min(0.1, ms / 1000);
    while (this.acc >= STEP && !this.over) {
      this.acc -= STEP;
      this.step(STEP);
    }
  }

  held(f: Fighter) {
    const t = this.t;
    return t < f.frozenUntil || t < f.stunUntil || t < f.hideUntil || t < f.trappedUntil || t < f.chargeUntil;
  }

  /** Shark: is its prey swimming away from it? */
  private fleeing(me: Fighter) {
    const foe = this.foeOf(me);
    const sp = Math.hypot(foe.vx, foe.vy);
    if (sp < 5) return false;
    const { nx, ny } = this.dirTo(me, foe);
    return (foe.vx * nx + foe.vy * ny) / sp > 0.2;
  }

  private foeOf(f: Fighter) {
    return this.f[f.side === 0 ? 1 : 0];
  }

  private step(dt: number) {
    this.t += dt;
    const [a, b] = this.f;
    for (const me of this.f) this.ability(me, this.foeOf(me), dt);
    for (const me of this.f) this.move(me, dt);
    this.bounceTrees();
    for (const me of this.f) this.leash(me);
    // Growing (hatching, puffing) or being pulled by a web never pushes a ball out of the arena.
    for (const me of this.f) {
      me.x = Math.max(me.r, Math.min(ARENA.W - me.r, me.x));
      me.y = Math.max(me.r, Math.min(ARENA.H - me.r, me.y));
    }
    this.moveShots(dt);
    this.collide(a, b);
    for (const me of this.f) this.blades(me, this.foeOf(me), dt);
    this.zones(dt);
    if (this.hazards.length) this.runHazards();
    this.landStrikes();
    this.landCrackers();
    this.landMeteors();
    this.ringEchoes();
    if ((this.logTick += dt) >= 0.5) {
      this.logTick = 0;
      for (const f of this.f) {
        if (f.def.id !== 'clock') continue;
        f.hpLog.push(f.hp);
        if (f.hpLog.length > 7) f.hpLog.shift();
      }
    }
    this.checkKo();
    if (!this.over && this.t >= TIME_LIMIT_S) this.timeUp();
  }

  private dirTo(from: { x: number; y: number }, to: { x: number; y: number }) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    return { nx: dx / d, ny: dy / d, d };
  }

  private shoot(me: Fighter, foe: Fighter, kind: Projectile['kind']) {
    const { nx, ny } = this.dirTo(me, foe);
    const speed =
      kind === 'bolt'
        ? 140
        : kind === 'hook' || kind === 'web'
          ? 125
          : kind === 'clone'
            ? 75
            : kind === 'boomerang'
              ? 95
              : 30;
    this.shots.push({
      kind,
      owner: me.side,
      x: me.x + nx * me.r,
      y: me.y + ny * me.r,
      vx: nx * speed,
      vy: ny * speed,
      r:
        kind === 'clone'
          ? me.r * 0.85
          : kind === 'bubble'
            ? 5
            : kind === 'boomerang'
              ? 3.5
              : kind === 'web'
                ? 2.5
                : 1.5,
      until: this.t + (kind === 'bubble' ? 6 : kind === 'clone' ? 4 : kind === 'boomerang' ? 3 : 1.4),
      bounces: kind === 'bolt' ? 1 : kind === 'clone' || kind === 'bubble' || kind === 'boomerang' ? 99 : 0,
      hits: 0,
    });
    this.events.push({ kind: 'cast', side: me.side, what: kind });
  }

  private ability(me: Fighter, foe: Fighter, dt: number) {
    const id = me.def.id;
    // Turtle comes out of its shell: blast back what it blocked.
    if (id === 'turtle' && me.hideUntil > 0 && this.t >= me.hideUntil) {
      me.hideUntil = 0;
      const { nx, ny, d } = this.dirTo(me, foe);
      const dmg = Math.min(34, Math.max(10, me.stored));
      if (d < 50) {
        this.damage(foe, dmg, me, { big: true, src: 'shock' });
        foe.vx += nx * 90;
        foe.vy += ny * 90;
        this.events.push({ kind: 'shockwave', x: me.x, y: me.y, side: me.side, dmg });
      } else {
        me.vx = nx * me.speed * 2;
        me.vy = ny * me.speed * 2;
        this.events.push({ kind: 'shockwave', x: me.x, y: me.y, side: me.side, dmg: 0 });
      }
      me.stored = 0;
    }
    // Egg hatches into a dinosaur if it survives long enough.
    if (id === 'egg' && !me.hatched && this.t >= HATCH_S) {
      me.hatched = true;
      me.r = 12.5;
      me.mass = 1.7;
      me.power = 1.8;
      me.speed *= 1.15;
      me.maxHp += 40;
      me.hp += 40;
      this.events.push({ kind: 'hatch', x: me.x, y: me.y, side: me.side });
    }
    // Black hole: constant pull, and a drain when close.
    if (id === 'blackhole' && !this.held(me)) {
      const { nx, ny, d } = this.dirTo(foe, me);
      if (d < 90) {
        const k = 110 * (1 - d / 90);
        foe.vx += nx * k * dt;
        foe.vy += ny * k * dt;
      }
      if (d < me.r + foe.r + 22 && this.t >= foe.invulnUntil && this.t >= foe.hideUntil) {
        const dmg = 5.2 * dt * DMG_SCALE * me.def.skill;
        foe.hp -= dmg;
        me.dealt += dmg;
      }
    }
    // Magnet: a field that pulls, or pushes the enemy into the walls.
    if (id === 'magnet' && !this.held(me)) {
      const { nx, ny, d } = this.dirTo(foe, me);
      if (d < 85) {
        const k = 95 * (1 - d / 85) * (me.polarity === 'pull' ? 1 : -1);
        foe.vx += nx * k * dt;
        foe.vy += ny * k * dt;
        if (me.polarity === 'push' && d < 45) {
          foe.slamUntil = this.t + 0.4;
          foe.slamDmg = 15;
        }
      }
    }
    // Laser: the beam tracks the enemy and burns while it touches.
    if (id === 'laser' && this.t < me.laserUntil) {
      const want = Math.atan2(foe.y - me.y, foe.x - me.x);
      let da = want - me.laserAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      me.laserAngle += Math.max(-1.6 * dt, Math.min(1.6 * dt, da));
      const ex = Math.cos(me.laserAngle);
      const ey = Math.sin(me.laserAngle);
      const along = (foe.x - me.x) * ex + (foe.y - me.y) * ey;
      const off = Math.abs((foe.x - me.x) * ey - (foe.y - me.y) * ex);
      if (
        along > 0 &&
        off < foe.r &&
        this.t >= foe.barrierUntil &&
        this.t >= foe.hideUntil &&
        this.t >= foe.phaseUntil &&
        this.t >= foe.invulnUntil
      ) {
        const dmg = 8 * dt * DMG_SCALE * me.def.skill;
        foe.hp -= dmg;
        me.dealt += dmg;
      }
    }
    // Pufferfish deflates.
    if (id === 'puffer' && me.puffUntil > 0 && this.t >= me.puffUntil) {
      me.puffUntil = 0;
      me.r = me.def.radius;
      me.mass = me.def.mass;
      me.power = 1;
      me.speed = me.def.speed;
    }
    // Mask: once, when nearly beaten (or behind as time runs out), trade HP shares with the enemy.
    if (id === 'mask' && !me.masked && me.hp > 0 && (me.hp < me.maxHp * 0.2 || TIME_LIMIT_S - this.t < 4)) {
      const mine = me.hp / me.maxHp;
      const theirs = foe.hp / foe.maxHp;
      if (theirs > mine) {
        me.masked = true;
        // Nearly beaten it gets back at most 35%; at the buzzer it is a straight swap.
        me.hp = Math.min(theirs, me.hp < me.maxHp * 0.2 ? 0.35 : 1) * me.maxHp;
        foe.hp = Math.max(1, mine * foe.maxHp);
        this.events.push({ kind: 'mask', x: me.x, y: me.y, side: me.side });
      }
    }
    // Shark: circles round to come at its prey from behind.
    if (id === 'shark' && !this.held(me) && this.t >= me.dashUntil) {
      const fs = Math.hypot(foe.vx, foe.vy) || 1;
      const tx = Math.max(me.r, Math.min(ARENA.W - me.r, foe.x - (foe.vx / fs) * 22));
      const ty = Math.max(me.r, Math.min(ARENA.H - me.r, foe.y - (foe.vy / fs) * 22));
      const close = Math.hypot(foe.x - me.x, foe.y - me.y) < 26 && this.fleeing(me);
      const want = close ? Math.atan2(foe.y - me.y, foe.x - me.x) : Math.atan2(ty - me.y, tx - me.x);
      const cur = Math.atan2(me.vy, me.vx);
      let da = want - cur;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const a = cur + Math.max(-2.2 * dt, Math.min(2.2 * dt, da));
      const sp = Math.hypot(me.vx, me.vy);
      me.vx = Math.cos(a) * sp;
      me.vy = Math.sin(a) * sp;
    }
    // Samurai: the moment the enemy steps into reach, one draw-and-cut.
    if (id === 'samurai' && me.stance && !this.held(me)) {
      const { nx, ny, d } = this.dirTo(me, foe);
      if (d < me.r + foe.r + 10) {
        me.stance = false;
        me.cd = ABILITY_CD.samurai!;
        const x1 = me.x;
        const y1 = me.y;
        // Dash through to the far side of the enemy.
        me.x = Math.max(me.r, Math.min(ARENA.W - me.r, foe.x + nx * (foe.r + me.r + 4)));
        me.y = Math.max(me.r, Math.min(ARENA.H - me.r, foe.y + ny * (foe.r + me.r + 4)));
        me.vx = nx * me.speed;
        me.vy = ny * me.speed;
        this.events.push({ kind: 'iai', x1, y1, x2: me.x, y2: me.y, side: me.side });
        this.damage(foe, 10, me, { big: true, src: 'iai' });
      }
    }
    // Energy wave: when the charge is done, fire along the locked angle.
    if (id === 'wave' && me.chargeUntil > 0 && this.t >= me.chargeUntil) {
      me.chargeUntil = 0;
      const ex = Math.cos(me.waveAngle);
      const ey = Math.sin(me.waveAngle);
      const along = (foe.x - me.x) * ex + (foe.y - me.y) * ey;
      const off = Math.abs((foe.x - me.x) * ey - (foe.y - me.y) * ex);
      const blocked = this.t < foe.barrierUntil;
      const hit = along > 0 && off < WAVE_HALF_WIDTH + foe.r && !blocked;
      this.events.push({ kind: 'wave', x: me.x, y: me.y, angle: me.waveAngle, side: me.side, hit });
      if (hit) {
        this.damage(foe, 20, me, { big: true, src: 'wave' });
        foe.vx += ex * 130;
        foe.vy += ey * 130;
        foe.dashUntil = 0;
      }
      // Recoil.
      me.vx = -ex * me.speed;
      me.vy = -ey * me.speed;
    }
    // Kangaroo lands: a stomp around the landing spot.
    if (id === 'kangaroo' && me.jumpUntil > 0 && this.t >= me.jumpUntil) {
      me.jumpUntil = 0;
      me.x = me.jumpX;
      me.y = me.jumpY;
      const { nx, ny, d } = this.dirTo(me, foe);
      const hit = d < STOMP_R + foe.r && this.t >= foe.barrierUntil;
      this.events.push({ kind: 'stomp', x: me.x, y: me.y, side: me.side, hit });
      if (hit) {
        this.damage(foe, 12, me, { big: true, src: 'stomp' });
        foe.vx += nx * 110;
        foe.vy += ny * 110;
        foe.dashUntil = 0;
      }
      const a = this.rng.range(0, Math.PI * 2);
      me.vx = Math.cos(a) * me.speed;
      me.vy = Math.sin(a) * me.speed;
    }
    // Spider web snaps when its time is up.
    if (id === 'spider' && foe.webUntil > 0 && this.t >= foe.webUntil) {
      foe.webUntil = 0;
      this.events.push({ kind: 'web-snap', x: foe.x, y: foe.y, side: foe.side });
      this.damage(foe, 8, me, { src: 'web' });
    }
    // Sniper: the sight follows the enemy, locks just before the shot, then fires.
    if (id === 'sniper' && me.aimUntil > 0) {
      if (this.t < me.aimLockAt) {
        me.aimX = foe.x;
        me.aimY = foe.y;
      }
      if (this.t >= me.aimUntil) this.snipe(me, foe);
    }
    // Snake: lay down its body as it goes, and bite whoever touches it.
    if (id === 'snake') this.slither(me, foe, dt);
    // Watermelon: once, when it drops below half, it bursts and sprays seeds.
    if (id === 'watermelon' && !me.split && me.hp > 0 && me.hp < me.maxHp * 0.5) {
      me.split = true;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + this.rng.range(-0.1, 0.1);
        this.shots.push({
          kind: 'seed',
          owner: me.side,
          x: me.x + Math.cos(a) * me.r,
          y: me.y + Math.sin(a) * me.r,
          vx: Math.cos(a) * 130,
          vy: Math.sin(a) * 130,
          r: 1.4,
          until: this.t + 1.2,
          bounces: 1,
          hits: 0,
        });
      }
      me.r = 9.5;
      me.mass = 1;
      me.speed *= 1.3;
      this.events.push({ kind: 'split', x: me.x, y: me.y, side: me.side });
    }
    // Slime: slowly grows back.
    if (id === 'slime' && me.hp > 0) me.hp = Math.min(me.maxHp, me.hp + 0.4 * dt);
    if (!(id in ABILITY_CD)) return;
    if (this.held(me) || me.hideUntil > 0 || this.t < me.silenceUntil) return;
    me.cd -= dt;
    if (me.cd > 0) return;
    me.cd = ABILITY_CD[id]!;
    const { nx, ny, d } = this.dirTo(me, foe);
    switch (id) {
      case 'turtle':
        me.hideUntil = this.t + 2;
        me.stored = 0;
        this.events.push({ kind: 'hide', side: me.side });
        break;
      case 'rocket':
        this.dash(me, nx, ny);
        break;
      case 'hook':
        this.shoot(me, foe, 'hook');
        break;
      case 'mirror':
        this.shoot(me, foe, 'clone');
        break;
      case 'crossbow':
        this.shoot(me, foe, 'bolt');
        break;
      case 'bubble':
        this.shoot(me, foe, 'bubble');
        break;
      case 'mushroom':
        this.spores.push({ x: me.x, y: me.y, r: 11, born: this.t, until: this.t + 7 });
        if (this.spores.length > 10) this.spores.shift();
        break;
      case 'magnet':
        me.polarity = me.polarity === 'pull' ? 'push' : 'pull';
        this.events.push({ kind: 'polarity', side: me.side, polarity: me.polarity });
        break;
      case 'lightning':
        if (d < 65 && this.t >= foe.hideUntil) {
          this.events.push({ kind: 'zap', x1: me.x, y1: me.y, x2: foe.x, y2: foe.y });
          this.damage(foe, 5, me, { src: 'zap' });
          foe.stunUntil = Math.max(foe.stunUntil, this.t + 0.25);
          foe.dashUntil = 0;
        } else me.cd = 0.4; // nothing in range yet: try again soon
        break;
      case 'bomb': {
        this.events.push({ kind: 'explode', x: me.x, y: me.y, side: me.side });
        if (d < 50) {
          this.damage(foe, 17.5, me, { big: true, src: 'blast' });
          foe.vx += nx * 110;
          foe.vy += ny * 110;
        }
        this.damage(me, 1, null);
        break;
      }
      case 'ghost':
        me.phaseUntil = this.t + 1.5;
        me.nextDouble = true;
        this.events.push({ kind: 'phase', side: me.side });
        break;
      case 'boomerang':
        this.shoot(me, foe, 'boomerang');
        break;
      case 'laser':
        me.laserUntil = this.t + 0.8;
        me.laserAngle = Math.atan2(ny, nx) + this.rng.range(-0.4, 0.4);
        this.events.push({ kind: 'laser', side: me.side });
        break;
      case 'tornado':
        me.spinUntil = this.t + 1.6;
        me.vx *= 1.6;
        me.vy *= 1.6;
        this.events.push({ kind: 'spin', side: me.side });
        break;
      case 'clock': {
        const past = me.hpLog[0] ?? me.hp;
        const back = Math.min(12, past - me.hp);
        if (back > 1) {
          me.hp += back;
          me.hpLog = [];
          this.events.push({ kind: 'rewind', x: me.x, y: me.y, side: me.side, amount: back });
        } else me.cd = 1; // nothing to undo yet: check again soon
        break;
      }
      case 'meteor':
        this.meteors.push({
          owner: me.side,
          x: foe.x + foe.vx * 0.5,
          y: foe.y + foe.vy * 0.5,
          at: this.t + 1,
          from: this.t,
        });
        this.events.push({ kind: 'meteor-call', x: foe.x, y: foe.y });
        break;
      case 'puffer':
        me.puffUntil = this.t + 2;
        me.r = me.def.radius * 1.5;
        me.mass = me.def.mass * 1.6;
        me.power = 2;
        me.speed = me.def.speed * 0.7;
        this.events.push({ kind: 'puff', side: me.side });
        break;
      case 'magician': {
        const x1 = me.x;
        const y1 = me.y;
        [me.x, foe.x] = [foe.x, me.x];
        [me.y, foe.y] = [foe.y, me.y];
        [me.vx, foe.vx] = [foe.vx, me.vx];
        [me.vy, foe.vy] = [foe.vy, me.vy];
        foe.dashUntil = 0;
        this.events.push({ kind: 'swap', x1, y1, x2: me.x, y2: me.y, side: me.side });
        if (this.t >= foe.hideUntil) {
          foe.stunUntil = Math.max(foe.stunUntil, this.t + 0.5);
          this.damage(foe, 5, me, { src: 'magic' });
        }
        break;
      }
      case 'drum':
        this.addBeat(me);
        break;
      case 'sprout':
        this.growTree(me, foe);
        break;
      case 'samurai':
        if (me.stance) break;
        me.stance = true;
        this.events.push({ kind: 'stance', side: me.side });
        break;
      case 'rubber': {
        if (d > 70 || this.t < foe.hideUntil || this.t < foe.phaseUntil) {
          me.cd = 0.4; // too far: try again soon
          break;
        }
        this.events.push({ kind: 'punch', x1: me.x, y1: me.y, x2: foe.x, y2: foe.y, side: me.side });
        this.damage(foe, 5, me, { src: 'punch' });
        foe.vx += nx * 120;
        foe.vy += ny * 120;
        foe.dashUntil = 0;
        // Springs after it.
        me.vx = nx * me.speed * 2.2;
        me.vy = ny * me.speed * 2.2;
        break;
      }
      case 'wave': {
        // Lock on where the enemy is heading, then charge.
        const lead = 0.5;
        me.waveAngle = Math.atan2(foe.y + foe.vy * lead - me.y, foe.x + foe.vx * lead - me.x);
        me.chargeUntil = this.t + WAVE_CHARGE;
        this.events.push({ kind: 'charge', side: me.side });
        break;
      }
      case 'barrier':
        me.barrierUntil = this.t + 2.5;
        this.events.push({ kind: 'barrier', side: me.side });
        break;
      case 'spider':
        this.shoot(me, foe, 'web');
        break;
      case 'dice':
        me.face = this.rng.int(1, 6);
        this.events.push({ kind: 'dice', side: me.side, face: me.face });
        break;
      case 'sniper':
        me.aimUntil = this.t + AIM_S;
        me.aimLockAt = me.aimUntil - AIM_LOCK_S;
        me.aimX = foe.x;
        me.aimY = foe.y;
        this.events.push({ kind: 'aim', side: me.side });
        break;
      case 'firecracker': {
        // Tossed ahead of the enemy, where it is about to be.
        const x = Math.max(6, Math.min(ARENA.W - 6, foe.x + foe.vx * 0.6 + this.rng.range(-8, 8)));
        const y = Math.max(6, Math.min(ARENA.H - 6, foe.y + foe.vy * 0.6 + this.rng.range(-8, 8)));
        this.crackers.push({
          owner: me.side,
          x,
          y,
          fromX: me.x,
          fromY: me.y,
          from: this.t,
          at: this.t + CRACKER_FUSE,
        });
        if (this.crackers.length > 8) this.crackers.shift();
        this.events.push({ kind: 'cracker-drop', x: me.x, y: me.y, side: me.side });
        break;
      }
      case 'snail':
        this.slimes.push({ x: me.x, y: me.y, born: this.t, until: this.t + SLIME_S });
        if (this.slimes.length > 12) this.slimes.shift();
        break;
      case 'portal': {
        if (d < me.r + foe.r + 20) {
          me.cd = 0.5; // already close: try again soon
          break;
        }
        // Step through to just behind the enemy, then charge it.
        const fs = Math.hypot(foe.vx, foe.vy) || 1;
        const back = foe.r + me.r + 12;
        const x2 = Math.max(me.r, Math.min(ARENA.W - me.r, foe.x - (foe.vx / fs) * back));
        const y2 = Math.max(me.r, Math.min(ARENA.H - me.r, foe.y - (foe.vy / fs) * back));
        this.events.push({ kind: 'portal', x1: me.x, y1: me.y, x2, y2, side: me.side });
        me.x = x2;
        me.y = y2;
        const to = this.dirTo(me, foe);
        me.vx = to.nx * me.speed * 2;
        me.vy = to.ny * me.speed * 2;
        me.dashUntil = this.t + 0.7;
        break;
      }
      case 'octopus':
        if (d > 60 || this.t < foe.hideUntil || this.t < foe.phaseUntil) {
          me.cd = 0.4; // too far: try again soon
          break;
        }
        this.events.push({ kind: 'ink', x: foe.x, y: foe.y, side: foe.side });
        foe.silenceUntil = this.t + 2.5;
        this.damage(foe, 6, me, { src: 'ink' });
        break;
      case 'kangaroo': {
        // Aim the landing where the enemy will be when it comes down.
        me.jumpX = Math.max(me.r, Math.min(ARENA.W - me.r, foe.x + foe.vx * JUMP_S * 0.7));
        me.jumpY = Math.max(me.r, Math.min(ARENA.H - me.r, foe.y + foe.vy * JUMP_S * 0.7));
        me.jumpUntil = this.t + JUMP_S;
        me.phaseUntil = me.jumpUntil;
        me.vx = (me.jumpX - me.x) / JUMP_S;
        me.vy = (me.jumpY - me.y) / JUMP_S;
        me.dashUntil = me.jumpUntil; // keep the flight speed, no easing
        this.events.push({ kind: 'jump', side: me.side });
        break;
      }
      case 'seer':
        if (me.foresight) break;
        me.foresight = true;
        this.events.push({ kind: 'foresee', side: me.side });
        break;
      case 'gacha': {
        const roll = this.rng.pick(['dash', 'heal', 'freeze', 'bolt', 'blast'] as const);
        me.gacha = roll;
        this.events.push({ kind: 'gacha', side: me.side, roll });
        if (roll === 'dash') this.dash(me, nx, ny);
        else if (roll === 'heal') this.heal(me, 12.5);
        else if (roll === 'bolt') this.shoot(me, foe, 'bolt');
        else if (roll === 'freeze') {
          if (d < 70 && this.t >= foe.hideUntil) {
            foe.frozenUntil = this.t + 1;
            this.events.push({ kind: 'freeze', x: foe.x, y: foe.y, side: foe.side });
          }
        } else {
          if (d < 42) {
            this.damage(foe, 12.5, me, { big: true, pierce: true, src: 'blast' });
            foe.vx += nx * 100;
            foe.vy += ny * 100;
          }
          this.events.push({ kind: 'explode', x: me.x, y: me.y, side: me.side });
        }
        break;
      }
    }
  }

  private addBeat(me: Fighter, amount = 1) {
    if (me.beats >= MAX_BEATS) return;
    me.beats = Math.min(MAX_BEATS, me.beats + amount);
    this.events.push({ kind: 'beat', x: me.x, y: me.y, side: me.side, beats: me.beats });
  }

  /** A tree somewhere clear of both balls. */
  private growTree(me: Fighter, foe: Fighter) {
    const r = 6;
    for (let i = 0; i < 12; i++) {
      const x = this.rng.range(14, ARENA.W - 14);
      const y = this.rng.range(16, ARENA.H - 16);
      const clear =
        Math.hypot(x - me.x, y - me.y) > me.r + r + 6 &&
        Math.hypot(x - foe.x, y - foe.y) > foe.r + r + 6 &&
        this.trees.every((t) => Math.hypot(x - t.x, y - t.y) > t.r + r + 8);
      if (!clear) continue;
      this.trees.push({ owner: me.side, x, y, r, born: this.t, until: this.t + 7, hitReadyAt: 0 });
      if (this.trees.length > 3) this.trees.shift();
      this.events.push({ kind: 'grow', x, y });
      return;
    }
    me.cd = 0.5; // no room right now: try again soon
  }

  /** Balls bounce off trees: the enemy gets hurt, the sprout gets a burst of speed. */
  private bounceTrees() {
    this.trees = this.trees.filter((t) => this.t < t.until);
    for (const tree of this.trees) {
      for (const f of this.f) {
        if (this.t < f.phaseUntil) continue;
        const dx = f.x - tree.x;
        const dy = f.y - tree.y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d >= f.r + tree.r) continue;
        const nx = dx / d;
        const ny = dy / d;
        f.x = tree.x + nx * (f.r + tree.r);
        f.y = tree.y + ny * (f.r + tree.r);
        const vn = f.vx * nx + f.vy * ny;
        if (vn < 0) {
          f.vx -= 2 * vn * nx;
          f.vy -= 2 * vn * ny;
        }
        if (f.side === tree.owner) {
          if (this.t >= tree.hitReadyAt) {
            tree.hitReadyAt = this.t + 0.5;
            f.vx *= 1.6;
            f.vy *= 1.6;
            this.events.push({ kind: 'tree-hit', x: f.x - nx * f.r, y: f.y - ny * f.r, side: f.side });
          }
        } else if (this.t >= tree.hitReadyAt) {
          tree.hitReadyAt = this.t + 0.5;
          this.events.push({ kind: 'tree-hit', x: f.x - nx * f.r, y: f.y - ny * f.r, side: f.side });
          this.damage(f, 5, this.f[tree.owner], { src: 'tree' });
        }
      }
    }
  }

  private ringEchoes() {
    for (const e of this.echoes) {
      if (this.t < e.at) continue;
      e.at = Infinity;
      const foe = this.f[e.target];
      this.events.push({ kind: 'echo', x: foe.x, y: foe.y });
      this.damage(foe, e.raw, this.foeOf(foe), { src: 'echo' });
    }
    this.echoes = this.echoes.filter((e) => e.at !== Infinity);
  }

  private dash(me: Fighter, nx: number, ny: number) {
    me.dashUntil = this.t + 0.6;
    me.vx = nx * me.speed * 3;
    me.vy = ny * me.speed * 3;
    this.events.push({ kind: 'dash', side: me.side });
  }

  private heal(me: Fighter, amount: number) {
    const h = Math.min(amount, me.maxHp - me.hp);
    if (h <= 0) return;
    me.hp += h;
    this.events.push({ kind: 'heal', x: me.x, y: me.y, amount: h, side: me.side });
  }

  /** A webbed ball cannot stray far from where the web caught it. */
  private leash(me: Fighter) {
    if (this.t >= me.webUntil) return;
    const dx = me.x - me.webX;
    const dy = me.y - me.webY;
    const d = Math.hypot(dx, dy);
    if (d <= WEB_LEASH) return;
    const nx = dx / d;
    const ny = dy / d;
    me.x = me.webX + nx * WEB_LEASH;
    me.y = me.webY + ny * WEB_LEASH;
    const vn = me.vx * nx + me.vy * ny;
    if (vn > 0) {
      me.vx -= 2 * vn * nx;
      me.vy -= 2 * vn * ny;
    }
  }

  private move(me: Fighter, dt: number) {
    if (this.held(me)) {
      me.vx *= Math.exp(-14 * dt);
      me.vy *= Math.exp(-14 * dt);
    } else if (this.t >= me.dashUntil) {
      // Ease back to cruising speed (slower while chilled).
      if (this.t > me.chillUntil) me.chill = 0;
      const target =
        me.speed *
        (1 - 0.22 * me.chill) *
        (this.t < me.spinUntil ? 1.7 : 1) *
        (1 + 0.05 * me.bounces) *
        (me.def.id === 'shark' && this.fleeing(me) ? 1.5 : 1) *
        (me.stance ? 0.75 : 1) *
        (this.t < me.hasteUntil ? 1.6 : 1) *
        (this.t < me.aimUntil ? 0.35 : 1);
      const s = Math.hypot(me.vx, me.vy);
      if (s < 1) {
        const a = this.rng.range(0, Math.PI * 2);
        me.vx = Math.cos(a) * target;
        me.vy = Math.sin(a) * target;
      } else {
        const grip = this.hazard?.kind === 'ice' ? ICE_GRIP : 1.4;
        const ns = s + (target - s) * Math.min(1, grip * dt);
        me.vx *= ns / s;
        me.vy *= ns / s;
      }
    }
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    const r = me.r;
    let hit = false;
    let power = 0;
    if (me.x < r || me.x > ARENA.W - r) {
      power = Math.abs(me.vx);
      me.x = Math.max(r, Math.min(ARENA.W - r, me.x));
      me.vx = -me.vx;
      hit = true;
    }
    if (me.y < r || me.y > ARENA.H - r) {
      power = Math.max(power, Math.abs(me.vy));
      me.y = Math.max(r, Math.min(ARENA.H - r, me.y));
      me.vy = -me.vy;
      hit = true;
    }
    if (!hit) return;
    this.events.push({ kind: 'wall', x: me.x, y: me.y, side: me.side, power });
    if (me.def.id === 'dagger') me.bladeSpin = Math.min(13, me.bladeSpin + 3);
    if (me.def.id === 'basketball' && me.bounces < 5) {
      me.bounces++;
      this.events.push({ kind: 'swish', x: me.x, y: me.y, side: me.side, stacks: me.bounces });
    }
    if ((me.def.id === 'rocket' || me.gacha === 'dash') && this.t < me.dashUntil) {
      me.dashUntil = 0;
      me.stunUntil = this.t + 1;
      this.damage(me, 4, null);
      this.events.push({ kind: 'stun', x: me.x, y: me.y, side: me.side });
    }
    if (this.t < me.slamUntil && power > 55) {
      me.slamUntil = 0;
      this.events.push({ kind: 'slam', x: me.x, y: me.y, side: me.side });
      this.damage(me, me.slamDmg, this.foeOf(me), { big: true, src: 'slam' });
    }
  }

  private moveShots(dt: number) {
    for (const s of this.shots) {
      const foe = this.f[s.owner === 0 ? 1 : 0];
      const owner = this.f[s.owner];
      if (s.kind === 'boomerang') {
        // Out for 0.9 s, then it curves back to its thrower; it can hit once each way.
        if (!s.back && this.t > s.until - 2.1) {
          s.back = true;
        }
        if (s.back) {
          const { nx, ny, d } = this.dirTo(s, owner);
          s.vx += nx * 260 * dt;
          s.vy += ny * 260 * dt;
          const sp = Math.hypot(s.vx, s.vy);
          if (sp > 110) {
            s.vx *= 110 / sp;
            s.vy *= 110 / sp;
          }
          if (d < owner.r) s.until = 0;
        }
      }
      if (s.kind === 'bubble') {
        // Bubbles drift and slowly home in.
        const { nx, ny } = this.dirTo(s, foe);
        s.vx += nx * 40 * dt;
        s.vy += ny * 40 * dt;
        const sp = Math.hypot(s.vx, s.vy);
        if (sp > 36) {
          s.vx *= 36 / sp;
          s.vy *= 36 / sp;
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < s.r || s.x > ARENA.W - s.r || s.y < s.r || s.y > ARENA.H - s.r) {
        if (s.bounces > 0) {
          s.bounces--;
          if (s.x < s.r || s.x > ARENA.W - s.r) s.vx = -s.vx;
          if (s.y < s.r || s.y > ARENA.H - s.r) s.vy = -s.vy;
          s.x = Math.max(s.r, Math.min(ARENA.W - s.r, s.x));
          s.y = Math.max(s.r, Math.min(ARENA.H - s.r, s.y));
        } else s.until = 0;
      }
      if (s.until === 0) continue;
      // A barrier sends shots straight back at whoever fired them.
      if (this.t < foe.barrierUntil && Math.hypot(foe.x - s.x, foe.y - s.y) < foe.r + s.r + 5) {
        s.owner = foe.side;
        const { nx, ny } = this.dirTo(foe, owner);
        const sp = Math.max(60, Math.hypot(s.vx, s.vy));
        s.vx = nx * sp;
        s.vy = ny * sp;
        s.back = false;
        s.hits = 0;
        s.until = Math.max(s.until, this.t + 1.5);
        this.events.push({ kind: 'reflect', x: s.x, y: s.y });
        continue;
      }
      if (Math.hypot(foe.x - s.x, foe.y - s.y) >= foe.r + s.r) continue;
      if (this.t < foe.phaseUntil) continue; // passes straight through a phasing ghost
      if (s.kind === 'boomerang') {
        const pass = s.back ? 2 : 1;
        if ((s.hits ?? 0) & pass) continue;
        s.hits = (s.hits ?? 0) | pass;
        if (this.t >= foe.hideUntil) this.damage(foe, 5, owner, { src: 'boomerang' });
        else foe.stored += 3;
        this.events.push({ kind: 'pop', x: s.x, y: s.y, what: s.kind });
        continue;
      }
      s.until = 0;
      this.events.push({ kind: 'pop', x: s.x, y: s.y, what: s.kind });
      if (this.t < foe.hideUntil) {
        foe.stored += 3;
        continue; // bounced off the turtle's shell
      }
      if (s.kind === 'quill' || s.kind === 'seed') {
        this.damage(foe, s.kind === 'quill' ? 2.6 : 3.2, owner, { src: s.kind });
        foe.vx += s.vx * 0.12;
        foe.vy += s.vy * 0.12;
        continue;
      }
      if (s.kind === 'web') {
        foe.webUntil = this.t + 3;
        foe.webX = foe.x;
        foe.webY = foe.y;
        foe.dashUntil = 0;
        this.events.push({ kind: 'web', x: foe.x, y: foe.y, side: foe.side });
        continue;
      }
      if (s.kind === 'hook') {
        this.damage(foe, 7.5, owner, { src: 'hook' });
        const { nx, ny } = this.dirTo(foe, owner);
        foe.vx = nx * 140;
        foe.vy = ny * 140;
        foe.dashUntil = 0;
        foe.slamUntil = this.t + 0.9;
        foe.slamDmg = 12.5;
        this.events.push({ kind: 'yank', x: foe.x, y: foe.y, side: foe.side });
      } else if (s.kind === 'bolt') {
        this.damage(foe, 5, owner, { src: 'bolt' });
        foe.vx += s.vx * 0.15;
        foe.vy += s.vy * 0.15;
      } else if (s.kind === 'clone') {
        this.damage(foe, 7.5, owner, { src: 'clone' });
      } else {
        this.damage(foe, 2.5, owner, { src: 'bubble' });
        foe.trappedUntil = this.t + 1;
        foe.dashUntil = 0;
        this.events.push({ kind: 'trap', x: foe.x, y: foe.y, side: foe.side });
      }
    }
    this.shots = this.shots.filter((s) => this.t < s.until);
  }

  private blades(me: Fighter, foe: Fighter, dt: number) {
    this.spikes(me, foe);
    if (me.def.id !== 'dagger') return;
    me.bladeSpin += (4 - me.bladeSpin) * Math.min(1, 0.5 * dt);
    if (!this.held(me)) me.bladeAngle += me.bladeSpin * dt;
    if (this.t < me.bladeReadyAt || this.t < me.frozenUntil || this.t < me.trappedUntil) return;
    for (const sg of bladeSegments(me)) {
      if (segDist(foe.x, foe.y, sg.x1, sg.y1, sg.x2, sg.y2) < foe.r + 0.5) {
        me.bladeReadyAt = this.t + 0.45;
        // Where the blade crosses the enemy's edge.
        const { nx, ny } = this.dirTo(foe, me);
        this.events.push({ kind: 'blade', x: foe.x + nx * foe.r, y: foe.y + ny * foe.r });
        this.damage(foe, 2 + me.bladeSpin * 0.2, me, { src: 'blade' });
        return;
      }
    }
  }

  /** Durian thorns, and a puffed pufferfish's spikes: they prick anything that comes within reach. */
  private spikes(me: Fighter, foe: Fighter) {
    const puffed = me.def.id === 'puffer' && this.t < me.puffUntil;
    if (me.def.id !== 'durian' && !puffed) return;
    if (this.t < me.bladeReadyAt || this.t < foe.phaseUntil) return;
    const reach = me.r * (puffed ? REACH.puffSpike : REACH.thorn);
    const d = Math.hypot(foe.x - me.x, foe.y - me.y);
    if (d > reach + foe.r) return;
    me.bladeReadyAt = this.t + 0.6;
    const { nx, ny } = this.dirTo(foe, me);
    this.events.push({ kind: 'blade', x: foe.x + nx * foe.r, y: foe.y + ny * foe.r });
    this.damage(foe, puffed ? 1 : 3.5, me, { src: 'thorns' });
  }

  /** Start, run and stop the arena troublemakers. */
  private runHazards() {
    const h = this.hazard;
    if (h && this.t >= h.until) {
      this.events.push({ kind: 'hazard-end', hazard: h.kind });
      this.hazard = null;
      this.mushroom = null;
      this.nextHazardAt = this.t + this.rng.range(4, 7);
    }
    if (!this.hazard && this.t >= this.nextHazardAt && this.t < TIME_LIMIT_S - 5) {
      const others = this.hazards.filter((k) => k !== this.lastHazard);
      const pool = others.length ? others : this.hazards;
      const kind = pool[Math.floor(this.rng.range(0, pool.length))] ?? pool[0]!;
      this.lastHazard = kind;
      // Somewhere in the middle, away from both balls (so a mushroom is a race, not a gift).
      let x = ARENA.W / 2;
      let y = ARENA.H / 2;
      for (let i = 0; i < 12; i++) {
        x = this.rng.range(26, ARENA.W - 26);
        y = this.rng.range(40, ARENA.H - 40);
        if (this.f.every((f) => Math.hypot(f.x - x, f.y - y) > f.r + 30)) break;
      }
      this.hazard = { kind, x, y, from: this.t, until: this.t + HAZARD_S };
      if (kind === 'mushroom') this.mushroom = { x, y };
      this.nextStrikeAt = this.t + 0.3;
      this.strikeTarget = this.rng.chance(0.5) ? 0 : 1;
      this.events.push({ kind: 'hazard', hazard: kind, x, y });
    }
    const now = this.hazard;
    if (!now) return;
    const free = (f: Fighter) => this.t >= f.jumpUntil && this.t >= f.phaseUntil;
    if (now.kind === 'vortex') {
      // Pull in and swirl around, stronger near the middle.
      const k = Math.min(1, (this.t - now.from) / 0.6) * Math.min(1, (now.until - this.t) / 0.4);
      for (const f of this.f) {
        if (!free(f)) continue;
        const dx = now.x - f.x;
        const dy = now.y - f.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > VORTEX_R) continue;
        const pull = VORTEX_PULL * (1 - d / VORTEX_R) * k * STEP;
        f.vx += (dx / d) * pull - (dy / d) * pull * 0.5;
        f.vy += (dy / d) * pull + (dx / d) * pull * 0.5;
      }
    } else if (now.kind === 'lightning' && this.t >= this.nextStrikeAt && now.until - this.t > STRIKE_WARN) {
      // Aim at where a ball is heading, taking turns between the two.
      const f = this.f[this.strikeTarget];
      this.strikeTarget = this.strikeTarget === 0 ? 1 : 0;
      const x = Math.max(8, Math.min(ARENA.W - 8, f.x + f.vx * 0.55 + this.rng.range(-5, 5)));
      const y = Math.max(8, Math.min(ARENA.H - 8, f.y + f.vy * 0.55 + this.rng.range(-5, 5)));
      this.strikes.push({ x, y, from: this.t, at: this.t + STRIKE_WARN });
      this.events.push({ kind: 'strike-call', x, y });
      this.nextStrikeAt = this.t + STRIKE_EVERY;
    } else if (now.kind === 'mushroom' && this.mushroom) {
      const m = this.mushroom;
      const eater = this.f.find((f) => free(f) && Math.hypot(f.x - m.x, f.y - m.y) < f.r + MUSHROOM_R);
      if (eater) {
        const boon = BOONS[Math.floor(this.rng.range(0, BOONS.length))] ?? 'heal';
        if (boon === 'heal') this.heal(eater, 15);
        if (boon === 'haste') eater.hasteUntil = this.t + 3;
        if (boon === 'shield') eater.invulnUntil = Math.max(eater.invulnUntil, this.t + 2.5);
        this.events.push({ kind: 'boon', x: m.x, y: m.y, side: eater.side, boon });
        this.mushroom = null;
        now.until = Math.min(now.until, this.t + 0.3);
      }
    }
  }

  /** Lightning lands where it warned: whoever is still inside gets zapped and knocked away. */
  private landStrikes() {
    for (const s of this.strikes) {
      if (this.t < s.at) continue;
      s.at = Infinity;
      let hit = false;
      for (const f of this.f) {
        const d = Math.hypot(f.x - s.x, f.y - s.y);
        if (d > STRIKE_R + f.r * 0.5 || this.t < f.jumpUntil || this.t < f.barrierUntil) continue;
        hit = this.damage(f, STRIKE_RAW, null, { big: true, src: 'hazard' }) > 0 || hit;
        f.stunUntil = Math.max(f.stunUntil, this.t + 0.35);
        const k = d || 1;
        f.vx += ((f.x - s.x) / k) * 70;
        f.vy += ((f.y - s.y) / k) * 70;
      }
      this.events.push({ kind: 'strike', x: s.x, y: s.y, hit });
    }
    this.strikes = this.strikes.filter((s) => s.at !== Infinity);
  }

  /** Sniper fires along the locked line: a straight shot to the far wall. */
  private snipe(me: Fighter, foe: Fighter) {
    me.aimUntil = 0;
    const { nx, ny } = this.dirTo(me, { x: me.aimX, y: me.aimY });
    // Where the shot meets the arena edge.
    const tx = nx > 0 ? (ARENA.W - me.x) / nx : nx < 0 ? -me.x / nx : Infinity;
    const ty = ny > 0 ? (ARENA.H - me.y) / ny : ny < 0 ? -me.y / ny : Infinity;
    let len = Math.min(tx, ty);
    const along = (foe.x - me.x) * nx + (foe.y - me.y) * ny;
    const off = Math.abs((foe.x - me.x) * ny - (foe.y - me.y) * nx);
    const dodged =
      this.t < foe.hideUntil ||
      this.t < foe.phaseUntil ||
      this.t < foe.jumpUntil ||
      this.t < foe.barrierUntil;
    const hit = along > 0 && off < foe.r + 1.5 && !dodged;
    if (hit) {
      len = along;
      this.damage(foe, 16, me, { big: true, src: 'snipe' });
      foe.vx += nx * 120;
      foe.vy += ny * 120;
      foe.dashUntil = 0;
    }
    this.events.push({
      kind: 'snipe',
      x1: me.x,
      y1: me.y,
      x2: me.x + nx * len,
      y2: me.y + ny * len,
      side: me.side,
      hit,
    });
    // Kick-back.
    me.vx = -nx * me.speed;
    me.vy = -ny * me.speed;
  }

  /** Snake: records its body as it moves; the enemy touching the body gets bitten and slowed. */
  private slither(me: Fighter, foe: Fighter, dt: number) {
    if ((me.trailTick += dt) >= TRAIL_TICK) {
      me.trailTick = 0;
      me.trail.unshift(me.x, me.y);
      if (me.trail.length > me.segs * 2) me.trail.length = me.segs * 2;
    }
    if (
      this.t < me.tailReadyAt ||
      this.t < foe.phaseUntil ||
      this.t < foe.jumpUntil ||
      this.t < foe.hideUntil
    )
      return;
    // The first few points are the head (a normal bump does that).
    for (let i = 6; i + 1 < me.trail.length; i += 2) {
      const x = me.trail[i]!;
      const y = me.trail[i + 1]!;
      const d = Math.hypot(foe.x - x, foe.y - y);
      if (d >= foe.r + SNAKE_BODY_R) continue;
      me.tailReadyAt = this.t + 0.5;
      this.damage(foe, 3, me, { src: 'tail' });
      foe.chill = Math.min(2, foe.chill + 1);
      foe.chillUntil = this.t + 2;
      const k = d || 1;
      foe.vx += ((foe.x - x) / k) * 50;
      foe.vy += ((foe.y - y) / k) * 50;
      this.events.push({ kind: 'tail-bite', x, y, side: foe.side });
      return;
    }
  }

  /** Firecrackers pop when their fuse burns out, knocking back anyone close. */
  private landCrackers() {
    for (const c of this.crackers) {
      if (this.t < c.at) continue;
      c.at = Infinity;
      const foe = this.f[c.owner === 0 ? 1 : 0];
      const d = Math.hypot(foe.x - c.x, foe.y - c.y);
      const hit = d < CRACKER_R + foe.r * 0.5 && this.t >= foe.jumpUntil && this.t >= foe.barrierUntil;
      if (hit) {
        this.damage(foe, 5, this.f[c.owner], { src: 'cracker' });
        const k = d || 1;
        foe.vx += ((foe.x - c.x) / k) * 90;
        foe.vy += ((foe.y - c.y) / k) * 90;
      }
      this.events.push({ kind: 'cracker', x: c.x, y: c.y, hit });
    }
    this.crackers = this.crackers.filter((c) => c.at !== Infinity);
  }

  private landMeteors() {
    for (const m of this.meteors) {
      if (this.t < m.at) continue;
      m.at = Infinity;
      this.events.push({ kind: 'meteor', x: m.x, y: m.y });
      const foe = this.f[m.owner === 0 ? 1 : 0];
      const d = Math.hypot(foe.x - m.x, foe.y - m.y);
      if (d < 18 + foe.r * 0.5 && this.t >= foe.barrierUntil) {
        this.damage(foe, 17.5, this.f[m.owner], { big: true, src: 'meteor' });
        const k = (d || 1) as number;
        foe.vx += ((foe.x - m.x) / k) * 80;
        foe.vy += ((foe.y - m.y) / k) * 80;
      }
    }
    this.meteors = this.meteors.filter((m) => m.at !== Infinity);
  }

  private zones(dt: number) {
    this.spores = this.spores.filter((z) => this.t < z.until);
    this.slimes = this.slimes.filter((z) => this.t < z.until);
    // Snail slime: sticky, it slows down the enemy rolling through it.
    for (const me of this.f) {
      if (me.def.id !== 'snail') continue;
      const foe = this.foeOf(me);
      if (this.t < foe.jumpUntil || this.t < foe.phaseUntil) continue;
      if (
        this.slimes.some(
          (z) => this.t - z.born > 0.3 && Math.hypot(foe.x - z.x, foe.y - z.y) < SLIME_R + foe.r * 0.4,
        )
      ) {
        foe.chill = Math.max(foe.chill, 1.6);
        foe.chillUntil = Math.max(foe.chillUntil, this.t + 0.4);
      }
    }
    // Bee venom.
    for (const f of this.f) {
      if (this.t >= f.poisonUntil || this.t < f.invulnUntil || this.t < f.hideUntil) continue;
      const dmg = 2.4 * dt * DMG_SCALE * this.foeOf(f).def.skill;
      f.hp -= dmg;
      this.foeOf(f).dealt += dmg;
    }
    for (const me of this.f) {
      if (me.def.id !== 'mushroom') continue;
      const foe = this.foeOf(me);
      if (this.t < foe.invulnUntil || this.t < foe.hideUntil) continue;
      const inside = this.spores.some(
        (z) => this.t - z.born > 0.4 && Math.hypot(foe.x - z.x, foe.y - z.y) < z.r + foe.r * 0.5,
      );
      if (inside) {
        const dmg = 4.5 * dt * DMG_SCALE * me.def.skill;
        foe.hp -= dmg;
        me.dealt += dmg;
      }
    }
  }

  private collide(a: Fighter, b: Fighter) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const minD = a.r + b.r;
    if (d >= minD) return;
    if (this.t < a.phaseUntil || this.t < b.phaseUntil) return; // a ghost passes through
    const nx = dx / d;
    const ny = dy / d;
    const ma = a.mass * (this.t < a.hideUntil ? 3 : 1);
    const mb = b.mass * (this.t < b.hideUntil ? 3 : 1);
    const overlap = minD - d;
    a.x -= nx * overlap * (mb / (ma + mb));
    a.y -= ny * overlap * (mb / (ma + mb));
    b.x += nx * overlap * (ma / (ma + mb));
    b.y += ny * overlap * (ma / (ma + mb));
    for (const f of [a, b]) {
      f.x = Math.max(f.r, Math.min(ARENA.W - f.r, f.x));
      f.y = Math.max(f.r, Math.min(ARENA.H - f.r, f.y));
    }
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    this.preVel[a.side] = [a.vx, a.vy];
    this.preVel[b.side] = [b.vx, b.vy];
    this.bumpRel = Math.abs(rel);
    if (rel > 0) {
      const j = (2 * rel) / (1 / ma + 1 / mb);
      a.vx -= (j / ma) * nx;
      a.vy -= (j / ma) * ny;
      b.vx += (j / mb) * nx;
      b.vy += (j / mb) * ny;
    }
    if (this.t < this.bumpReadyAt) return;
    this.bumpReadyAt = this.t + BUMP_COOLDOWN;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    this.events.push({ kind: 'bump', x: cx, y: cy, power: Math.abs(rel) });
    for (const [me, other, sign] of [
      [a, b, -1],
      [b, a, 1],
    ] as const) {
      if (this.t >= other.barrierUntil) continue;
      me.vx += nx * sign * 90;
      me.vy += ny * sign * 90;
      me.dashUntil = 0;
      this.events.push({ kind: 'reflect', x: cx, y: cy });
      this.damage(me, 5, other, { src: 'shock' });
    }
    // Both sides hit at once; random order so neither side is favoured.
    const [first, second] = this.rng.chance(0.5) ? [a, b] : [b, a];
    this.hit(first, second, cx, cy);
    this.hit(second, first, cx, cy);
  }

  /** One side of a bump: `me` hits `foe`. */
  private hit(me: Fighter, foe: Fighter, cx: number, cy: number) {
    if (this.t < me.hideUntil || this.t < me.frozenUntil || this.t < me.trappedUntil) return;
    let dmg = BUMP_RAW * me.power;
    let pierce = false;
    const { nx, ny } = this.dirTo(me, foe);
    switch (me.def.id) {
      case 'chili':
        dmg += me.heat * 1.6;
        me.heat++;
        if (me.heat >= 5) {
          me.heat = 0;
          dmg += 15;
          pierce = true;
          foe.vx += nx * 100;
          foe.vy += ny * 100;
          this.events.push({ kind: 'explode', x: cx, y: cy, side: me.side });
        }
        break;
      case 'bee':
        if (this.t >= foe.hideUntil) {
          foe.poisonUntil = this.t + 3;
          this.events.push({ kind: 'poison', x: foe.x, y: foe.y, side: foe.side });
        }
        break;
      case 'brick':
        foe.vx += nx * 70;
        foe.vy += ny * 70;
        foe.slamUntil = this.t + 0.8;
        foe.slamDmg = 5;
        break;
      case 'math': {
        const op = this.rng.pick(['+', '−', '×'] as const);
        let x = this.rng.int(1, 9);
        let y = this.rng.int(1, 9);
        if (op === '−' && y > x) [x, y] = [y, x];
        const r = op === '+' ? x + y : op === '−' ? x - y : x * y;
        dmg = Math.round((r > 20 ? r % 10 : r) * 1.5);
        this.events.push({ kind: 'math', x: me.x, y: me.y - 14, text: `${x}${op}${y}=${r}`, dmg });
        break;
      }
      case 'ice':
        if (this.t < foe.frozenUntil) dmg += 20;
        foe.chill = Math.min(2, foe.chill + 1);
        foe.chillUntil = this.t + 3;
        if (foe.chill >= 2 && this.t >= foe.hideUntil) {
          foe.chill = 0;
          foe.frozenUntil = this.t + 1.8;
          foe.dashUntil = 0;
          this.events.push({ kind: 'freeze', x: foe.x, y: foe.y, side: foe.side });
        }
        break;
    }
    if (me.def.id === 'dice' && me.face > 0) {
      // A one hurts the roller; anything else hits harder the higher it rolled.
      if (me.face === 1) this.damage(me, 3, null, { src: 'self' });
      else dmg += me.face * 1.6;
      this.events.push({ kind: 'dice-hit', x: foe.x, y: foe.y, side: me.side, face: me.face });
      me.face = 0;
    }
    if (me.def.id === 'coin') {
      const heads = this.rng.chance(0.5);
      me.coin = heads ? 'heads' : 'tails';
      if (heads) dmg += 7;
      else this.heal(foe, 2);
      this.events.push({ kind: 'flip', x: me.x, y: me.y - me.r - 4, side: me.side, heads });
    }
    if (me.def.id === 'snake') me.segs = Math.min(SNAKE_MAX, me.segs + 3);
    if (this.t < me.dashUntil) {
      me.dashUntil = 0;
      dmg = Math.max(dmg, 15);
    }
    if (me.def.id === 'bowling') {
      // Hits as hard as it is rolling.
      const sp = Math.hypot(me.vx, me.vy) / me.def.speed;
      dmg += 8 * Math.max(0.5, Math.min(1.8, sp));
    }
    if (me.def.id === 'basketball' && me.bounces > 0) {
      dmg += me.bounces * 2.5;
      me.bounces = 0;
    }
    if (me.def.id === 'tornado' && this.t < me.spinUntil) {
      dmg += 6;
      const a = this.rng.range(0, Math.PI * 2);
      foe.vx = Math.cos(a) * foe.speed * 2;
      foe.vy = Math.sin(a) * foe.speed * 2;
    }
    if (me.def.id === 'yinyang' && me.hp < me.maxHp / 2) dmg += 8;
    if (me.def.id === 'drum' && me.beats > 0) {
      dmg += me.beats * 2.5;
      me.beats = 0;
    }
    if (me.def.id === 'shark') {
      // From behind: the enemy was moving away along the line of the hit.
      const [fvx, fvy] = this.preVel[foe.side];
      const sp = Math.hypot(fvx, fvy);
      if (sp > 5 && (fvx * nx + fvy * ny) / sp > 0.2) {
        dmg *= 2;
        this.events.push({ kind: 'backstab', x: foe.x, y: foe.y });
      }
    }
    // The balloon soaks up hard knocks: the harder the bump, the less it hurts.
    const soak = Math.max(0.4, Math.min(1, 1.15 - this.bumpRel / 110));
    if (me.nextDouble) {
      me.nextDouble = false;
      dmg *= 2;
    }
    if (dmg <= 0) return;
    // A plain bump deals 1; whatever a skill added on top of the base bump is skill damage.
    const bonus = (me.def.id === 'math' ? dmg : Math.max(0, dmg - BUMP_RAW) + me.def.bump) * me.def.skill;
    let raw = (me.def.id === 'math' ? 0 : 1 / DMG_SCALE) + bonus;
    if (foe.def.id === 'balloon') raw *= soak;
    // One in eight bumps is a critical hit (×2).
    const crit = this.rng.chance(0.125);
    raw *= crit ? 2 : 1;
    if (crit) this.events.push({ kind: 'crit', x: foe.x, y: foe.y });
    dmg = raw;
    const dealt = this.damage(foe, raw, me, { big: bonus >= 6 || crit, pierce, src: 'bump' });
    if (me.def.id === 'mosquito' && dealt > 0) this.heal(me, dealt * 0.35);
    if (me.def.id === 'bell' && dealt > 0) this.echoes.push({ at: this.t + 1, target: foe.side, raw: 5 });
    if (me.def.id === 'raccoon' && dealt > 0 && me.steals < MAX_STEALS) {
      me.steals++;
      const power = Math.min(0.14, Math.max(0, foe.power - 0.5));
      const pace = Math.min(1.5, Math.max(0, foe.speed - 30));
      foe.power -= power;
      foe.speed -= pace;
      me.power += 0.14;
      me.speed += 1.5;
      this.events.push({ kind: 'steal', x: foe.x, y: foe.y, side: me.side, stacks: me.steals });
    }
  }

  /** Apply damage through invulnerability, hiding and shells. Returns what came off the HP. */
  private damage(
    foe: Fighter,
    raw: number,
    from: Fighter | null,
    opts: { big?: boolean; pierce?: boolean; src?: HitSrc } = {},
  ): number {
    if (this.t < foe.invulnUntil || this.t < foe.phaseUntil) return 0;
    // Skill damage is scaled by the attacker's skill power (bumps already did that).
    if (from && opts.src && opts.src !== 'bump') raw *= from.def.skill;
    // Seer saw it coming: the attack misses, and it strikes back.
    if (foe.foresight && from && from !== foe) {
      foe.foresight = false;
      foe.cd = ABILITY_CD.seer!;
      this.events.push({ kind: 'dodge', x: foe.x, y: foe.y, side: foe.side });
      this.damage(from, 5, foe, { big: true, src: 'counter' });
      return 0;
    }
    if (this.t < foe.hideUntil) {
      foe.stored += raw;
      return 0;
    }
    let taken =
      raw *
      DMG_SCALE *
      (foe.def.id === 'slime' ? 0.8 : 1) *
      (foe.def.id === 'yinyang' && foe.hp >= foe.maxHp / 2 ? 0.8 : 1) *
      (foe.def.id === 'balloon' && opts.src && SHARP.includes(opts.src) ? 2 : 1) *
      (this.t < foe.chargeUntil ? 1.3 : 1);
    let breakShell = false;
    if (foe.shell > 0 && !opts.pierce) {
      foe.shell -= taken / 2;
      taken /= 2;
      breakShell = foe.shell <= 0 && !foe.healed;
    }
    // Snail: hits from behind land on its shell.
    if (foe.def.id === 'snail' && from && from !== foe) {
      const sp = Math.hypot(foe.vx, foe.vy);
      if (sp > 1 && ((from.x - foe.x) * foe.vx + (from.y - foe.y) * foe.vy) / sp < -foe.r * 0.2) {
        taken *= 0.4;
        this.events.push({ kind: 'shell-block', x: foe.x, y: foe.y, side: foe.side });
      }
    }
    foe.hp -= taken;
    if (from) from.dealt += taken;
    // Hedgehog: a knock makes it bristle and shoot quills all round.
    if (foe.def.id === 'hedgehog' && opts.src === 'bump' && this.t >= foe.quillReadyAt && foe.hp > 0) {
      foe.quillReadyAt = this.t + 1.2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + this.rng.range(-0.15, 0.15);
        this.shots.push({
          kind: 'quill',
          owner: foe.side,
          x: foe.x + Math.cos(a) * foe.r,
          y: foe.y + Math.sin(a) * foe.r,
          vx: Math.cos(a) * 120,
          vy: Math.sin(a) * 120,
          r: 1.3,
          until: this.t + 0.8,
          bounces: 0,
          hits: 0,
        });
      }
      this.events.push({ kind: 'quills', x: foe.x, y: foe.y, side: foe.side });
    }
    // Voodoo doll: whoever hurts it feels part of it too.
    if (
      foe.def.id === 'voodoo' &&
      from &&
      from !== foe &&
      taken > 0 &&
      this.t >= from.invulnUntil &&
      this.t >= from.phaseUntil
    ) {
      const back = taken * VOODOO_SHARE;
      from.hp -= back;
      foe.dealt += back;
      this.events.push({ kind: 'curse', x: from.x, y: from.y, side: from.side, dmg: back });
    }
    this.events.push({
      kind: 'hit',
      x: foe.x,
      y: foe.y,
      dmg: taken,
      side: foe.side,
      big: opts.big,
      by: from?.def.id,
      src: opts.src ?? (from ? 'bump' : 'self'),
    });
    if (breakShell) {
      foe.healed = true;
      foe.shell = 0;
      this.events.push({ kind: 'shell-break', x: foe.x, y: foe.y, side: foe.side });
      if (foe.hp > 0) this.heal(foe, 15);
    }
    return taken;
  }

  /** Time is up: the bigger share of HP left wins (a dead heat is a coin toss). */
  private timeUp() {
    const [a, b] = this.f;
    const pa = a.hp / a.maxHp;
    const pb = b.hp / b.maxHp;
    this.winner = pa > pb ? 0 : pb > pa ? 1 : this.rng.chance(0.5) ? 0 : 1;
    this.events.push({ kind: 'timeup', side: this.winner });
    const loser = this.f[this.winner === 0 ? 1 : 0];
    this.events.push({ kind: 'ko', side: loser.side, x: loser.x, y: loser.y });
  }

  private checkKo() {
    // The cat gets back up while it has lives left.
    for (const f of this.f) {
      if (f.hp > 0 || f.lives <= 0) continue;
      f.lives--;
      f.maxHp = Math.max(10, Math.round(f.maxHp / 2));
      f.hp = f.maxHp;
      f.invulnUntil = this.t + 1;
      this.events.push({ kind: 'revive', x: f.x, y: f.y, side: f.side, lives: f.lives });
    }
    const [a, b] = this.f;
    if (a.hp > 0 && b.hp > 0) return;
    if (a.hp <= 0 && b.hp <= 0)
      this.winner = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : this.rng.chance(0.5) ? 0 : 1;
    else this.winner = a.hp <= 0 ? 1 : 0;
    const loser = this.f[this.winner === 0 ? 1 : 0];
    loser.hp = Math.min(0, loser.hp);
    // A double knockout goes to whoever had more left; they survive on 1 HP.
    const champ = this.f[this.winner];
    champ.hp = Math.max(1, champ.hp);
    this.events.push({ kind: 'ko', side: loser.side, x: loser.x, y: loser.y });
  }
}
