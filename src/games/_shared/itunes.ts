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
export class ClipPlayer {
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private url = '';
  private source: AudioBufferSourceNode | null = null;
  /** Where the current clip started in the preview, for replays. */
  private start = 0;
  /** Playback position bookkeeping: preview second at context time `since`. */
  private from = 0;
  private since = 0;
  private stopAt = Number.POSITIVE_INFINITY;
  private disposed = false;
  /** Bumped by every play/pause, so a clip still loading can't start after a pause. */
  private gen = 0;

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
      if (this.buffers.size >= 3) this.buffers.delete(this.buffers.keys().next().value!);
      this.buffers.set(url, b);
    }
    return b;
  }

  /** Start fetching a preview ahead of time. */
  load(url: string): void {
    void this.buffer(url).catch(() => undefined);
  }

  /** Current position in the preview, in seconds. */
  private position(): number {
    if (!this.source) return this.from;
    const at = this.from + (this.ctx().currentTime - this.since);
    return Math.min(at, this.stopAt);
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
    this.source = null;
  }

  private async playFrom(url: string, from: number, stopAt: number): Promise<void> {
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
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    const length = Number.isFinite(stopAt) ? Math.max(0, stopAt - from) : undefined;
    src.onended = () => {
      if (this.source !== src) return;
      this.from = this.position();
      this.source = null;
    };
    this.since = c.currentTime;
    this.source = src;
    // Two arguments when playing to the end: older Safari treats an explicit undefined length as 0.
    if (length === undefined) src.start(0, from);
    else src.start(0, from, length);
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

  /** Play on to the end of the preview (the reveal). */
  async playOn(): Promise<void> {
    const at = this.position();
    await this.playFrom(this.url, at, Number.POSITIVE_INFINITY);
  }

  pause(): void {
    this.gen++;
    this.stopSource();
  }

  dispose(): void {
    this.disposed = true;
    this.stopSource();
    this.buffers.clear();
  }
}
