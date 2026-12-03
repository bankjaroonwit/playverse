import { useEffect, useRef, useState } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
import { DISPLAY, GREEN, INK, PINK, SOFT, btn } from '../_shared/ui';
import { WORDS, type WordEntry } from './content/words';
import { decoys, isSolved, nextWord, scramble, tiles, wordPoints } from './logic';

const T = {
  th: {
    hint: '💡 ใบ้',
    shuffle: '🔀 สลับ',
    skip: '⏭ ข้าม',
    clear: '↩ ล้าง',
    wrong: 'ยังไม่ใช่!',
    solved: (n: number) => `ถูกต้อง! +${n}`,
    count: (n: number) => `ทำได้ ${n} คำ`,
  },
  en: {
    hint: '💡 Hint',
    shuffle: '🔀 Shuffle',
    skip: '⏭ Skip',
    clear: '↩ Clear',
    wrong: 'Not quite!',
    solved: (n: number) => `Correct! +${n}`,
    count: (n: number) => `${n} solved`,
  },
} as const;

const SOLVE_BONUS_MS = 3000;
const SKIP_PENALTY_MS = 2000;
const RECENT_KEY = 'word-scramble';

interface Tile {
  id: number;
  ch: string;
}

interface Round {
  entry: WordEntry;
  letters: string[];
  pool: Tile[];
  answer: number[];
  hints: number;
  startedAt: number;
}

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const bank = WORDS[ctx.locale];
  const mods = {
    hard: ctx.modifiers.includes('hard'),
    noHints: ctx.modifiers.includes('noHints'),
    decoys: ctx.modifiers.includes('decoys'),
  };
  const limit = Number(ctx.settings.time ?? '60') * 1000;
  // Words seen this run and in recent games (a mutable set; never read for rendering).
  const [used] = useState(() => new Set(loadRecent(RECENT_KEY)));
  const state = useRef({ score: 0, solved: 0, deadline: limit, over: false });
  const endRef = useLatest(onEnd);
  const runningRef = useLatest(running);

  const deal = (solved: number): Round => {
    let entry = nextWord(ctx.rng, bank, solved, used, mods.hard);
    if (used.has(entry.id)) {
      // Pack exhausted by the cross-game memory: forget it and start over.
      used.clear();
      entry = nextWord(ctx.rng, bank, solved, used, mods.hard);
    }
    used.add(entry.id);
    rememberRecent(RECENT_KEY, [entry.id], 80);
    const letters = tiles(entry.word);
    const extra = mods.decoys ? decoys(ctx.rng, bank, entry, 2) : [];
    const mixed = scramble(ctx.rng, [...letters, ...extra]);
    return {
      entry,
      letters,
      pool: mixed.map((ch, id) => ({ id, ch })),
      answer: [],
      hints: 0,
      startedAt: ctx.timer.now(),
    };
  };

  const [round, setRound] = useState<Round>(() => deal(0));
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [shake, setShake] = useState(false);
  const [solvedCount, setSolvedCount] = useState(0);

  useEffect(() => {
    // The game clock keeps running across players' turns: count this run from now.
    state.current.deadline = ctx.timer.now() + limit;
    const off = ctx.onFrame((_dt, now) => {
      const s = state.current;
      if (s.over) return;
      const left = s.deadline - now;
      ctx.hud.setTimer(Math.max(0, left));
      if (left <= 0) {
        s.over = true;
        ctx.hud.setTimer(null);
        endRef.current(s.score, { solved: s.solved });
      }
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per run
  }, []);

  const say = (text: string, ok: boolean) => {
    setMsg({ text, ok });
    ctx.timer.after(900, () => setMsg((m) => (m?.text === text ? null : m)));
  };

  const place = (tile: Tile) => {
    if (!runningRef.current || state.current.over || round.answer.includes(tile.id)) return;
    ctx.audio.play('tap');
    const answer = [...round.answer, tile.id];
    const chars = answer.map((id) => round.pool[id]!.ch);
    if (answer.length < round.letters.length) {
      setRound({ ...round, answer });
      return;
    }
    if (isSolved(chars, round.entry.word)) {
      const s = state.current;
      const pts = wordPoints(round.letters.length, round.hints, (ctx.timer.now() - round.startedAt) / 1000);
      s.score += pts;
      s.solved += 1;
      s.deadline += SOLVE_BONUS_MS;
      onScore(s.score);
      setSolvedCount(s.solved);
      ctx.audio.play('score');
      ctx.haptics.vibrate('success');
      say(t.solved(pts), true);
      setRound(deal(s.solved));
    } else {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('error');
      say(t.wrong, false);
      setShake(true);
      ctx.timer.after(300, () => setShake(false));
      setRound({ ...round, answer: answer.slice(0, round.hints) });
    }
  };

  const unplace = (pos: number) => {
    if (!runningRef.current || pos < round.hints) return;
    setRound({ ...round, answer: round.answer.slice(0, pos) });
  };

  /** Lock the next correct letter in place (each hint halves this word's points). */
  const hint = () => {
    if (!runningRef.current || round.hints >= round.letters.length - 1) return;
    const k = round.hints + 1;
    const answer: number[] = [];
    for (let i = 0; i < k; i++) {
      const tile = round.pool.find((p) => p.ch === round.letters[i] && !answer.includes(p.id));
      if (tile) answer.push(tile.id);
    }
    ctx.audio.play('tick');
    setRound({ ...round, hints: k, answer });
  };

  const reshuffle = () => {
    if (!runningRef.current) return;
    const rest = round.pool.filter((p) => !round.answer.includes(p.id));
    const order = ctx.rng.shuffle(rest.map((p) => p.id));
    const map = new Map(order.map((id, i) => [rest[i]!.id, id]));
    // Keep ids stable for placed tiles; permute the characters of the free ones.
    const pool = round.pool.map((p) =>
      map.has(p.id) ? { id: p.id, ch: round.pool[map.get(p.id)!]!.ch } : p,
    );
    setRound({ ...round, pool });
  };

  const skip = () => {
    if (!runningRef.current || state.current.over) return;
    state.current.deadline -= SKIP_PENALTY_MS;
    ctx.audio.play('miss');
    say(`${round.entry.word}`, false);
    setRound(deal(state.current.solved));
  };

  const slotSize = `min(${Math.floor(80 / Math.max(5, round.letters.length))}vw, 52px)`;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
        padding: '48px 12px 14px',
        boxSizing: 'border-box',
        background: '#eef6ff',
        fontFamily: 'Kanit, sans-serif',
        color: INK,
        userSelect: 'none',
      }}
    >
      <div style={{ fontSize: 14, color: SOFT }}>{t.count(solvedCount)}</div>
      <div
        style={{
          background: '#fff',
          border: `3px solid ${INK}`,
          borderRadius: 999,
          padding: '4px 16px',
          fontFamily: DISPLAY,
          fontSize: 20,
        }}
      >
        {round.entry.category}
      </div>

      {/* Answer slots */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          justifyContent: 'center',
          transform: shake ? 'translateX(6px)' : undefined,
          transition: 'transform 60ms',
        }}
      >
        {round.letters.map((_, pos) => {
          const id = round.answer[pos];
          const ch = id === undefined ? '' : round.pool[id]!.ch;
          const locked = pos < round.hints;
          return (
            <button
              key={pos}
              type="button"
              onClick={() => unplace(pos)}
              style={{
                width: slotSize,
                height: `calc(${slotSize} * 1.15)`,
                borderRadius: 12,
                border: `3px ${ch ? 'solid' : 'dashed'} ${INK}`,
                background: locked ? '#ffe9a8' : ch ? '#fff' : 'rgba(255,255,255,0.5)',
                fontFamily: DISPLAY,
                fontSize: `calc(${slotSize} * 0.6)`,
                color: INK,
                padding: 0,
              }}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div style={{ minHeight: 26, fontFamily: DISPLAY, fontSize: 20, color: msg?.ok ? GREEN : PINK }}>
        {msg?.text ?? ''}
      </div>

      {/* Letter tiles */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          justifyContent: 'center',
          maxWidth: 420,
          flex: 1,
          alignContent: 'center',
        }}
      >
        {round.pool.map((p) => {
          const usedTile = round.answer.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              disabled={usedTile}
              onClick={() => place(p)}
              style={{
                width: 'min(16vw, 64px)',
                height: 'min(18vw, 72px)',
                borderRadius: 16,
                border: `3px solid ${INK}`,
                background: usedTile ? 'transparent' : '#fff',
                boxShadow: usedTile ? 'none' : `0 4px 0 ${INK}`,
                opacity: usedTile ? 0.15 : 1,
                fontFamily: DISPLAY,
                fontSize: 'min(9vw, 36px)',
                color: INK,
                padding: 0,
                touchAction: 'manipulation',
              }}
            >
              {p.ch}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {!mods.noHints && (
          <button
            type="button"
            onClick={hint}
            style={{ ...btn('#ffe9a8'), fontSize: 16, padding: '8px 12px' }}
          >
            {t.hint}
          </button>
        )}
        <button type="button" onClick={reshuffle} style={{ ...btn(), fontSize: 16, padding: '8px 12px' }}>
          {t.shuffle}
        </button>
        <button
          type="button"
          onClick={() => unplace(round.hints)}
          style={{ ...btn(), fontSize: 16, padding: '8px 12px' }}
        >
          {t.clear}
        </button>
        <button type="button" onClick={skip} style={{ ...btn(), fontSize: 16, padding: '8px 12px' }}>
          {t.skip}
        </button>
      </div>
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '🔤',
  howTo: {
    th: 'เรียงตัวอักษรให้เป็นคำตามหมวดที่บอก แตะตัวอักษรตามลำดับ ทำได้เวลา +3 วินาที ข้ามได้แต่เสียเวลา คำใบ้ช่วยได้แต่แต้มลดครึ่ง',
    en: 'Unscramble the word for the category — tap letters in order. Each word adds 3 s; skips cost time; hints halve the points.',
  },
  unit: 'points',
  Play,
});

export function WordScramble(props: GameAppProps) {
  return <Runner {...props} />;
}
