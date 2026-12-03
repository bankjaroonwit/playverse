import { useEffect, useRef, useState } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, PINK, SOFT } from '../_shared/ui';
import { COLOR_HEX, COLOR_NAME, answerPoints, makePuzzle, puzzleTime, type Card, type Puzzle } from './logic';

const T = {
  th: {
    hint: (n: number) => `💡 คำใบ้: ลองอันที่ ${n} สิ`,
    right: 'ถูก!',
    wrong: 'ผิด!',
    late: 'ช้าไป!',
    waited: 'เก่งมาก ไม่แตะ!',
  },
  en: {
    hint: (n: number) => `💡 Hint: try number ${n}`,
    right: 'Right!',
    wrong: 'Wrong!',
    late: 'Too slow!',
    waited: 'Nice — hands off!',
  },
} as const;

const FEEDBACK_MS = 550;

const CLIP: Record<Card['shape'], string | undefined> = {
  circle: undefined,
  square: undefined,
  triangle: 'polygon(50% 4%, 96% 92%, 4% 92%)',
  star: 'polygon(50% 2%, 62% 36%, 98% 38%, 69% 59%, 80% 95%, 50% 74%, 20% 95%, 31% 59%, 2% 38%, 38% 36%)',
};

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const mods = {
    fast: ctx.modifiers.includes('fast'),
    liars: ctx.modifiers.includes('liars'),
    mirror: ctx.modifiers.includes('mirror'),
  };
  const limit = Number(ctx.settings.time ?? '45') * 1000;
  const [puzzle, setPuzzle] = useState<Puzzle>(() => makePuzzle(ctx.rng, ctx.locale, 0, mods));
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; tapped: number } | null>(null);
  const [left, setLeft] = useState(1);
  const [streak, setStreak] = useState(0);
  const s = useRef({
    score: 0,
    streak: 0,
    right: 0,
    start: 0,
    budget: puzzleTime(0, mods.fast),
    over: false,
    busy: false,
    elapsed: 0,
  });
  const endRef = useLatest(onEnd);
  const runningRef = useLatest(running);
  const puzzleRef = useLatest(puzzle);

  const resolve = (tapped: number | null) => {
    const g = s.current;
    if (g.busy || g.over) return;
    g.busy = true;
    const p = puzzleRef.current;
    const ok = tapped === null ? p.answer === -1 : tapped === p.answer;
    const ratio = 1 - (g.elapsed - g.start) / g.budget;
    const pts = answerPoints(ok, ratio, g.streak);
    g.score = Math.max(0, g.score + pts);
    g.streak = ok ? g.streak + 1 : 0;
    if (ok) g.right += 1;
    onScore(g.score);
    setStreak(g.streak);
    ctx.audio.play(ok ? 'score' : 'miss');
    ctx.haptics.vibrate(ok ? 'light' : 'error');
    setFeedback({
      ok,
      tapped: tapped ?? -1,
      text: tapped === null ? (ok ? t.waited : t.late) : ok ? `${t.right} +${pts}` : `${t.wrong} −50`,
    });
    ctx.timer.after(FEEDBACK_MS, () => {
      if (g.over) return;
      g.busy = false;
      g.start = g.elapsed;
      g.budget = puzzleTime(g.elapsed, mods.fast);
      setFeedback(null);
      setPuzzle(makePuzzle(ctx.rng, ctx.locale, g.elapsed, mods));
    });
  };
  const resolveRef = useLatest(resolve);

  useEffect(() => {
    const off = ctx.onFrame((dt) => {
      const g = s.current;
      if (g.over) return;
      g.elapsed += dt;
      const total = limit - g.elapsed;
      ctx.hud.setTimer(Math.max(0, total));
      if (total <= 0) {
        g.over = true;
        ctx.hud.setTimer(null);
        endRef.current(g.score, { correct: g.right });
        return;
      }
      if (!g.busy) {
        const r = 1 - (g.elapsed - g.start) / g.budget;
        setLeft(Math.max(0, r));
        if (r <= 0) resolveRef.current(null);
      }
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per run
  }, []);

  const cardView = (c: Card, i: number) => {
    const fb = feedback;
    const isAnswer = i === puzzle.answer;
    const ring = fb ? (isAnswer ? GREEN : fb.tapped === i ? PINK : 'transparent') : 'transparent';
    return (
      <button
        key={i}
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          if (runningRef.current && !feedback) resolve(i);
        }}
        style={{
          position: 'relative',
          borderRadius: 22,
          border: `3px solid ${INK}`,
          background: '#fff',
          boxShadow: `0 0 0 5px ${ring}, 0 4px 0 ${INK}`,
          display: 'grid',
          placeItems: 'center',
          touchAction: 'manipulation',
          opacity: fb && !isAnswer && fb.tapped !== i ? 0.5 : 1,
          minHeight: 0,
          padding: 0,
        }}
      >
        {c.word ? (
          <span style={{ fontFamily: DISPLAY, fontSize: 'min(9vw, 40px)', color: COLOR_HEX[c.color] }}>
            {COLOR_NAME[ctx.locale][c.word]}
          </span>
        ) : (
          <span
            style={{
              width: '62%',
              aspectRatio: '1',
              background: COLOR_HEX[c.color],
              borderRadius: c.shape === 'circle' ? '50%' : c.shape === 'square' ? 12 : 0,
              clipPath: CLIP[c.shape],
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
              fontFamily: DISPLAY,
              fontSize: 'min(9vw, 40px)',
              paddingTop: c.shape === 'triangle' ? '18%' : 0,
              boxSizing: 'border-box',
            }}
          >
            {c.num}
          </span>
        )}
        {puzzle.hint === i && !fb && (
          <span style={{ position: 'absolute', top: 6, right: 10, fontSize: 22 }} aria-hidden>
            👈
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        padding: '46px 14px 14px',
        boxSizing: 'border-box',
        background: feedback ? (feedback.ok ? '#e3fbe9' : '#ffe1e1') : '#f4efff',
        transition: 'background 150ms',
        fontFamily: 'Kanit, sans-serif',
        color: INK,
        userSelect: 'none',
      }}
    >
      <div
        key={puzzle.text + puzzle.cards.map((c) => c.num).join('')}
        className="animate-pop-in"
        style={{
          background: '#fff',
          border: `3px solid ${INK}`,
          borderRadius: 20,
          padding: '14px 16px',
          textAlign: 'center',
          fontFamily: DISPLAY,
          fontSize: 'min(6.4vw, 28px)',
          lineHeight: 1.3,
          boxShadow: `0 4px 0 ${INK}`,
          transform: mods.mirror ? 'scaleX(-1)' : undefined,
        }}
      >
        {puzzle.text}
      </div>
      {/* Per-puzzle time bar */}
      <div style={{ height: 10, borderRadius: 5, background: 'rgba(35,25,66,0.12)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${(feedback ? 0 : left) * 100}%`,
            height: '100%',
            background: left < 0.3 ? PINK : '#ffc93c',
          }}
        />
      </div>
      <div
        style={{
          minHeight: 24,
          textAlign: 'center',
          fontSize: 16,
          color: feedback ? (feedback.ok ? GREEN : PINK) : SOFT,
        }}
      >
        {feedback
          ? feedback.text
          : puzzle.hint !== null
            ? t.hint(puzzle.hint + 1)
            : streak >= 3
              ? `🔥 ×${Math.min(2, 1 + 0.1 * streak).toFixed(1)}`
              : ''}
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: '1fr 1fr',
          gap: 12,
          counterReset: 'card',
        }}
      >
        {puzzle.cards.map((c, i) => (
          <div key={i} style={{ position: 'relative', display: 'grid', minHeight: 0 }}>
            {cardView(c, i)}
            <span
              style={{
                position: 'absolute',
                left: 10,
                top: 6,
                fontSize: 13,
                color: SOFT,
                pointerEvents: 'none',
              }}
            >
              {i + 1}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '🧩',
  howTo: {
    th: 'อ่านคำสั่งให้ดีแล้วแตะให้ถูกเร็ว ๆ ระวังกับดัก! "ไม่ใช่", สีหมึกกับคำไม่ตรงกัน, คำสั่งห้ามแตะ และคำใบ้ที่อาจโกหก',
    en: 'Read the rule, tap the right card fast. Beware the traps: NOT, ink vs word, "don\'t tap" — and hints that might lie!',
  },
  unit: 'points',
  Play,
});

export function LogicTrap(props: GameAppProps) {
  return <Runner {...props} />;
}
