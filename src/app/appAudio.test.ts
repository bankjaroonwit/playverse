import { describe, expect, it } from 'vitest';
import { LOOP_STEPS, musicStep } from '@/core/services/music';
import { isGamePath, wantsMusic } from './appAudio';

describe('menu music', () => {
  const base = { enabled: true, unlocked: true, introPlaying: false, path: '/', hidden: false };

  it('plays on the menus once audio is unlocked and the intro has finished', () => {
    expect(wantsMusic(base)).toBe(true);
    expect(wantsMusic({ ...base, enabled: false })).toBe(false);
    expect(wantsMusic({ ...base, unlocked: false })).toBe(false);
    expect(wantsMusic({ ...base, introPlaying: true })).toBe(false);
    expect(wantsMusic({ ...base, hidden: true })).toBe(false);
  });

  it('stops on the game screen', () => {
    expect(isGamePath('/play/song-snap')).toBe(true);
    expect(isGamePath('/playverse/play/pok-deng')).toBe(true);
    expect(isGamePath('/games/song-snap')).toBe(false);
    expect(isGamePath('/players')).toBe(false);
    expect(wantsMusic({ ...base, path: '/play/song-snap' })).toBe(false);
  });

  it('the tune loops, with a bass note on the beat and melody in a pleasant range', () => {
    expect(musicStep(LOOP_STEPS)).toEqual(musicStep(0));
    expect(musicStep(-1)).toEqual(musicStep(LOOP_STEPS - 1));
    expect(musicStep(0).bass).not.toBeNull();
    for (let i = 0; i < LOOP_STEPS; i++) {
      const s = musicStep(i);
      if (s.melody !== null) {
        expect(s.melody).toBeGreaterThanOrEqual(60);
        expect(s.melody).toBeLessThanOrEqual(96);
      }
    }
  });
});
