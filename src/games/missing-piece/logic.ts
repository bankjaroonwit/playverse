import type { SeededRng } from '@/core/services';

/**
 * Missing Piece: a real song plays, goes silent for a moment, then four short clips
 * play — which one fills the hole? Pure rules, unit-tested; App.tsx plays the audio.
 * All times are in seconds of the 30-second Apple Music preview.
 */

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface Mods {
  /** Troublemaker "shrinking hole": the hole gets shorter every round. */
  shrink: boolean;
  /** "Wonky speed": every clip plays a bit fast or slow (the right one too). */
  wonky: boolean;
  /** "Backwards": some clips play in reverse (maybe the right one). */
  reverse: boolean;
  /** "Static": bursts of radio static over the song before the hole. */
  noise: boolean;
}

export const NO_MODS: Mods = { shrink: false, wonky: false, reverse: false, noise: false };

/** Song heard before the hole, and after it. */
export const LEAD = 5;
export const TAIL = 2.2;
/** Silence between the end of the song and the first clip, and between clips. */
export const PAUSE_BEFORE_CLIPS = 0.8;
export const PAUSE_BETWEEN_CLIPS = 0.55;
/** Apple previews are about 30 s; plan inside this so nothing runs off the end. */
export const PREVIEW_SECONDS = 29.5;
export const LETTERS = ['A', 'B', 'C', 'D'] as const;

const BASE_GAP: Record<Difficulty, number> = { easy: 2, normal: 1.5, hard: 1.1 };

/** Length of the hole this round. */
export function gapLength(difficulty: Difficulty, round: number, shrink: boolean): number {
  const base = BASE_GAP[difficulty];
  if (!shrink) return base;
  return Math.max(0.6, Math.round((base - 0.15 * round) * 100) / 100);
}

export interface Clip {
  /** Where the clip starts in the preview. */
  from: number;
  /** Playback speed (1 = normal). */
  rate: number;
  reverse: boolean;
}

export interface RoundPlan {
  /** Start of the hole in the preview, and its length. */
  gapAt: number;
  gapLen: number;
  /** The four clips A–D; `answer` is the one cut from the hole. */
  clips: Clip[];
  answer: number;
  /** Static bursts during the lead-in: start time (from the start of the round) and length. */
  noise: { at: number; dur: number }[];
}

const WONKY_RATES = [0.8, 0.88, 1.14, 1.25] as const;

