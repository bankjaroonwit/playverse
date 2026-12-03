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
 * Plays short clips of a preview with one shared <audio> element. `play` must be
 * called from a tap (browsers, iOS especially, only start sound on a user gesture).
 */
export class ClipPlayer {
  private audio = new Audio();
  private start = 0;
  private stopAt = Number.POSITIVE_INFINITY;
  private readonly onTime = () => {
    if (this.audio.currentTime >= this.stopAt) this.audio.pause();
  };

  constructor() {
    this.audio.preload = 'auto';
    this.audio.addEventListener('timeupdate', this.onTime);
  }

  /** Start fetching a preview ahead of time. */
  load(url: string): void {
    if (this.audio.src !== url) this.audio.src = url;
  }

  /** Play `seconds` from `from` seconds into the preview (call from a tap). */
  async clip(url: string, from: number, seconds: number): Promise<void> {
    this.load(url);
    this.start = from;
    this.stopAt = from + seconds;
    this.audio.currentTime = from;
    await this.audio.play();
  }

  /** Replay the same clip from its start, longer this time. */
  async replay(seconds: number): Promise<void> {
    this.stopAt = this.start + seconds;
    this.audio.currentTime = this.start;
    await this.audio.play();
  }

  /** Play on to the end of the preview (the reveal). */
  async playOn(): Promise<void> {
    this.stopAt = Number.POSITIVE_INFINITY;
    await this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  dispose(): void {
    this.audio.pause();
    this.audio.removeEventListener('timeupdate', this.onTime);
    this.audio.removeAttribute('src');
    this.audio.load();
  }
}
