import { audioContext, type AudioService } from '@/core/services';

/**
 * Ball Clash's own sound kit, synthesized with Web Audio (no files). Built from
 * layered pieces: a low "thump" body, filtered noise for texture, and short tonal
 * accents, all through one compressor so big moments hit hard without clipping.
 * Respects the player's sound setting via audio.enabled().
 */
export type Sfx =
  | 'impact'
  | 'crit'
  | 'wall'
  | 'explode'
  | 'whoosh'
  | 'freeze'
  | 'heal'
  | 'crack'
  | 'shockwave'
  | 'pop'
  | 'twang'
  | 'zip'
  | 'shing'
  | 'gacha'
  | 'roar'
  | 'revive'
  | 'ko'
  | 'beep'
  | 'go'
  | 'cheer'
  | 'alarm'
  | 'select'
  | 'whoosh-in'
  | 'zap'
  | 'boo'
  | 'laser'
  | 'rewind'
  | 'bell'
  | 'drum'
  | 'magic'
  | 'bite'
  | 'coin'
  | 'eye'
  | 'shunpo'
  | 'charge'
  | 'blast'
  | 'shield'
  | 'splat'
  | 'boing';

let master: { c: AudioContext; out: AudioNode } | null = null;
let noise: AudioBuffer | null = null;
const lastAt: Partial<Record<Sfx, number>> = {};
/** Minimum gap between repeats of the same sound (seconds), so busy moments don't turn to mush. */
const GAP: Partial<Record<Sfx, number>> = { impact: 0.06, wall: 0.08, pop: 0.05, shing: 0.08, cheer: 0.1 };

function bus(): { c: AudioContext; out: AudioNode } | null {
  const c = audioContext();
  if (!c || c.state !== 'running') return null;
  if (!master || master.c !== c) {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 10;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    const gain = c.createGain();
    gain.gain.value = 0.8;
    comp.connect(gain).connect(c.destination);
    master = { c, out: comp };
  }
  return master;
}

