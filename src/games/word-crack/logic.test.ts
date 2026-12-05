import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  EN_ALLOWED,
  EN_ANSWERS,
  TH_MAX,
  TH_MIN,
  answers,
  backspace,
  buildResult,
  checkGuess,
  checkSecret,
  keyHints,
  pickAnswers,
  planSteps,
  points,
  score,
  solved,
  split,
  typeChar,
} from './logic';

const S = (w: string) => split(w, 'en');

describe('marking a guess', () => {
  it('hits, nears and misses', () => {
    expect(score(S('CRANE'), S('CRATE'))).toEqual(['hit', 'hit', 'hit', 'miss', 'hit']);
    expect(score(S('TRACE'), S('CRATE'))).toEqual(['near', 'hit', 'hit', 'near', 'hit']);
    expect(solved(score(S('CRATE'), S('CRATE')))).toBe(true);
  });

  it('repeated letters are only marked as often as the answer has them', () => {
    // One L in the answer: the hit takes it, the other L is a miss.
    expect(score(S('LLAMA'), S('LEMON'))).toEqual(['hit', 'miss', 'miss', 'near', 'miss']);
    expect(score(S('SPEED'), S('ABIDE'))).toEqual(['miss', 'miss', 'near', 'miss', 'near']);
    expect(score(S('EERIE'), S('THEME'))).toEqual(['near', 'miss', 'miss', 'miss', 'hit']);
  });

  it('Thai tiles keep their vowels and tone marks', () => {
    const answer = split('มะม่วง', 'th');
    expect(answer).toEqual(['ม', 'ะ', 'ม่', 'ว', 'ง']);
    const guess = split('มะนาว', 'th');
    expect(score(guess, answer)).toEqual(['hit', 'hit', 'miss', 'miss', 'near']);
    // ม่ is not ม: a different tone is a different tile, but the key for ม lights up.
    const hints = keyHints(
      [{ guess: split('ม้าลาย', 'th'), marks: score(split('ม้าลาย', 'th'), answer) }],
      answer,
      'th',
    );
    expect(hints['ม']).toBe('near');
    expect(hints['ล']).toBe('miss');
  });
});

describe('keyboard hints', () => {
  it('keeps the best mark per key', () => {
    const answer = S('CRATE');
    const rows = [
      { guess: S('TRACE'), marks: score(S('TRACE'), answer) },
      { guess: S('CRATE'), marks: score(S('CRATE'), answer) },
    ];
    const h = keyHints(rows, answer, 'en');
    expect(h['T']).toBe('hit');
    expect(h['C']).toBe('hit');
    expect(h['Z']).toBeUndefined();
  });
});

describe('checking guesses', () => {
  it('needs the right length and a real word (English)', () => {
    expect(checkGuess(S('CRAT'), 5, 'en', false, [])).toBe('short');
    expect(checkGuess(S('QZXVW'), 5, 'en', false, [])).toBe('notWord');
    expect(checkGuess(S('CRANE'), 5, 'en', false, [])).toBeNull();
    expect(checkGuess(split('กขคงจ', 'th'), 5, 'th', false, [])).toBeNull();
    expect(checkGuess(split('ะะะะ', 'th'), 4, 'th', false, [])).toBe('notThai');
  });

  it('hard mode: keep hits in place and use every near letter', () => {
    const answer = S('CRATE');
    const rows = [{ guess: S('TRACK'), marks: score(S('TRACK'), answer) }];
    expect(checkGuess(S('BRAVE'), 5, 'en', true, rows)).toBe('useNear'); // T and C are near
    expect(checkGuess(S('CHAIR'), 5, 'en', true, rows)).toBe('keepHit'); // R must stay 2nd
    expect(checkGuess(S('CRATE'), 5, 'en', true, rows)).toBeNull();
  });

  it('a secret word follows the same rules', () => {
    expect(checkSecret(S('HELLO'), 'en')).toBeNull();
    expect(checkSecret(S('HELL'), 'en')).toBe('short');
    expect(checkSecret(split('ช้าง', 'th'), 'th')).toBe('short');
    expect(checkSecret(split('มะม่วง', 'th'), 'th')).toBeNull();
  });
});

describe('typing', () => {
  it('stops at the word length; Thai marks join the last tile', () => {
    let t = '';
    for (const ch of 'crane') t = typeChar(t, ch, 5, 'en');
    expect(t).toBe('CRANE');
    expect(typeChar(t, 'S', 5, 'en')).toBe('CRANE');
    let th = 'มะมว';
    th = typeChar(th, 'ง', 5, 'th');
    expect(th).toBe('มะมวง');
    expect(typeChar(th, 'ก', 5, 'th')).toBe('มะมวง');
    expect(typeChar('มะม', '่', 5, 'th')).toBe('มะม่');
    expect(backspace('มะม่')).toBe('มะม');
  });
});

describe('word banks', () => {
  it('English answers are five-letter words that are also accepted as guesses', () => {
    expect(EN_ANSWERS.length).toBeGreaterThan(600);
    expect(EN_ALLOWED.size).toBeGreaterThan(2500);
    for (const w of EN_ANSWERS) {
      expect(w).toMatch(/^[A-Z]{5}$/);
      expect(EN_ALLOWED.has(w)).toBe(true);
    }
  });

  it('Thai answers are 4–6 tiles of Thai letters', () => {
    const th = answers('th');
    expect(th.length).toBeGreaterThan(300);
    for (const w of th) {
      const n = split(w, 'th').length;
      expect(n, w).toBeGreaterThanOrEqual(TH_MIN);
      expect(n, w).toBeLessThanOrEqual(TH_MAX);
    }
  });

  it('picks fresh words first, all different', () => {
    const recent = EN_ANSWERS.slice(0, 50);
    const picked = pickAnswers(createRng(3), 'en', 5, recent);
    expect(new Set(picked).size).toBe(5);
    expect(picked.some((w) => recent.includes(w))).toBe(false);
  });
});

describe('scoring', () => {
  it('fewer tries, more points; most points wins', () => {
    expect(points(1, 6)).toBe(6);
    expect(points(6, 6)).toBe(1);
    expect(points(null, 6)).toBe(0);
    const r = buildResult({ a: 3, b: 9 }, 4);
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats).toEqual({ wordsCracked: 4 });
  });
});

describe('session plan', () => {
  it('lays out each style', () => {
    expect(planSteps('solo', 3, 1)).toHaveLength(3);
    expect(planSteps('board', 2, 4)).toHaveLength(2);
    const same = planSteps('same', 2, 3);
    expect(same).toHaveLength(6);
    expect(same.filter((s) => s.kind === 'play' && s.lastOfRound)).toHaveLength(2);
    const setter = planSteps('setter', 1, 3);
    expect(setter.map((s) => s.kind)).toEqual(['set', 'play', 'set', 'play', 'set', 'play']);
    expect(setter[1]).toMatchObject({ kind: 'play', player: 1, setter: 0 });
    expect(setter[5]).toMatchObject({ kind: 'play', player: 0, setter: 2 });
  });
});