/** Plan one round. `duration` is the real preview length once it is known. */
export function planRound(
  rng: SeededRng,
  difficulty: Difficulty,
  round: number,
  mods: Mods,
  duration = PREVIEW_SECONDS,
): RoundPlan {
  const end = Math.min(duration, PREVIEW_SECONDS);
  const gapLen = gapLength(difficulty, round, mods.shrink);
  const lo = LEAD + 0.5;
  const hi = Math.max(lo, end - gapLen - TAIL - 0.3);
  const gapAt = round1(lo + rng.next() * (hi - lo));

  // Decoys: other stretches of the same song, clear of the hole and of each other.
  // Hard: from close to the hole, so they sound like the same part of the song.
  const decoys: number[] = [];
  const maxFrom = end - gapLen - 0.2;
  const near = difficulty === 'hard';
  for (let tries = 0; decoys.length < 3 && tries < 400; tries++) {
    const relaxed = tries > 200; // give up on "near" if the song is too short for it
    const from = round1(0.3 + rng.next() * (maxFrom - 0.3));
    if (Math.abs(from - gapAt) < gapLen + 0.6) continue;
    if (near && !relaxed && Math.abs(from - gapAt) > 7) continue;
    if (decoys.some((d) => Math.abs(d - from) < gapLen * 0.9)) continue;
    decoys.push(from);
  }
  // A very short preview could leave too little room: fall back to evenly spread clips.
  for (let k = 0; decoys.length < 3; k++) decoys.push(round1((maxFrom * (k + 1)) / 5));

  const answer = rng.int(0, 3);
  const froms = [...decoys];
  froms.splice(answer, 0, gapAt);
  const clips: Clip[] = froms.map((from) => ({
    from,
    rate: mods.wonky ? rng.pick(WONKY_RATES) : 1,
    reverse: mods.reverse && rng.next() < 0.4,
  }));
  if (mods.reverse && !clips.some((c) => c.reverse)) clips[rng.int(0, 3)]!.reverse = true;

  const noise = mods.noise
    ? [0.6 + rng.next() * 1.2, 2.6 + rng.next() * 1.4].map((at) => ({
        at: round1(at),
        dur: 0.45 + rng.next() * 0.35,
      }))
    : [];
  return { gapAt, gapLen, clips, answer, noise };
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** One sound to schedule: `at` seconds from the start of the round. */
export interface Part {
  at: number;
  /** Where in the preview; ignored for noise. */
  from: number;
  /** Seconds of preview audio (playing time is dur / rate). */
  dur: number;
  rate: number;
  reverse: boolean;
  noise?: boolean;
}

export interface Timeline {
  /** Song before the hole, the hole, the song after it. */
  lead: Part;
  hole: { at: number; dur: number };
  tail: Part;
  noise: Part[];
  /** The four clips, played one after another. */
  clips: Part[];
  /** When the first clip starts (answers open), and when the last one ends. */
  clipsAt: number;
  end: number;
}

/** When everything in a round plays. */
export function timeline(plan: RoundPlan): Timeline {
  const leadFrom = Math.max(0, plan.gapAt - LEAD);
  const leadLen = plan.gapAt - leadFrom;
  const lead: Part = { at: 0, from: leadFrom, dur: leadLen, rate: 1, reverse: false };
  const hole = { at: leadLen, dur: plan.gapLen };
  const tail: Part = {
    at: leadLen + plan.gapLen,
    from: plan.gapAt + plan.gapLen,
    dur: TAIL,
    rate: 1,
    reverse: false,
  };
  const noise = plan.noise.map((n) => ({
    at: n.at,
    from: 0,
    dur: n.dur,
    rate: 1,
    reverse: false,
    noise: true,
  }));
  const clipsAt = tail.at + TAIL + PAUSE_BEFORE_CLIPS;
  let at = clipsAt;
  const clips = plan.clips.map((c) => {
    const part: Part = { at, from: c.from, dur: plan.gapLen, rate: c.rate, reverse: c.reverse };
    at += plan.gapLen / c.rate + PAUSE_BETWEEN_CLIPS;
    return part;
  });
  return { lead, hole, tail, noise, clips, clipsAt, end: at - PAUSE_BETWEEN_CLIPS };
}

/** Which clip is sounding at time `t` of the round, or -1. */
export function clipPlayingAt(tl: Timeline, t: number): number {
  return tl.clips.findIndex((c) => t >= c.at && t < c.at + c.dur / c.rate);
}

/** The reveal: the real song straight through the hole, with a little either side. */
export function revealPart(plan: RoundPlan): Part {
  const from = Math.max(0, plan.gapAt - 2.5);
  return { at: 0, from, dur: plan.gapAt + plan.gapLen + 3 - from, rate: 1, reverse: false };
}

/**
 * Solo / pass & play points for a right answer: 10, minus 3 per replay of the song
 * (never below 4), plus speed (+5 within 2 s of the last clip, +3 within 5 s, else +1),
 * plus a streak bonus (+2 per right answer in a row after the first, at most +6).
 */
export function turnPoints(replays: number, secondsAfterClips: number, streak: number): number {
  const base = Math.max(4, 10 - 3 * replays);
  const speed = secondsAfterClips <= 2 ? 5 : secondsAfterClips <= 5 ? 3 : 1;
  const bonus = Math.min(6, 2 * Math.max(0, streak - 1));
  return base + speed + bonus;
}

/** Same screen: points by the order of right answers. */
export const RACE_POINTS = [15, 10, 6, 4] as const;

export function racePoints(rightSoFar: number): number {
  return RACE_POINTS[Math.min(rightSoFar, RACE_POINTS.length - 1)]!;
}

/** Pass & play: whose turn it is and which of their rounds, turn by turn. */
export function turnOrder(players: number, rounds: number): { seat: number; round: number }[] {
  const out: { seat: number; round: number }[] = [];
  for (let round = 0; round < rounds; round++)
    for (let seat = 0; seat < players; seat++) out.push({ seat, round });
  return out;
}
