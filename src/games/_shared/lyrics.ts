/**
 * Lyrics for the Lyric Guess DJ, fetched at play time from LRCLIB (lrclib.net, a free
 * public lyrics database, no key). The app stores no lyrics itself — only the DJ sees
 * them, on their own screen, while it is their turn.
 */
const API = 'https://lrclib.net/api/search';

interface LrcResult {
  trackName?: string;
  artistName?: string;
  plainLyrics?: string | null;
  instrumental?: boolean;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/feat\..*|ft\..*/g, '')
    .replace(/[^a-z0-9฀-๿]/g, '');

/** Pick the result whose title matches, preferring the right artist. Exported for tests. */
export function bestLyrics(results: readonly LrcResult[], title: string, artist: string): string | null {
  const t = norm(title);
  const firstArtist = norm(artist.split(/ft\.|feat\.|&| x /i)[0] ?? artist);
  const withText = results.filter((r) => r.plainLyrics && !r.instrumental && norm(r.trackName ?? '') === t);
  const rank = (r: LrcResult) => {
    const a = norm(r.artistName ?? '');
    const artistOk = a.length > 0 && (a.includes(firstArtist) || firstArtist.includes(a));
    const studio = !/live|remix|karaoke|acoustic|version|session|cover/i.test(r.trackName ?? '');
    return (artistOk ? 2 : 0) + (studio ? 1 : 0);
  };
  const best = [...withText].sort((x, y) => rank(y) - rank(x))[0];
  return best?.plainLyrics?.trim() || null;
}

/** Lyrics for a song, or null when not found. Throws when offline. */
export async function fetchLyrics(title: string, artist: string): Promise<string | null> {
  const url = `${API}?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
  let first = await fetch(url);
  if (first.status === 429 || first.status >= 500) {
    // Busy: wait a moment and try once more.
    await new Promise((r) => setTimeout(r, 1500));
    first = await fetch(url);
  }
  if (!first.ok) throw new Error(`lrclib ${first.status}`);
  const found = bestLyrics((await first.json()) as LrcResult[], title, artist);
  if (found) return found;
  // Thai artists are often listed under their English names: try the title alone.
  const second = await fetch(`${API}?track_name=${encodeURIComponent(title)}`);
  if (!second.ok) return null;
  return bestLyrics((await second.json()) as LrcResult[], title, artist);
}

/** Lines like "[Chorus]", "(x2)" or "*" that are not lyrics. */
const NOT_A_LYRIC = /^[[(].*[\])]$|^[*\-–—.]+$/;

/**
 * Short passages the DJ can read from: runs of up to `size` lines inside one verse or
 * chorus. The DJ only ever sees one passage, never the whole song. Repeated passages
 * (a chorus sung three times) count once. Exported for tests.
 */
export function lyricPassages(text: string, size = 4): string[] {
  const stanzas: string[][] = [[]];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      if (stanzas[stanzas.length - 1]!.length) stanzas.push([]);
      continue;
    }
    if (!NOT_A_LYRIC.test(line)) stanzas[stanzas.length - 1]!.push(line);
  }
  const out: string[] = [];
  for (const st of stanzas) {
    if (!st.length) continue;
    for (let i = 0; i < st.length; i += size) {
      // Keep the last chunk of a verse full-length by sliding it back.
      const from = Math.max(0, Math.min(i, st.length - size));
      const passage = st.slice(from, from + size).join('\n');
      if (!out.includes(passage)) out.push(passage);
    }
  }
  return out;
}

/** Web search fallback when the database has no lyrics. */
export function lyricsSearchUrl(title: string, artist: string, locale: 'th' | 'en'): string {
  const q = `${locale === 'th' ? 'เนื้อเพลง' : 'lyrics'} ${title} ${artist}`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}
