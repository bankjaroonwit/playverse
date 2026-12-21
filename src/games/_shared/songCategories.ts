/**
 * The music games' song settings: language and genre, chosen together. Kept apart
 * from the song list (songs.ts) so the manifests, which load with the app, don't pull
 * in the catalogue. The language values 'th', 'intl' and 'mix' match older saved settings.
 */
export const SONG_LANGS = ['mix', 'th', 'intl'] as const;
export type SongLang = (typeof SONG_LANGS)[number];

/**
 * 'new', 'tiktok' and 'genz' are not genres of their own: they pick the hits of 2026,
 * the songs flagged as TikTok hits, and the hits of 2005–2015 (when Gen Z were kids).
 */
export const SONG_GENRES = [
  'all',
  'new',
  'tiktok',
  'genz',
  'pop',
  'rock',
  'hiphop',
  'country',
  'kpop',
] as const;
export type SongGenre = (typeof SONG_GENRES)[number];

const opt = (value: string, th: string, en: string) => ({ value, label: { th, en } });

/** Thai or international songs. */
export const SONGS_SETTING = {
  id: 'songs',
  label: { th: 'เพลงไทยหรือสากล', en: 'Thai or international' },
  options: [
    opt('mix', 'ผสม', 'Both'),
    opt('th', 'เพลงไทย', 'Thai'),
    opt('intl', 'เพลงสากล', 'International'),
  ],
  default: 'mix',
};

/** Genre, combined with the language above. */
export const GENRE_SETTING = {
  id: 'genre',
  label: { th: 'แนวเพลง', en: 'Genre' },
  options: [
    opt('all', 'ทุกแนว', 'All'),
    opt('new', '🆕 ฮิตปี 2026', '🆕 2026 hits'),
    opt('tiktok', '🔥 ฮิต TikTok วัยรุ่น', '🔥 TikTok hits'),
    opt('genz', '🧒 เพลงวัยเด็ก Gen Z (2005–2015)', '🧒 Gen Z childhood (2005–2015)'),
    opt('pop', 'ป๊อป', 'Pop'),
    opt('rock', 'ร็อก', 'Rock'),
    opt('hiphop', 'ฮิปฮอป / R&B', 'Hip-hop / R&B'),
    opt('country', 'ลูกทุ่ง หมอลำ / คันทรี', 'Luk thung / country'),
    opt('kpop', 'K-pop', 'K-pop'),
  ],
  default: 'all',
};
