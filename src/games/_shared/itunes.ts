/**
 * Song previews for the music games: the official 30-second previews that Apple
 * provides through the public iTunes Search API (free, no key). The app stores only
 * track ids (see songs.ts); preview URLs are looked up fresh each game because they
 * can change. Audio only — nothing on screen gives the answer away.
 */
export interface Preview {
  url: string;
  artwork: string;
  /** Link to the track on Apple Music (shown on the reveal, as Apple asks). */
  link: string;
}

import { audioContext } from '@/core/services';

const LOOKUP = 'https://itunes.apple.com/lookup';

/** Look up preview URLs for up to 200 tracks in one request. Throws when offline. */
export async function lookupPreviews(ids: readonly number[], country = 'th'): Promise<Map<number, Preview>> {
  const out = new Map<number, Preview>();
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    const res = await fetch(`${LOOKUP}?id=${batch.join(',')}&country=${country}&entity=song`);
    if (!res.ok) throw new Error(`itunes ${res.status}`);
    const json = (await res.json()) as {
      results: { trackId?: number; previewUrl?: string; artworkUrl100?: string; trackViewUrl?: string }[];
    };
    for (const r of json.results) {
      if (r.trackId && r.previewUrl)
        out.set(r.trackId, {
          url: r.previewUrl,
          artwork: (r.artworkUrl100 ?? '').replace('100x100', '300x300'),
          link: r.trackViewUrl ?? '',
        });
    }
  }
  return out;
}

/**
 * Plays short clips of a preview through Web Audio. Not an <audio> element on purpose:
 * on iPhone a playing media element becomes "Now Playing" media — it shows in the
 * Dynamic Island / lock screen, and tapping it opens Safari instead of the game.
 * Web Audio plays inside the page only. `clip` must be called from a tap (browsers,
 * iOS especially, only start sound on a user gesture).
 *
 * Note: like the app's sound effects, Web Audio follows the iPhone's silent switch.
 */
/** Troublemaker effects for the guessing clips (the reveal always plays the real song). */
export interface ClipFx {
  /** Playback speed (and pitch): 1 = normal. */
  rate: number;
  /** Play the clip backwards. */
  reverse: boolean;
  /** Muffle it, as if heard through a wall. */
  muffle: boolean;
}

export const PLAIN_FX: ClipFx = { rate: 1, reverse: false, muffle: false };

export class ClipPlayer {
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private reversedBufs = new Map<string, AudioBuffer>();
  private url = '';
  private source: AudioBufferSourceNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private out: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  /** Where the current clip started in the preview, for replays. */
  private start = 0;
  /** Playback position bookkeeping: preview second at context time `since`. */
  private from = 0;
  private since = 0;
  private rate = 1;
  private stopAt = Number.POSITIVE_INFINITY;
  private disposed = false;
  /** Bumped by every play/pause, so a clip still loading can't start after a pause. */
  private gen = 0;
  private fx: ClipFx = PLAIN_FX;

  private ctx(): AudioContext {
    const c = audioContext();
    if (!c) throw new Error('Web Audio unavailable');
    return c;
  }

