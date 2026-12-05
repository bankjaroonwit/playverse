import { audioContext } from './audio';

/**
 * The app's own music, synthesized with Web Audio like the sound effects: a short
 * intro jingle for opening the app and a light looping tune for the menus. Original
 * and generated on the device, so there are no files to download or license.
 */

const BPM = 112;
/** One step is an eighth note. */
const STEP = 60 / BPM / 2;
const STEPS_PER_BAR = 8;

/** Eight bars: C Am F G | C Em F G (MIDI notes of each chord: root, third, fifth). */
const CHORDS: readonly (readonly [number, number, number])[] = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
  [60, 64, 67],
  [52, 55, 59],
  [53, 57, 60],
  [55, 59, 62],
];
/** Melody per bar, as indexes into [root, third, fifth, octave]; null is a rest. */
const MOTIF_A = [0, 2, 1, 2, 3, 2, 1, null] as const;
const MOTIF_B = [3, null, 2, 1, 2, null, 0, 1] as const;
export const LOOP_STEPS = CHORDS.length * STEPS_PER_BAR;

export interface MusicStep {
  /** MIDI note of the melody, or null for a rest. */
  melody: number | null;
  /** MIDI note of the bass, or null. */
  bass: number | null;
  hat: boolean;
}

/** What plays on step `i` of the loop (pure, unit-tested). */
export function musicStep(i: number): MusicStep {
  const s = ((i % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS;
  const bar = Math.floor(s / STEPS_PER_BAR);
  const beat = s % STEPS_PER_BAR;
  const chord = CHORDS[bar]!;
  const tones = [chord[0], chord[1], chord[2], chord[0] + 12];
  // Second half of each four bars answers the first with the other motif.
  const idx = (bar % 4 < 2 ? MOTIF_A : MOTIF_B)[beat]!;
  return {
    melody: idx === null ? null : tones[idx]! + 12,
    bass: beat === 0 || beat === 4 ? chord[0] - 24 : beat === 6 ? chord[2] - 24 : null,
    hat: beat % 2 === 1,
  };
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function tone(
  c: AudioContext,
  out: AudioNode,
  midi: number,
  at: number,
  dur: number,
  type: OscillatorType,
  level: number,
) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq(midi), at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

let noise: AudioBuffer | null = null;
function hat(c: AudioContext, out: AudioNode, at: number, level: number) {
  if (!noise) {
    noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  const hp = c.createBiquadFilter();
  const g = c.createGain();
  src.buffer = noise;
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  g.gain.setValueAtTime(level, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
  src.connect(hp).connect(g).connect(out);
  src.start(at);
  src.stop(at + 0.05);
}

/** Length of the intro jingle in seconds. */
export const INTRO_SECONDS = 1.6;

/** The opening jingle: a rising arpeggio, a bass hit and a sparkle. */
export function playIntro(): void {
  const c = audioContext();
  if (!c || c.state !== 'running') return;
  const out = c.createGain();
  out.gain.value = 0.9;
  out.connect(c.destination);
  const t = c.currentTime + 0.02;
  [72, 76, 79, 84].forEach((m, i) => tone(c, out, m, t + i * 0.09, 0.16, 'square', 0.07));
  const hit = t + 0.4;
  for (const m of [60, 64, 67, 72]) tone(c, out, m, hit, 0.9, 'triangle', 0.12);
  // Bass "boom" sliding down.
  const boom = c.createOscillator();
  const bg = c.createGain();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(150, hit);
  boom.frequency.exponentialRampToValueAtTime(45, hit + 0.35);
  bg.gain.setValueAtTime(0.0001, hit);
  bg.gain.exponentialRampToValueAtTime(0.35, hit + 0.01);
  bg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.4);
  boom.connect(bg).connect(out);
  boom.start(hit);
  boom.stop(hit + 0.45);
  [91, 96, 100, 103].forEach((m, i) => tone(c, out, m, hit + 0.12 + i * 0.07, 0.25, 'sine', 0.05));
}

// Background loop: a lookahead scheduler queues notes a little ahead of time.
const LOOKAHEAD = 0.25;
let master: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextAt = 0;
let step = 0;

export function musicPlaying(): boolean {
  return timer !== null;
}

/** Start the menu music (quietly, fading in). Does nothing until audio is unlocked. */
export function startMusic(): void {
  const c = audioContext();
  if (!c || c.state !== 'running' || timer) return;
  master?.disconnect();
  master = c.createGain();
  master.gain.setValueAtTime(0.0001, c.currentTime);
  master.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 1.2);
  master.connect(c.destination);
  const out = master;
  nextAt = c.currentTime + 0.1;
  const tick = () => {
    while (nextAt < c.currentTime + LOOKAHEAD) {
      const s = musicStep(step);
      if (s.melody !== null) tone(c, out, s.melody, nextAt, STEP * 1.6, 'triangle', 0.09);
      if (s.bass !== null) tone(c, out, s.bass, nextAt, STEP * 1.8, 'sine', 0.22);
      if (s.hat) hat(c, out, nextAt, 0.025);
      nextAt += STEP;
      step += 1;
    }
  };
  tick();
  timer = setInterval(tick, 80);
}

/** Fade the music out and stop it. It continues from where it was on the next start. */
export function stopMusic(): void {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  const c = audioContext();
  const m = master;
  if (!c || !m) return;
  m.gain.cancelScheduledValues(c.currentTime);
  m.gain.setValueAtTime(Math.max(m.gain.value, 0.0001), c.currentTime);
  m.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
  setTimeout(() => m.disconnect(), 600);
}
