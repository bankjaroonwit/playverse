/**
 * Sound effects synthesized with Web Audio — no audio files to download or cache
 * (D-013 recommendation). iOS needs a user gesture before audio can start, so call
 * unlockAudio() from the first tap. Every sound must have a visual equivalent.
 */
export type SoundName =
  | 'tap'
  | 'click'
  | 'score'
  | 'miss'
  | 'tick'
  | 'countdown'
  | 'go'
  | 'win'
  | 'handoff'
  | 'cock'
  | 'dryfire'
  | 'bang';

export interface AudioService {
  play(name: SoundName): void;
  /**
   * Whether sound is switched on right now. Games that synthesize their own effects
   * (on audioContext()) must check this so they respect the player's sound setting.
   */
  enabled?(): boolean;
}

interface Note {
  freq: number;
  dur: number;
  type?: OscillatorType;
  delay?: number;
  slideTo?: number;
  gain?: number;
  /** A burst of noise through a band-pass filter centred on `freq` (clicks, bangs). */
  noise?: boolean;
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
  /** Cartoon revolver: the hammer cocking (two quick metal clicks). */
  cock: [
    { freq: 2600, dur: 0.035, noise: true, gain: 0.5 },
    { freq: 3400, dur: 0.03, noise: true, delay: 0.07, gain: 0.45 },
  ],
  /** Empty chamber: a dry "click". */
  dryfire: [
    { freq: 3800, dur: 0.04, noise: true, gain: 0.7 },
    { freq: 1900, dur: 0.03, type: 'square', delay: 0.005, gain: 0.08 },
  ],
  /** The bang: a noise blast over a falling thump. */
  bang: [
    { freq: 900, dur: 0.55, noise: true, gain: 1 },
    { freq: 2400, dur: 0.18, noise: true, gain: 0.6 },
    { freq: 140, dur: 0.45, type: 'sine', slideTo: 38, gain: 0.7 },
  ],
};

let noiseBuffer: AudioBuffer | null = null;
function noiseFor(c: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== c.sampleRate) {
    noiseBuffer = c.createBuffer(1, Math.floor(c.sampleRate * 0.6), c.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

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
    if (n.noise) {
      const src = c.createBufferSource();
      const bp = c.createBiquadFilter();
      const g = c.createGain();
      src.buffer = noiseFor(c);
      bp.type = 'bandpass';
      bp.frequency.value = n.freq;
      bp.Q.value = 0.8;
      g.gain.setValueAtTime(n.gain ?? 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      src.connect(bp).connect(g).connect(c.destination);
      src.start(t);
      src.stop(t + n.dur + 0.02);
      continue;
    }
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
  return { play: (name) => isEnabled() && playSound(name), enabled: isEnabled };
}