  private buffer(url: string): Promise<AudioBuffer> {
    let b = this.buffers.get(url);
    if (!b) {
      b = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`preview ${r.status}`);
          return r.arrayBuffer();
        })
        .then((data) => this.ctx().decodeAudioData(data));
      b.catch(() => this.buffers.delete(url));
      // Keep only a few decoded previews (each is a few MB of samples).
      if (this.buffers.size >= 3) {
        const old = this.buffers.keys().next().value!;
        this.buffers.delete(old);
        this.reversedBufs.delete(old);
      }
      this.buffers.set(url, b);
    }
    return b;
  }

  /** Start fetching a preview ahead of time. */
  load(url: string): void {
    void this.buffer(url).catch(() => undefined);
  }

  /** Effects for the next clips and replays (not for playOn, the reveal). */
  setFx(fx: ClipFx): void {
    this.fx = fx;
  }

  /** Equaliser levels 0–1 for `n` bars (zeros when nothing plays). */
  levels(n: number): number[] {
    if (!this.analyser || !this.bins || !this.source) return Array<number>(n).fill(0);
    this.analyser.getByteFrequencyData(this.bins);
    const usable = Math.floor(this.bins.length * 0.75);
    const edge = (x: number) => Math.floor(2 + ((usable - 2) * (2 ** ((6 * x) / n) - 1)) / 63);
    return Array.from({ length: n }, (_, i) => {
      const a = edge(i);
      const b = Math.max(a + 1, edge(i + 1));
      let sum = 0;
      for (let k = a; k < b; k++) sum += this.bins![k]!;
      return Math.min(1, (sum / (b - a) / 255) * (0.75 + (1.4 * i) / n));
    });
  }

  /** Is a clip sounding right now? */
  get playing(): boolean {
    return !!this.source;
  }

  /** Current position in the preview, in seconds. */
  private position(): number {
    if (!this.source) return this.from;
    const at = this.from + (this.ctx().currentTime - this.since) * this.rate;
    return Math.min(at, this.stopAt);
  }

  private output(c: AudioContext): AudioNode {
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

  private stopSource() {
    if (!this.source) return;
    this.from = this.position();
    this.source.onended = null;
    try {
      this.source.stop();
    } catch {
      // already stopped
    }
    this.source.disconnect();
    this.filter?.disconnect();
    this.filter = null;
    this.source = null;
  }

  private async playFrom(url: string, from: number, stopAt: number, plain = false): Promise<void> {
    const c = this.ctx();
    const gen = ++this.gen;
    // Resume inside the tap, before any await (iOS needs the gesture).
    if (c.state !== 'running') void c.resume();
    this.stopSource();
    this.url = url;
    this.from = from;
    this.stopAt = stopAt;
    const buf = await this.buffer(url);
    if (this.disposed || gen !== this.gen) return;
    if (c.state !== 'running') await c.resume();
    if (this.disposed || gen !== this.gen) return;
    this.stopSource();
    this.from = from;
    const fx = plain ? PLAIN_FX : this.fx;
    const src = c.createBufferSource();
    const length = Number.isFinite(stopAt) ? Math.max(0, stopAt - from) : undefined;
    // Backwards: the same stretch of song, played from its end to its start.
    let offset = from;
    if (fx.reverse && length !== undefined) {
      src.buffer = this.reversedBuffer(c, url, buf);
      offset = Math.max(0, buf.duration - stopAt);
    } else src.buffer = buf;
    src.playbackRate.value = fx.rate;
    this.rate = fx.rate;
    let node: AudioNode = src;
    if (fx.muffle) {
      this.filter = c.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 420;
      this.filter.Q.value = 6;
      node = src.connect(this.filter);
    }
    node.connect(this.output(c));
    src.onended = () => {
      if (this.source !== src) return;
      this.from = this.position();
      this.source = null;
    };
    this.since = c.currentTime;
    this.source = src;
    // Two arguments when playing to the end: older Safari treats an explicit undefined length as 0.
    if (length === undefined) src.start(0, offset);
    else src.start(0, offset, length);
  }

  private reversedBuffer(c: AudioContext, url: string, buf: AudioBuffer): AudioBuffer {
    let r = this.reversedBufs.get(url);
    if (!r) {
      r = c.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const a = buf.getChannelData(ch);
        const b = r.getChannelData(ch);
        for (let i = 0, n = a.length; i < n; i++) b[i] = a[n - 1 - i]!;
      }
      this.reversedBufs.set(url, r);
    }
    return r;
  }

  /** Play `seconds` from `from` seconds into the preview (call from a tap). */
  async clip(url: string, from: number, seconds: number): Promise<void> {
    this.start = from;
    await this.playFrom(url, from, from + seconds);
  }

  /** Replay the same clip from its start, longer this time. */
  async replay(seconds: number): Promise<void> {
    await this.playFrom(this.url, this.start, this.start + seconds);
  }

  /** Play on to the end of the preview (the reveal), always as the real song. */
  async playOn(): Promise<void> {
    const plainBefore = this.fx === PLAIN_FX;
    const at = plainBefore ? this.position() : this.start;
    await this.playFrom(this.url, at, Number.POSITIVE_INFINITY, true);
  }

  pause(): void {
    this.gen++;
    this.stopSource();
  }

  dispose(): void {
    this.disposed = true;
    this.stopSource();
    this.buffers.clear();
    this.reversedBufs.clear();
    this.out?.disconnect();
    this.analyser?.disconnect();
  }
}
