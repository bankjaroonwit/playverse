import { audioContext } from '@/core/services';
import type { Part } from './logic';

/**
 * Plays a round of Missing Piece through Web Audio: stretches of an Apple Music preview
 * scheduled on the audio clock (so the hole and the clips land exactly), optionally
 * reversed or sped up, plus radio static. Web Audio rather than <audio> for the same
 * reason as ClipPlayer (_shared/itunes.ts): on iPhone a media element takes over the
 * lock screen / Dynamic Island. An analyser feeds the on-screen equaliser.
 */
export class SnippetPlayer {
  private cache = new Map<string, Promise<AudioBuffer>>();
  private durations = new Map<string, number>();
  private nodes: AudioScheduledSourceNode[] = [];
  private out: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private t0 = 0;
  private gen = 0;
  private disposed = false;

  private ctx(): AudioContext {
    const c = audioContext();
    if (!c) throw new Error('Web Audio unavailable');
    return c;
  }

  /** Fetch and decode a preview (kept for the last few songs). */
  load(url: string): Promise<AudioBuffer> {
    let b = this.cache.get(url);
    if (!b) {
      b = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`preview ${r.status}`);
          return r.arrayBuffer();
        })
        .then((data) => this.ctx().decodeAudioData(data))
        .then((buf) => {
          this.durations.set(url, buf.duration);
          return buf;
        });
      b.catch(() => this.cache.delete(url));
      if (this.cache.size >= 3) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(url, b);
    }
    return b;
  }

  /** Length of a loaded preview in seconds, once decoded. */
  duration(url: string): number | undefined {
    return this.durations.get(url);
  }

  /**
   * Play parts of a preview, timed from now. Call from a tap: the audio context is
   * resumed before anything is awaited (iOS needs the gesture). Resolves to true once
   * the sound is scheduled, false if it was stopped or replaced meanwhile.
   */
  async play(url: string, parts: readonly Part[]): Promise<boolean> {
    const c = this.ctx();
    const gen = ++this.gen;
    if (c.state !== 'running') void c.resume();
    this.stopNodes();
    const buf = await this.load(url);
    if (this.disposed || gen !== this.gen) return false;
    if (c.state !== 'running') await c.resume();
    if (this.disposed || gen !== this.gen) return false;
    this.stopNodes();
    const out = this.output(c);
    this.t0 = c.currentTime + 0.06;
    for (const p of parts) this.schedule(c, out, buf, p);
    return true;
  }

  /** Seconds since the current schedule started (negative just before it starts). */
  elapsed(): number {
    const c = audioContext();
    return c ? c.currentTime - this.t0 : 0;
  }

  /** Equaliser levels 0–1 for `n` bars (silence when nothing plays). */
  levels(n: number): number[] {
    if (!this.analyser || !this.bins || !this.nodes.length) return Array<number>(n).fill(0);
    this.analyser.getByteFrequencyData(this.bins);
    // Log-spaced bands (music lives low), with higher bands lifted so every bar moves.
    const usable = Math.floor(this.bins.length * 0.75);
    return Array.from({ length: n }, (_, i) => {
      const edge = (x: number) => Math.floor(2 + ((usable - 2) * (2 ** ((6 * x) / n) - 1)) / 63);
      const a = edge(i);
      const b = Math.max(a + 1, edge(i + 1));
      let sum = 0;
      for (let k = a; k < b; k++) sum += this.bins![k]!;
      const v = sum / (b - a) / 255;
      return Math.min(1, v * (0.75 + (1.4 * i) / n));
    });
  }

  stop(): void {
    this.gen++;
    this.stopNodes();
  }

  dispose(): void {
    this.disposed = true;
    this.stop();
    this.cache.clear();
    this.out?.disconnect();
    this.analyser?.disconnect();
  }

  private output(c: AudioContext): GainNode {
    if (!this.out) {
      this.out = c.createGain();
      this.analyser = c.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.7;
      this.bins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.out.connect(this.analyser);
      this.analyser.connect(c.destination);
    }
    return this.out;
  }

  private schedule(c: AudioContext, out: GainNode, song: AudioBuffer, p: Part) {
    const when = this.t0 + p.at;
    const src = c.createBufferSource();
    let length: number;
    if (p.noise) {
      src.buffer = this.noise(c);
      src.loop = true;
      length = p.dur;
    } else if (p.reverse) {
      src.buffer = reversed(c, song, p.from, p.dur);
      length = p.dur / p.rate;
    } else {
      src.buffer = song;
      length = p.dur / p.rate;
    }
    src.playbackRate.value = p.rate;
    // Short fades so clips start and stop without clicks.
    const g = c.createGain();
    const peak = p.noise ? 0.35 : 1;
    const fade = Math.min(0.02, length / 4);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + fade);
    g.gain.setValueAtTime(peak, when + length - fade);
    g.gain.linearRampToValueAtTime(0, when + length);
    src.connect(g).connect(out);
    if (p.noise) src.start(when, 0);
    else if (p.reverse) src.start(when, 0, p.dur);
    else src.start(when, Math.min(p.from, Math.max(0, song.duration - 0.05)), p.dur);
    src.stop(when + length + 0.01);
    src.onended = () => {
      g.disconnect();
      this.nodes = this.nodes.filter((n) => n !== src);
    };
    this.nodes.push(src);
  }

  private noise(c: AudioContext): AudioBuffer {
    if (!this.noiseBuf) {
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = buf.getChannelData(0);
      // Crackly radio static: white noise with random dropouts.
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.08 ? 0.2 : 1);
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
  }

  private stopNodes() {
    for (const n of this.nodes) {
      n.onended = null;
      try {
        n.stop();
      } catch {
        // not started yet or already stopped
      }
      n.disconnect();
    }
    this.nodes = [];
  }
}

/** A stretch of the song, backwards. */
function reversed(c: AudioContext, song: AudioBuffer, from: number, dur: number): AudioBuffer {
  const sr = song.sampleRate;
  const start = Math.max(0, Math.floor(from * sr));
  const len = Math.max(1, Math.min(Math.floor(dur * sr), song.length - start));
  const out = c.createBuffer(song.numberOfChannels, len, sr);
  for (let ch = 0; ch < song.numberOfChannels; ch++) {
    const src = song.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < len; i++) dst[i] = src[start + len - 1 - i]!;
  }
  return out;
}
