/**
 * Sound effects synthesized with Web Audio — no audio files to download or cache
 * (D-013 recommendation). iOS needs a user gesture before audio can start, so call
 * unlockAudio() from the first tap. Every sound must have a visual equivalent.
 */
export type SoundName = 'tap' | 'click' | 'score' | 'miss' | 'tick' | 'countdown' | 'go' | 'win' | 'handoff';

export interface AudioService {
  play(name: SoundName): void;
}

interface Note {
  freq: number;
  dur: number;
  type?: OscillatorType;
  delay?: number;
  slideTo?: number;
  gain?: number;
}

const SOUNDS: Record<SoundName, Note[]> = {
  tap: [{ freq: 660, dur: 0.05, type: 'triangle', gain: 0.25 }],
  /** Menu buttons: a soft bubbly pop. */
  click: [{ freq: 520, dur: 0.07, type: 'sine', slideTo: 900, gain: 0.22 }],
  score: [
    { freq: 880, dur: 0.07, type: 'square', gain: 0.12 },
    { freq: 1320, dur: 0.09, type: 'square', delay: 0.06, gain: 0.12 },
  ],
  miss: [{ freq: 220, dur: 0.18, type: 'sawtooth', slideTo: 110, gain: 0.15 }],
  tick: [{ freq: 1000, dur: 0.03, type: 'sine', gain: 0.2 }],
  countdown: [{ freq: 520, dur: 0.12, type: 'square', gain: 0.12 }],
  go: [{ freq: 1040, dur: 0.25, type: 'square', gain: 0.14 }],
  win: [523, 659, 784, 1047].map((freq, i) => ({
    freq,
    dur: 0.14,
    type: 'triangle' as const,
    delay: i * 0.11,
    gain: 0.25,
  })),
  handoff: [
    { freq: 440, dur: 0.08, type: 'triangle', gain: 0.25 },
    { freq: 660, dur: 0.12, type: 'triangle', delay: 0.09, gain: 0.25 },
  ],
};

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  return ctx;
}

/** The app's shared Web Audio context (null where Web Audio is missing). */
export function audioContext(): AudioContext | null {
  return context();
}

/** Resume the audio context inside a user gesture (required on iOS/Safari). */
export function unlockAudio(): Promise<boolean> {
  const c = context();
  if (!c) return Promise.resolve(false);
  if (c.state === 'running') return Promise.resolve(true);
  return c.resume().then(
    () => (c.state as AudioContextState) === 'running',
    () => false,
  );
}

export function playSound(name: SoundName): void {
  const c = context();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;
  for (const n of SOUNDS[name]) {
    const t = now + (n.delay ?? 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = n.type ?? 'sine';
    osc.frequency.setValueAtTime(n.freq, t);
    if (n.slideTo) osc.frequency.exponentialRampToValueAtTime(n.slideTo, t + n.dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(n.gain ?? 0.2, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + n.dur + 0.02);
  }
}

export function createAudioService(isEnabled: () => boolean): AudioService {
  return { play: (name) => isEnabled() && playSound(name) };
}
