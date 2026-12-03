import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  BOARD,
  BOMB,
  BOMB_PENALTY,
  MATCH_POINTS,
  STREAK_BONUS,
  THEMES,
  allMatched,
  buildResult,
  dealBoard,
  matchPoints,
  shuffleUnmatched,
} from './logic';

describe('memory flip rules', () => {
  it('deals exact pairs for every board size and theme', () => {
    for (const size of ['small', 'medium', 'large'] as const) {
      for (const theme of Object.keys(THEMES)) {
        const cards = dealBoard(createRng(1), size, theme, false);
        const [r, c] = BOARD[size];
        expect(cards).toHaveLength(r * c);
        const counts = new Map<string, number>();
        for (const card of cards) counts.set(card.face, (counts.get(card.face) ?? 0) + 1);
        for (const n of counts.values()) expect(n).toBe(2);
      }
    }
  });

  it('themes have enough unique faces for the largest board', () => {
    const [r, c] = BOARD.large;
    for (const faces of Object.values(THEMES))
      expect(new Set(faces).size).toBeGreaterThanOrEqual((r * c) / 2);
  });

  it('adds one bomb pair when asked', () => {
    const cards = dealBoard(createRng(2), 'small', 'food', true);
    expect(cards.filter((c) => c.face === BOMB)).toHaveLength(2);
  });

  it('scores matches with a streak bonus and bombs negatively', () => {
    expect(matchPoints('🐶', 1)).toBe(MATCH_POINTS);
    expect(matchPoints('🐶', 3)).toBe(MATCH_POINTS + 2 * STREAK_BONUS);
    expect(matchPoints(BOMB, 2)).toBe(BOMB_PENALTY);
  });

  it('shuffles only unmatched cards and ends when all real pairs are found', () => {
    const cards = dealBoard(createRng(3), 'small', 'animals', true).map((c, i) => ({ ...c, matched: i < 4 }));
    const out = shuffleUnmatched(createRng(4), cards);
    for (let i = 0; i < 4; i++) expect(out[i]).toBe(cards[i]);
    expect(out.map((c) => c.id).sort((a, b) => a - b)).toEqual(cards.map((c) => c.id).sort((a, b) => a - b));
    expect(allMatched(cards.map((c) => ({ ...c, matched: c.face !== BOMB })))).toBe(true);
    expect(allMatched(cards)).toBe(false);
  });

  it('never ranks a negative score', () => {
    const r = buildResult({ a: -50, b: 200 }, { bestStreak: 2, misses: 3 });
    expect(r.rankings.find((x) => x.playerId === 'a')!.rawScore).toBe(0);
    expect(r.rankings[0]!.playerId).toBe('b');
  });
});
