/** One recording: mono samples between -1 and 1. */
export interface Clip {
  samples: Float32Array;
  rate: number;
}

const WINDOW_S = 0.02;
const PAD_S = 0.08;
/** Quieter than this at its loudest is a silent room, not a voice. */
export const SILENCE = 0.02;
const MIN_VOICE_S = 0.15;

/** Mix all channels down to one. */
export function mixDown(channels: readonly Float32Array[]): Float32Array {
  const out = new Float32Array(channels[0]?.length ?? 0);
  for (const c of channels) for (let i = 0; i < out.length; i++) out[i]! += c[i]! / channels.length;
  return out;
}

/** Cut the silence off both ends and bring the voice up to full volume; null if nobody spoke. */
export function tidy({ samples, rate }: Clip): Clip | null {
  const size = Math.max(1, Math.round(rate * WINDOW_S));
  const loud: number[] = [];
  let peak = 0;
  for (let i = 0; i < samples.length; i += size) {
    let sum = 0;
    const end = Math.min(samples.length, i + size);
    for (let k = i; k < end; k++) {
      sum += samples[k]! ** 2;
      peak = Math.max(peak, Math.abs(samples[k]!));
    }
    loud.push(Math.sqrt(sum / (end - i)));
  }
  if (peak < SILENCE) return null;
  const gate = Math.max(...loud) * 0.12;
  const first = loud.findIndex((v) => v >= gate);
  const last = loud.findLastIndex((v) => v >= gate);
  if ((last - first + 1) * size < rate * MIN_VOICE_S) return null;
  const pad = Math.round(rate * PAD_S);
  const cut = samples.slice(
    Math.max(0, first * size - pad),
    Math.min(samples.length, (last + 1) * size + pad),
  );
  // Never boost more than 12 times: that would only be hiss.
  const gain = Math.min(12, 0.95 / peak);
  return { samples: cut.map((v) => Math.max(-1, Math.min(1, v * gain))), rate };
}

export const backwards = ({ samples, rate }: Clip): Clip => ({ samples: samples.slice().reverse(), rate });

/** Heights (0–1) for drawing a clip as `bars` bars. */
export function peaks({ samples }: Clip, bars: number): number[] {
  return Array.from({ length: bars }, (_, b) => {
    let top = 0;
    const end = Math.floor(((b + 1) * samples.length) / bars);
    for (let i = Math.floor((b * samples.length) / bars); i < end; i++)
      top = Math.max(top, Math.abs(samples[i]!));
    return top;
  });
}

export const GUESS_PTS = 100;
export const LISTEN_COST = 20;
export const MIN_PTS = 40;
export const SPEAK_PTS = 50;

/** The first listen is free; each one after it (slow ones included) costs 20, down to 40 points. */
export const pointsFor = (listens: number) =>
  Math.max(MIN_PTS, GUESS_PTS - LISTEN_COST * Math.max(0, listens - 1));

/** Who speaks on turn `n`, and the order the others are listed in. */
export function rolesFor<T>(players: readonly T[], n: number): { speaker: T; guessers: T[] } {
  const s = n % players.length;
  return { speaker: players[s]!, guessers: [...players.slice(s + 1), ...players.slice(0, s)] };
}
