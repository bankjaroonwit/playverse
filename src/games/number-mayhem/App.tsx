import { useEffect, useRef, useState } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, PINK, SOFT } from '../_shared/ui';
import {
  COLS,
  ROWS,
  TIME_BONUS_MS,
  chainScore,
  chainSum,
  collapse,
  extendChain,
  makeGrid,
  solvableTarget,
  type Tile,
} from './logic';

const T = {
  th: { target: 'เป้าหมาย', over: 'เกิน!', sum: 'ผลรวม', streak: (n: number) => `ติดกัน ${n}` },
  en: { target: 'Target', over: 'Too much!', sum: 'Sum', streak: (n: number) => `Streak ${n}` },
} as const;

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const mods = {
    negatives: ctx.modifiers.includes('negatives'),
    big: ctx.modifiers.includes('big'),
    noBonus: ctx.modifiers.includes('noBonus'),
  };
  const limit = Number(ctx.settings.time ?? '60') * 1000;
  const [grid, setGrid] = useState<Tile[]>(() => makeGrid(ctx.rng, mods.negatives));
  const [target, setTarget] = useState(() => 0);
  const [chain, setChain] = useState<number[]>([]);
  const [flash, setFlash] = useState<'' | 'ok' | 'over'>('');
  const [streak, setStreak] = useState(0);
  const [pop, setPop] = useState('');
  const state = useRef({ score: 0, solved: 0, deadline: limit, over: false, best: 0 });
  const runningRef = useLatest(running);
  const endRef = useLatest(onEnd);
  const dragging = useRef(false);

  // First target needs the first grid; pick it once.
  useEffect(() => {
    queueMicrotask(() => setTarget(solvableTarget(ctx.rng, grid, 0, mods.big)));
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
        endRef.current(s.score, { solved: s.solved, bestStreak: s.best });
      }
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per run
  }, []);

  const apply = (next: number[]) => {
    const s = state.current;
    if (s.over || !runningRef.current) return;
    if (next.length > chain.length) ctx.audio.play('tap');
    const sum = chainSum(grid, next);
    if (next.length >= 2 && sum === target) {
      const doubled = next.some((i) => grid[i]!.x2);
      const pts = chainScore(target, next.length, doubled, streak);
      s.score += pts;
      s.solved += 1;
      s.best = Math.max(s.best, streak + 1);
      if (!mods.noBonus) s.deadline += TIME_BONUS_MS;
      onScore(s.score);
      ctx.audio.play('score');
      ctx.haptics.vibrate('success');
      setStreak((k) => k + 1);
      setPop(`+${pts}${doubled ? ' ×2' : ''}`);
      setFlash('ok');
      const g = collapse(grid, next, ctx.rng, mods.negatives);
      setGrid(g);
      setTarget(solvableTarget(ctx.rng, g, s.solved, mods.big));
      setChain([]);
      ctx.timer.after(450, () => setFlash(''));
      return;
    }
    if (!mods.negatives && sum > target) {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('error');
      setStreak(0);
      setFlash('over');
      setPop(t.over);
      setChain([]);
      dragging.current = false;
      ctx.timer.after(450, () => setFlash(''));
      return;
    }
    setChain(next);
  };

  const cellAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest('[data-cell]');
    return el ? Number(el.getAttribute('data-cell')) : null;
  };

  const sum = chainSum(grid, chain);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: '44px 12px 12px',
        boxSizing: 'border-box',
        background: flash === 'over' ? '#ffe1e1' : flash === 'ok' ? '#e3fbe9' : '#fff6e9',
        transition: 'background 200ms',
        userSelect: 'none',
        fontFamily: 'Kanit, sans-serif',
        color: INK,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: SOFT }}>{t.target}</div>
          <div
            className={flash === 'ok' ? 'animate-pop-in' : undefined}
            style={{
              fontFamily: DISPLAY,
              fontSize: 52,
              lineHeight: 1,
              background: '#fff',
              border: `4px solid ${INK}`,
              borderRadius: 20,
              padding: '6px 22px',
              boxShadow: `0 4px 0 ${INK}`,
              minWidth: 70,
            }}
          >
            {target || '…'}
          </div>
        </div>
        <div style={{ textAlign: 'center', minWidth: 90 }}>
          <div style={{ fontSize: 13, color: SOFT }}>{t.sum}</div>
          <div
            style={{ fontFamily: DISPLAY, fontSize: 34, color: sum > target && !mods.negatives ? PINK : INK }}
          >
            {chain.length ? sum : '–'}
          </div>
          <div style={{ fontSize: 13, color: PINK, minHeight: 18 }}>
            {streak >= 2 ? `🔥 ${t.streak(streak)}` : pop}
          </div>
        </div>
      </div>

      <div
        onPointerDown={(e) => {
          e.preventDefault();
          const c = cellAt(e.clientX, e.clientY);
          if (c === null) return;
          dragging.current = true;
          apply(extendChain(chain, c));
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          const c = cellAt(e.clientX, e.clientY);
          if (c === null || c === chain[chain.length - 1]) return;
          const next = extendChain(chain, c);
          // While dragging, only grow/shrink along the path — never restart.
          if (next.length === 1 && chain.length > 1) return;
          if (next.length === chain.length) return;
          apply(next);
        }}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gridTemplateRows: `repeat(${ROWS}, 1fr)`,
          gap: 7,
          touchAction: 'none',
          maxWidth: 460,
          width: '100%',
          margin: '0 auto',
        }}
      >
        {grid.map((tile, i) => {
          const at = chain.indexOf(i);
          const on = at >= 0;
          return (
            <div
              key={tile.id}
              data-cell={i}
              className="animate-pop-in"
              style={{
                display: 'grid',
                placeItems: 'center',
                borderRadius: 16,
                border: `3px solid ${INK}`,
                background: on
                  ? at === chain.length - 1
                    ? '#ffc93c'
                    : '#ffe9a8'
                  : tile.v < 0
                    ? '#e7e0ff'
                    : '#fff',
                boxShadow: on ? 'none' : `0 3px 0 ${INK}`,
                transform: on ? 'translateY(3px)' : undefined,
                fontFamily: DISPLAY,
                fontSize: 'min(8vmin, 34px)',
                position: 'relative',
                color: tile.v < 0 ? '#7b4fd6' : INK,
              }}
            >
              {tile.v}
              {tile.x2 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 5,
                    fontSize: 12,
                    color: '#fff',
                    background: GREEN,
                    borderRadius: 8,
                    padding: '0 4px',
                  }}
                >
                  ×2
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '🔢',
  howTo: {
    th: 'ลากหรือแตะตัวเลขที่ติดกัน (ทแยงได้) ให้รวมได้เท่ากับเป้าหมายพอดี! ต่อยาวได้แต้มเยอะ ทำได้ +2 วินาที เกินเป้าต้องเริ่มใหม่',
    en: 'Drag or tap touching tiles (diagonals too) that add up to exactly the target! Longer chains score more; each hit adds 2 s.',
  },
  unit: 'points',
  Play,
});

export function NumberMayhem(props: GameAppProps) {
  return <Runner {...props} />;
}