function noiseBuf(c: AudioContext): AudioBuffer {
  if (!noise || noise.sampleRate !== c.sampleRate) {
    noise = c.createBuffer(1, Math.floor(c.sampleRate * 1.2), c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noise;
}

interface ToneOpts {
  type?: OscillatorType;
  from: number;
  to?: number;
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Optional low-pass on the tone. */
  lp?: number;
}

function tone(c: AudioContext, out: AudioNode, o: ToneOpts) {
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.from, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  let node: AudioNode = osc;
  if (o.lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    node = osc.connect(f);
  }
  node.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}

interface NoiseOpts {
  type: BiquadFilterType;
  freq: number;
  /** Filter sweep target. */
  to?: number;
  q?: number;
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
}

function hiss(c: AudioContext, out: AudioNode, o: NoiseOpts) {
  const t = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf(c);
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = c.createBiquadFilter();
  f.type = o.type;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  f.Q.value = o.q ?? 0.9;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack ?? 0.003));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + o.dur + 0.05);
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const KIT: Record<Sfx, (c: AudioContext, out: AudioNode, power: number) => void> = {
  impact(c, out, p) {
    const k = rnd(0.9, 1.1);
    tone(c, out, { from: 150 * k, to: 48, dur: 0.16 + p * 0.1, gain: 0.55 + p * 0.35 });
    hiss(c, out, {
      type: 'lowpass',
      freq: 1800 + p * 2000,
      to: 300,
      dur: 0.09 + p * 0.05,
      gain: 0.35 + p * 0.3,
    });
    hiss(c, out, { type: 'bandpass', freq: 3200 * k, dur: 0.025, gain: 0.25, q: 2 });
  },
  crit(c, out) {
    KIT.impact(c, out, 1);
    tone(c, out, { type: 'triangle', from: 1900, to: 1500, dur: 0.35, gain: 0.18, at: 0.01 });
    tone(c, out, { type: 'triangle', from: 2850, to: 2300, dur: 0.3, gain: 0.12, at: 0.01 });
  },
  wall(c, out, p) {
    tone(c, out, { from: 110, to: 60, dur: 0.1, gain: 0.25 + p * 0.25 });
    hiss(c, out, { type: 'bandpass', freq: 700, dur: 0.06, gain: 0.15 + p * 0.15 });
  },
  explode(c, out) {
    tone(c, out, { from: 95, to: 28, dur: 0.75, gain: 0.95 });
    hiss(c, out, { type: 'lowpass', freq: 4500, to: 180, dur: 0.85, gain: 0.9, q: 0.7 });
    hiss(c, out, { type: 'highpass', freq: 2500, dur: 0.12, gain: 0.4 });
    for (let i = 0; i < 5; i++)
      hiss(c, out, {
        type: 'bandpass',
        freq: rnd(1500, 4000),
        at: 0.1 + i * rnd(0.05, 0.1),
        dur: 0.04,
        gain: 0.18,
        q: 3,
      });
  },
  whoosh(c, out) {
    hiss(c, out, { type: 'bandpass', freq: 400, to: 2600, dur: 0.32, gain: 0.45, attack: 0.08, q: 1.4 });
    tone(c, out, { type: 'sawtooth', from: 180, to: 420, dur: 0.3, gain: 0.06, lp: 900 });
  },
  'whoosh-in'(c, out) {
    hiss(c, out, { type: 'bandpass', freq: 2600, to: 300, dur: 0.45, gain: 0.35, attack: 0.15, q: 1.2 });
  },
  freeze(c, out) {
    hiss(c, out, { type: 'highpass', freq: 5000, dur: 0.5, gain: 0.25, attack: 0.02 });
    for (let i = 0; i < 6; i++)
      tone(c, out, { type: 'sine', from: rnd(2200, 4200), dur: 0.18, gain: 0.08, at: i * 0.045 });
    tone(c, out, { from: 260, to: 180, dur: 0.25, gain: 0.25 });
  },
  heal(c, out) {
    [660, 880, 1320].forEach((f, i) =>
      tone(c, out, { type: 'sine', from: f, dur: 0.35, gain: 0.12, at: i * 0.07, attack: 0.02 }),
    );
    tone(c, out, { type: 'triangle', from: 1760, dur: 0.45, gain: 0.05, at: 0.2, attack: 0.03 });
  },
  crack(c, out) {
    hiss(c, out, { type: 'bandpass', freq: 2800, dur: 0.05, gain: 0.6, q: 1.5 });
    hiss(c, out, { type: 'bandpass', freq: 1400, dur: 0.12, gain: 0.45, at: 0.03 });
    tone(c, out, { from: 220, to: 80, dur: 0.22, gain: 0.45 });
  },
  shockwave(c, out) {
    tone(c, out, { from: 70, to: 35, dur: 0.6, gain: 0.85, attack: 0.03 });
    hiss(c, out, { type: 'lowpass', freq: 600, to: 120, dur: 0.55, gain: 0.55, attack: 0.02 });
    tone(c, out, { type: 'sawtooth', from: 140, to: 60, dur: 0.4, gain: 0.08, lp: 500 });
  },
  pop(c, out) {
    tone(c, out, { from: rnd(380, 460), to: 1300, dur: 0.07, gain: 0.35 });
    hiss(c, out, { type: 'highpass', freq: 3000, dur: 0.04, gain: 0.2 });
  },
  twang(c, out) {
    tone(c, out, { type: 'triangle', from: 260, to: 170, dur: 0.22, gain: 0.3 });
    tone(c, out, { type: 'sawtooth', from: 520, to: 340, dur: 0.12, gain: 0.06, lp: 1500 });
    hiss(c, out, { type: 'bandpass', freq: 3500, dur: 0.12, gain: 0.15, at: 0.02, q: 2 });
  },
  zip(c, out) {
    tone(c, out, { type: 'sawtooth', from: 280, to: 1400, dur: 0.16, gain: 0.12, lp: 2200 });
    hiss(c, out, { type: 'bandpass', freq: 1200, to: 4000, dur: 0.16, gain: 0.25 });
  },
  shing(c, out) {
    hiss(c, out, { type: 'highpass', freq: 5500, dur: 0.14, gain: 0.35 });
    tone(c, out, { type: 'triangle', from: 3200, to: 2600, dur: 0.18, gain: 0.08 });
  },
  gacha(c, out) {
    for (let i = 0; i < 6; i++)
      hiss(c, out, { type: 'bandpass', freq: 2000 + i * 250, at: i * 0.05, dur: 0.03, gain: 0.22, q: 4 });
    tone(c, out, { type: 'triangle', from: 1568, dur: 0.3, gain: 0.16, at: 0.32 });
    tone(c, out, { type: 'triangle', from: 2093, dur: 0.35, gain: 0.12, at: 0.38 });
  },
  roar(c, out) {
    KIT.crack(c, out, 1);
    tone(c, out, {
      type: 'sawtooth',
      from: 140,
      to: 70,
      dur: 0.6,
      gain: 0.25,
      lp: 700,
      at: 0.1,
      attack: 0.06,
    });
    tone(c, out, { type: 'square', from: 95, to: 55, dur: 0.6, gain: 0.1, lp: 400, at: 0.1, attack: 0.06 });
    hiss(c, out, { type: 'bandpass', freq: 500, dur: 0.6, gain: 0.25, at: 0.1, attack: 0.06 });
  },
  revive(c, out) {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone(c, out, { type: 'triangle', from: f, dur: 0.3, gain: 0.12, at: i * 0.06 }),
    );
    hiss(c, out, { type: 'highpass', freq: 6000, dur: 0.6, gain: 0.12, attack: 0.1 });
  },
  ko(c, out) {
    KIT.explode(c, out, 1);
    [784, 659, 523].forEach((f, i) =>
      tone(c, out, { type: 'triangle', from: f, dur: 0.5, gain: 0.16, at: 0.35 + i * 0.12 }),
    );
  },
  beep(c, out) {
    tone(c, out, { type: 'square', from: 660, dur: 0.12, gain: 0.08, lp: 2000 });
    tone(c, out, { from: 660, dur: 0.18, gain: 0.18 });
  },
  go(c, out) {
    [523, 659, 784].forEach((f) =>
      tone(c, out, { type: 'sawtooth', from: f, dur: 0.45, gain: 0.07, lp: 2400 }),
    );
    tone(c, out, { from: 1047, dur: 0.4, gain: 0.15 });
    KIT.whoosh(c, out, 1);
  },
  cheer(c, out) {
    hiss(c, out, { type: 'bandpass', freq: 900, to: 1800, dur: 0.14, gain: 0.2, attack: 0.02 });
    tone(c, out, { from: 300, to: 520, dur: 0.1, gain: 0.12 });
  },
  alarm(c, out) {
    for (let i = 0; i < 3; i++)
      tone(c, out, { type: 'sawtooth', from: 440, to: 330, dur: 0.2, gain: 0.08, lp: 1400, at: i * 0.26 });
  },
  zap(c, out) {
    tone(c, out, { type: 'sawtooth', from: 1800, to: 120, dur: 0.22, gain: 0.18, lp: 5000 });
    for (let i = 0; i < 6; i++)
      hiss(c, out, { type: 'highpass', freq: rnd(3000, 7000), at: i * 0.025, dur: 0.03, gain: 0.3 });
    tone(c, out, { from: 90, to: 50, dur: 0.2, gain: 0.4, at: 0.02 });
  },
  boo(c, out) {
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const lfo = c.createOscillator();
    const depth = c.createGain();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t0);
    osc.frequency.exponentialRampToValueAtTime(260, t0 + 0.6);
    lfo.frequency.value = 7;
    depth.gain.value = 25;
    lfo.connect(depth).connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
    osc.connect(g).connect(out);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + 0.7);
    lfo.stop(t0 + 0.7);
  },
  laser(c, out) {
    tone(c, out, { type: 'sawtooth', from: 220, to: 880, dur: 0.12, gain: 0.08, lp: 3000 });
    tone(c, out, { type: 'square', from: 880, to: 840, dur: 0.75, gain: 0.05, lp: 2400, at: 0.1 });
    tone(c, out, { from: 1760, to: 1700, dur: 0.75, gain: 0.05, at: 0.1 });
  },
  rewind(c, out) {
    tone(c, out, { type: 'triangle', from: 1400, to: 300, dur: 0.45, gain: 0.14 });
    hiss(c, out, { type: 'bandpass', freq: 4000, to: 600, dur: 0.45, gain: 0.2, q: 2 });
    tone(c, out, { type: 'triangle', from: 660, dur: 0.25, gain: 0.12, at: 0.45 });
  },
  bell(c, out) {
    // A bright strike with inharmonic partials and a long ring.
    for (const [f, gain] of [
      [880, 0.12],
      [1320, 0.06],
      [2210, 0.04],
    ] as const)
      tone(c, out, { from: f, dur: 1.1, gain });
  },
  drum(c, out) {
    tone(c, out, { from: 150, to: 55, dur: 0.22, gain: 0.3 });
    hiss(c, out, { type: 'lowpass', freq: 900, dur: 0.08, gain: 0.25 });
  },
  magic(c, out) {
    [784, 988, 1175, 1568].forEach((f, i) =>
      tone(c, out, { type: 'triangle', from: f, dur: 0.18, gain: 0.08, at: i * 0.05 }),
    );
    hiss(c, out, { type: 'highpass', freq: 5000, dur: 0.3, gain: 0.08 });
  },
  bite(c, out) {
    hiss(c, out, { type: 'bandpass', freq: 1800, dur: 0.06, gain: 0.3, q: 3 });
    tone(c, out, { type: 'square', from: 300, to: 90, dur: 0.1, gain: 0.12, lp: 1500 });
  },
  coin(c, out) {
    tone(c, out, { type: 'square', from: 988, dur: 0.07, gain: 0.07, lp: 4000 });
    tone(c, out, { type: 'square', from: 1319, dur: 0.2, gain: 0.07, lp: 4000, at: 0.07 });
  },
  eye(c, out) {
    // A bright anime "kiiin": high shimmering ring over a rising sweep.
    tone(c, out, { from: 2400, to: 2650, dur: 0.6, gain: 0.07 });
    tone(c, out, { from: 3600, to: 3900, dur: 0.45, gain: 0.04, at: 0.02 });
    tone(c, out, { type: 'triangle', from: 600, to: 1800, dur: 0.18, gain: 0.08 });
    hiss(c, out, { type: 'highpass', freq: 6000, dur: 0.25, gain: 0.07 });
  },
  charge(c, out) {
    // Power gathering: a rising hum with a shimmer on top.
    tone(c, out, { type: 'sawtooth', from: 110, to: 440, dur: 1.2, gain: 0.06, lp: 1600 });
    tone(c, out, { from: 880, to: 1760, dur: 1.2, gain: 0.04 });
    hiss(c, out, { type: 'bandpass', freq: 800, to: 5000, dur: 1.2, gain: 0.08, q: 3 });
  },
  blast(c, out) {
    // The wave lets go: a deep boom under a roaring sweep.
    tone(c, out, { from: 120, to: 40, dur: 0.7, gain: 0.35 });
    tone(c, out, { type: 'sawtooth', from: 900, to: 200, dur: 0.6, gain: 0.07, lp: 2500 });
    hiss(c, out, { type: 'lowpass', freq: 3000, to: 400, dur: 0.8, gain: 0.35 });
  },
  splat(c, out) {
    hiss(c, out, { type: 'lowpass', freq: 900, to: 300, dur: 0.25, gain: 0.35 });
    tone(c, out, { from: 220, to: 90, dur: 0.18, gain: 0.15 });
  },
  boing(c, out) {
    tone(c, out, { type: 'triangle', from: 180, to: 620, dur: 0.25, gain: 0.15 });
    tone(c, out, { from: 360, to: 900, dur: 0.2, gain: 0.05, at: 0.03 });
  },
  shield(c, out) {
    tone(c, out, { type: 'triangle', from: 500, to: 1000, dur: 0.25, gain: 0.1 });
    tone(c, out, { from: 1500, dur: 0.5, gain: 0.05, at: 0.05 });
  },
  shunpo(c, out) {
    // A sidestep "fwip": a fast noise zip and a dropping tone, then a sharp blade ring.
    hiss(c, out, { type: 'bandpass', freq: 3000, to: 900, dur: 0.09, gain: 0.35, q: 1.5 });
    tone(c, out, { type: 'sawtooth', from: 1400, to: 300, dur: 0.08, gain: 0.05, lp: 3000 });
    tone(c, out, { from: 3100, dur: 0.35, gain: 0.06, at: 0.1 });
    tone(c, out, { from: 4650, dur: 0.25, gain: 0.03, at: 0.1 });
    tone(c, out, { from: 90, to: 45, dur: 0.25, gain: 0.25, at: 0.1 });
  },
  select(c, out) {
    tone(c, out, { type: 'triangle', from: 520, to: 780, dur: 0.09, gain: 0.18 });
    tone(c, out, { from: 1040, dur: 0.08, gain: 0.08, at: 0.04 });
  },
};

/** Play a sound from the kit. `power` (0–1) scales impacts. */
export function sfx(audio: AudioService, name: Sfx, power = 0.5) {
  if (!(audio.enabled?.() ?? false)) return;
  const m = bus();
  if (!m) return;
  const now = m.c.currentTime;
  if (now - (lastAt[name] ?? -1) < (GAP[name] ?? 0.02)) return;
  lastAt[name] = now;
  KIT[name](m.c, m.out, Math.max(0, Math.min(1, power)));
}
