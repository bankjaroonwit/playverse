import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CLIP_STAGES,
  STAGE_POINTS,
  addPoints,
  clipOffset,
  djSchedule,
  lyricPoints,
  musicResult,
  pickSongs,
  replacementSong,
  soloChoices,
} from './music';
import { bestLyrics } from './lyrics';
import { SONGS, songPool } from './songs';

describe('song catalogue', () => {
  it('has unique iTunes track ids and both Thai and international hits', () => {
    expect(new Set(SONGS.map((s) => s.itunes)).size).toBe(SONGS.length);
    for (const s of SONGS) {
      expect(Number.isInteger(s.itunes) && s.itunes > 0).toBe(true);
      expect(s.title.trim() && s.artist.trim()).toBeTruthy();
    }
    expect(songPool('th').length).toBeGreaterThanOrEqual(50);
    expect(songPool('intl').length).toBeGreaterThanOrEqual(100);
    expect(songPool('mix')).toHaveLength(SONGS.length);
  });

  it('spans many years of international charts', () => {
    const years = new Set(songPool('intl').map((s) => s.year));
    expect(Math.min(...[...years].map(Number))).toBeLessThanOrEqual(1985);
    expect(Math.max(...[...years].map(Number))).toBeGreaterThanOrEqual(2024);
    expect(years.size).toBeGreaterThanOrEqual(40);
  });
});

describe('music game rules', () => {
  it('everyone is DJ the same number of times, in turn (Lyric Guess)', () => {
    expect(djSchedule(3, 2)).toEqual([0, 1, 2, 0, 1, 2]);
  });

  it('picks songs without repeats until the pool runs out', () => {
    const pool = songPool('mix');
    const picked = pickSongs(createRng(1), pool, 40);
    expect(new Set(picked.map((s) => s.itunes)).size).toBe(40);
    expect(pickSongs(createRng(1), pool.slice(0, 3), 5)).toHaveLength(5);
  });

  it('replaces a skipped song with an unused one', () => {
    const pool = songPool('intl').slice(0, 3);
    const used = new Set([pool[0]!.itunes, pool[1]!.itunes]);
    expect(replacementSong(createRng(2), pool, used)!.itunes).toBe(pool[2]!.itunes);
    used.add(pool[2]!.itunes);
    expect(replacementSong(createRng(2), pool, used)).toBeNull();
  });

  it('scores earlier guesses higher', () => {
    expect(CLIP_STAGES).toEqual([2, 5, 10]);
    expect(STAGE_POINTS).toEqual([3, 2, 1]);
    expect(lyricPoints(4_000)).toBe(3);
    expect(lyricPoints(15_000)).toBe(2);
    expect(lyricPoints(29_000)).toBe(1);
  });

  it('adds points and ranks the most points first', () => {
    const t = addPoints({ a: 1, b: 0 }, { b: 3 });
    expect(t).toEqual({ a: 1, b: 3 });
    expect(musicResult(t, 4).rankings[0]!.playerId).toBe('b');
  });

  it('clips fit inside the 30-second preview', () => {
    const rng = createRng(4);
    for (let i = 0; i < 100; i++) {
      const at = clipOffset(rng);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at + CLIP_STAGES[CLIP_STAGES.length - 1]!).toBeLessThanOrEqual(30);
    }
  });

  it('solo choices: the answer plus three different songs', () => {
    const pool = songPool('mix');
    const answer = pool[5]!;
    const c = soloChoices(createRng(6), pool, answer);
    expect(c).toHaveLength(4);
    expect(c.filter((s) => s.itunes === answer.itunes)).toHaveLength(1);
    expect(new Set(c.map((s) => s.itunes)).size).toBe(4);
  });
});

describe('lyrics picker', () => {
  const r = (trackName: string, artistName: string, plainLyrics: string | null) => ({
    trackName,
    artistName,
    plainLyrics,
  });

  it('prefers the matching title by the right artist', () => {
    const results = [
      r('Song A', 'Someone Else', 'wrong artist'),
      r('Song A (Live)', 'The Band', 'live version'),
      r('Song A', 'The Band', 'right one'),
    ];
    expect(bestLyrics(results, 'Song A', 'The Band ft. Guest')).toBe('right one');
  });

  it('falls back to the same title by anyone, and null when nothing matches', () => {
    expect(bestLyrics([r('Song A', 'Other', 'fallback')], 'Song A', 'Thai Name')).toBe('fallback');
    expect(
      bestLyrics([r('Song B', 'The Band', 'nope'), r('Song A', 'The Band', null)], 'Song A', 'The Band'),
    ).toBeNull();
  });
});
