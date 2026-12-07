import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { tiles } from '../_shared/graphemes';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
import { DISPLAY, INK, PINK, SOFT, btn } from '../_shared/ui';
import { WORDS, type WordEntry } from '../word-scramble/content/words';
import {
  EASY_DIRS,
  HARD_DIRS,
  buildGrid,
  clearBonus,
  lineCells,
  matchWord,
  snapEnd,
  wordPoints,
  type Cell,
  type Grid,
} from './logic';

const T = {
  th: {
    found: (n: number, of: number) => `เจอแล้ว ${n}/${of}`,
    hint: '💡 ใบ้ (−5 วิ)',
    allFound: (bonus: number) => `เจอครบ! โบนัสเวลา +${bonus}`,
  },
  en: {
    found: (n: number, of: number) => `Found ${n}/${of}`,
    hint: '💡 Hint (−5 s)',
    allFound: (bonus: number) => `All found! Time bonus +${bonus}`,
  },
} as const;

/** Soft highlight per found word (cycled); the first eight are clearly different hues. */
const MARKS = [
  '#fde68a',
  '#a7f3d0',
  '#bfdbfe',
  '#fbcfe8',
  '#ddd6fe',
  '#fed7aa',
  '#f5d0fe',
  '#d9f99d',
  '#fecaca',
  '#bae6fd',
];
const HINT_PENALTY_MS = 5000;
const RECENT_KEY = 'word-search';

interface Puzzle {
  category: string;
  entries: WordEntry[];
  words: string[][];
  grid: Grid;
}

/** Pick a category with enough words that fit, and hide them. */
/** The "word language" setting; "auto" (and older saved settings) follow the app language. */
function wordLang(ctx: PlayProps['ctx']): 'th' | 'en' {
  const v = ctx.settings.words;
  return v === 'th' || v === 'en' ? v : ctx.locale;
}

function makePuzzle(ctx: PlayProps['ctx'], size: number, count: number, hard: boolean): Puzzle {
  const lang = wordLang(ctx);
  const bank = WORDS[lang];
  const fits = bank.filter((w) => {
    const n = tiles(w.word).length;
    return n >= 3 && n <= size;
  });
  const byCat = new Map<string, WordEntry[]>();
  for (const w of fits) byCat.set(w.category, [...(byCat.get(w.category) ?? []), w]);
  const cats = [...byCat.entries()].filter(([, ws]) => ws.length >= count);
  // Avoid the last few categories (across turns and games) while others are left.
  const recent = new Set(loadRecent(RECENT_KEY));
  const fresh = cats.filter(([c]) => !recent.has(`${lang}:${c}`));
  const [category, pool] = ctx.rng.pick(fresh.length ? fresh : cats.length ? cats : [...byCat.entries()]);
  rememberRecent(RECENT_KEY, [`${lang}:${category}`], 3);
  const filler = bank.flatMap((w) => tiles(w.word));
  // Keep only the words that were actually placed (a rare long word may not fit).
  const picked = ctx.rng.shuffle(pool).slice(0, count);
  const all = picked.map((w) => tiles(w.word));
  const grid = buildGrid(ctx.rng, all, size, hard ? HARD_DIRS : EASY_DIRS, filler);
  const keep = grid.placed.map((p) => p.word);
  return {
    category,
    entries: keep.map((i) => picked[i]!),
    words: keep.map((i) => all[i]!),
    grid: { ...grid, placed: grid.placed.map((p, k) => ({ ...p, word: k })) },
  };
}

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const size = Number(ctx.settings.size ?? '8');
  const count = size >= 10 ? 8 : 6;
  const limit = Number(ctx.settings.time ?? '120') * 1000;
  const noHints = ctx.modifiers.includes('noHints');
  const [puzzle] = useState(() => makePuzzle(ctx, size, count, ctx.modifiers.includes('hard')));
  const { grid, words } = puzzle;
  const all = words.map((_, i) => i);

  const [found, setFound] = useState<Record<number, Cell[]>>({});
  const [sel, setSel] = useState<{ start: Cell; end: Cell } | null>(null);
  const [hint, setHint] = useState<Cell | null>(null);
  const [bonus, setBonus] = useState<number | null>(null);
  const state = useRef({ score: 0, deadline: 0, over: false, found: 0 });
  const endRef = useLatest(onEnd);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    state.current.deadline = ctx.timer.now() + limit;
    const off = ctx.onFrame((_dt, now) => {
      const s = state.current;
      if (s.over) return;
      const left = s.deadline - now;
      ctx.hud.setTimer(Math.max(0, left));
      if (left <= 0) {
        s.over = true;
        ctx.hud.setTimer(null);
        endRef.current(s.score, { found: s.found });
      }
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per run
  }, []);

  /** Grid cell under the pointer (may be outside the grid while dragging). */
  const cellAt = (e: PointerEvent): [number, number] => {
    const r = gridRef.current!.getBoundingClientRect();
    const w = r.width / size;
    return [Math.floor((e.clientY - r.top) / w), Math.floor((e.clientX - r.left) / w)];
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!running || state.current.over) return;
    const [row, col] = cellAt(e);
    if (row < 0 || col < 0 || row >= size || col >= size) return;
    // Keep getting moves when the finger leaves the grid (not available everywhere).
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setSel({ start: [row, col], end: [row, col] });
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!sel) return;
    const [row, col] = cellAt(e);
    const end = snapEnd(sel.start, row, col, size);
    if (end[0] !== sel.end[0] || end[1] !== sel.end[1]) setSel({ start: sel.start, end });
  };

  const up = () => {
    if (!sel) return;
    const cells = lineCells(sel.start, sel.end) ?? [];
    setSel(null);
    if (!running || state.current.over || cells.length < 2) return;
    const i = matchWord(grid.letters, cells, words, new Set(Object.keys(found).map(Number)), all);
    if (i < 0) {
      ctx.audio.play('miss');
      return;
    }
    const s = state.current;
    s.score += wordPoints(words[i]!.length);
    s.found += 1;
    const next = { ...found, [i]: cells };
    setFound(next);
    setHint(null);
    ctx.audio.play('score');
    ctx.haptics.vibrate('light');
    if (Object.keys(next).length === words.length) {
      const b = clearBonus(s.deadline - ctx.timer.now());
      s.score += b;
      s.over = true;
      ctx.hud.setTimer(null);
      setBonus(b);
      onScore(s.score);
      ctx.timer.after(1200, () => endRef.current(s.score, { found: words.length }));
      return;
    }
    onScore(s.score);
  };

  const showHint = () => {
    if (!running || state.current.over) return;
    const left = grid.placed.find((p) => !(p.word in found));
    if (!left) return;
    state.current.deadline -= HINT_PENALTY_MS;
    ctx.audio.play('tap');
    setHint(left.cells[0]!);
  };

  // Colour of each cell: found words, then the live selection on top.
  const mark = new Map<string, string>();
  for (const [i, cells] of Object.entries(found))
    for (const [r, c] of cells) mark.set(`${r},${c}`, MARKS[Number(i) % MARKS.length]!);
  const selected = new Set((sel ? (lineCells(sel.start, sel.end) ?? []) : []).map(([r, c]) => `${r},${c}`));
  const thai = wordLang(ctx) === 'th';
  const fontSize = (size >= 10 ? 17 : 21) - (thai ? 1 : 0);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        padding: '44px 10px 10px',
        boxSizing: 'border-box',
        fontFamily: 'Kanit, sans-serif',
        color: INK,
        userSelect: 'none',
        overflow: 'auto',
      }}
    >
      <div
        style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}
      >
        <span
          style={{
            fontFamily: DISPLAY,
            fontSize: 18,
            background: PINK,
            color: '#fff',
            borderRadius: 999,
            padding: '2px 14px',
          }}
        >
          {puzzle.category}
        </span>
        <span style={{ fontSize: 14, color: SOFT }}>{t.found(Object.keys(found).length, words.length)}</span>
      </div>

      <div
        ref={gridRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setSel(null)}
        style={{
          width: 'min(100%, 380px)',
          aspectRatio: '1',
          flex: 'none',
          display: 'grid',
          gridTemplateColumns: `repeat(${size}, 1fr)`,
          gridTemplateRows: `repeat(${size}, 1fr)`,
          background: '#fff',
          border: `3px solid ${INK}`,
          borderRadius: 16,
          overflow: 'hidden',
          touchAction: 'none',
          cursor: 'pointer',
        }}
      >
        {grid.letters.map((row, r) =>
          row.map((ch, c) => {
            const key = `${r},${c}`;
            const isHint = hint !== null && hint[0] === r && hint[1] === c;
            return (
              <div
                key={key}
                className={isHint ? 'animate-wiggle' : undefined}
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: DISPLAY,
                  fontSize,
                  lineHeight: 1,
                  background: selected.has(key)
                    ? PINK
                    : isHint
                      ? '#fff3b0'
                      : (mark.get(key) ?? 'transparent'),
                  color: selected.has(key) ? '#fff' : INK,
                  transition: 'background 120ms',
                }}
              >
                {ch}
              </div>
            );
          }),
        )}
      </div>

      {bonus !== null ? (
        <div className="animate-pop-in" style={{ fontFamily: DISPLAY, fontSize: 22, color: PINK }}>
          🎉 {t.allFound(bonus)}
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', maxWidth: 380 }}>
          {puzzle.entries.map((w, i) => {
            const done = i in found;
            return (
              <span
                key={w.id}
                style={{
                  fontFamily: DISPLAY,
                  fontSize: 15,
                  padding: '3px 10px',
                  borderRadius: 999,
                  border: `2px solid ${INK}`,
                  background: done ? MARKS[i % MARKS.length] : '#fff',
                  textDecoration: done ? 'line-through' : 'none',
                  opacity: done ? 0.7 : 1,
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      )}

      {!noHints && bonus === null && (
        <button
          type="button"
          onClick={showHint}
          style={{ ...btn(), fontSize: 15, padding: '8px 14px', boxShadow: 'none', flex: 'none' }}
        >
          {t.hint}
        </button>
      )}
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '🔍',
  howTo: {
    th: 'หาคำตามหมวดที่ซ่อนอยู่ในตาราง เจอแล้วลากนิ้วผ่านตัวอักษรของคำนั้น (แนวนอน แนวตั้ง หรือแนวทแยง) เจอครบก่อนหมดเวลาได้โบนัส',
    en: 'Find the hidden words for the category. Drag across a word (across, down or diagonal) to claim it. Find them all early for a time bonus.',
  },
  unit: 'points',
  Play,
});

export function WordSearch(props: GameAppProps) {
  return <Runner {...props} />;
}
