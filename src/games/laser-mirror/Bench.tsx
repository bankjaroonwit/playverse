import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { PuzzleEnd, PuzzleHead, timeBonus, useRoundClock, type BoardProps } from '../_shared/puzzleRounds';
import { FxLayer, useFx } from '../_shared/svgFx';
import {
  HINT_COST,
  LIGHT,
  MOTH_MS,
  SHOT_COST,
  WARN_MS,
  hintFor,
  litCount,
  pointsFor,
  shine,
  type Lean,
  type Level,
  type Placed,
  type Trouble,
} from './logic';
import { MirrorArt, PieceArt } from './PieceArt';
import type { Text } from './text';

export interface BenchShared {
  t: Text;
  limitMs: number;
  /** Light only shows when the player fires. */
  blind: boolean;
  levels: readonly Level[];
  troubles: readonly (readonly Trouble[])[];
}

const FIRE_MS = 1800;

/** Kept in a ref (events come faster than renders) and copied to state. */
interface Game {
  placed: Placed;
  lost: number;
  moth: { at: number; until: number } | null;
  /** The mirror about to flip by itself. */
  shaky: number | null;
  nextTrouble: number;
  warned: number;
}
interface Ended {
  solved: boolean;
  pts: number;
  lit: number;
  spare: number;
}

export function Bench({ ctx, shared, ...board }: BoardProps & { shared: BenchShared }) {
  const { t, limitMs, blind } = shared;
  const level = shared.levels[board.n]!;
  const troubles = shared.troubles[board.n]!;
  const { cols, rows, pieces } = level;
  const targets = Object.values(pieces).filter((p) => p.kind === 'target').length;

  const [initial] = useState<Game>(() => ({
    placed: {},
    lost: 0,
    moth: null,
    shaky: null,
    nextTrouble: 0,
    warned: 0,
  }));
  const game = useRef(initial);
  const [v, setV] = useState(initial);
  const [hints, setHints] = useState<{ at: number; lean: Lean }[]>([]);
  const [firing, setFiring] = useState(false);
  const firingRef = useRef(false);
  const [shake, setShake] = useState(0);
  const done = useRef(false);
  const [end, setEnd] = useState<Ended | null>(null);
  const fx = useFx(ctx);

  const patch = (p: Partial<Game>) => {
    game.current = { ...game.current, ...p };
    setV(game.current);
  };
  const now = () => shine(level, game.current.placed, game.current.moth?.at ?? null);
  const spare = (placed: Placed) => level.mirrors - Object.keys(placed).length;
  const at = (i: number) => ({ x: (i % cols) * 100 + 50, y: Math.floor(i / cols) * 100 + 50 });
  const say = (i: number, text: string, color: string) => {
    const m = at(i);
    fx.add('float', Math.min(cols * 100 - 110, Math.max(110, m.x)), Math.max(70, m.y), { text, color });
  };

  const finish = (solved: boolean) => {
    if (done.current) return;
    done.current = true;
    const lit = litCount(level, now());
    const left = spare(game.current.placed);
    const ms = clock.spent.current;
    const pts = pointsFor({
      solved,
      lit,
      spare: left,
      bonus: timeBonus(ms, limitMs),
      lost: game.current.lost,
    });
    patch({ shaky: null, moth: null });
    setEnd({ solved, pts, lit, spare: left });
    if (solved) {
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
      for (const k in pieces) {
        const p = pieces[k]!;
        const m = at(Number(k));
        if (p.kind === 'target') fx.add('burst', m.x, m.y, { color: '#fde047', size: 1.5 });
      }
      fx.add('confetti', cols * 50, rows * 60);
    } else {
      setShake((n) => n + 1);
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
    }
    board.onEnd({ solved, pts, ms });
  };

  /** After any change: did more crystals light up, or all of them? (Never tells while firing blind.) */
  const settle = (before: number) => {
    if (blind || done.current) return;
    const light = now();
    if (light.solved) return finish(true);
    const lit = litCount(level, light);
    if (lit > before) {
      ctx.audio.play('score');
      ctx.haptics.vibrate('medium');
    }
  };

  const troubleStep = (ms: number) => {
    const g = game.current;
    const coming = troubles[g.warned];
    if (coming && ms >= coming.at - WARN_MS) {
      const mine = Object.keys(g.placed);
      const shaky = coming.kind === 'flip' && mine.length ? Number(mine[coming.pick % mine.length]) : null;
      patch({ warned: g.warned + 1, ...(coming.kind === 'flip' ? { shaky } : {}) });
      if (shaky !== null) ctx.audio.play('dryfire');
    }
    const due = troubles[game.current.nextTrouble];
    if (due && ms >= due.at) {
      patch({ nextTrouble: game.current.nextTrouble + 1 });
      if (due.kind === 'flip') {
        const i = game.current.shaky;
        const lean = i === null ? undefined : game.current.placed[i];
        const before = litCount(level, now());
        patch({ shaky: null });
        if (i !== null && lean !== undefined) {
          patch({ placed: { ...game.current.placed, [i]: lean ? 0 : 1 } });
          fx.add('ring', at(i).x, at(i).y, { color: '#fca5a5' });
          ctx.audio.play('click');
          settle(before);
        }
      } else if (!game.current.moth) {
        // It likes light: it settles somewhere along a beam.
        const cells = [...now().passed];
        if (cells.length) {
          const i = cells[due.pick % cells.length]!;
          patch({ moth: { at: i, until: ms + MOTH_MS } });
          ctx.audio.play('tap');
        }
      }
    }
    const moth = game.current.moth;
    if (moth && ms >= moth.until) leave();
  };
  const leave = () => {
    const before = litCount(level, now());
    patch({ moth: null });
    settle(before);
  };

  const clock = useRoundClock(ctx, limitMs, {
    stopped: end !== null,
    hurry: board.hurry,
    // A good shot fired in time still counts, even if the clock runs out while it shines.
    onTimeout: () => finish(firingRef.current && now().solved),
    // Flips and moths wait for a shot to end, so they cannot spoil it.
    onTick: (ms) => {
      if (!firingRef.current) troubleStep(ms);
    },
  });

  const tap = (i: number) => {
    if (done.current || firingRef.current) return;
    const g = game.current;
    if (g.moth?.at === i) {
      fx.add('burst', at(i).x, at(i).y, { color: '#d8b4fe' });
      ctx.audio.play('score');
      ctx.haptics.vibrate('light');
      leave();
      return;
    }
    if (pieces[i]) return;
    const before = litCount(level, now());
    const lean = g.placed[i];
    if (lean === undefined && spare(g.placed) === 0) {
      say(i, t.none, '#fca5a5');
      ctx.audio.play('dryfire');
      return;
    }
    const placed: Record<number, Lean> = { ...g.placed };
    if (lean === undefined) placed[i] = 0;
    else if (lean === 0) placed[i] = 1;
    else delete placed[i];
    patch({ placed, shaky: g.shaky === i ? null : g.shaky });
    fx.add('ring', at(i).x, at(i).y);
    ctx.audio.play(lean === 1 ? 'tap' : 'click');
    ctx.haptics.vibrate('light');
    settle(before);
  };

  const fire = () => {
    if (firingRef.current) return;
    firingRef.current = true;
    setFiring(true);
    ctx.audio.play('bang');
    ctx.haptics.vibrate('heavy');
    const solved = now().solved;
    ctx.timer.after(solved ? 700 : FIRE_MS, () => {
      firingRef.current = false;
      setFiring(false);
      if (done.current) return;
      if (solved) return finish(true);
      patch({ lost: game.current.lost + SHOT_COST });
      fx.add('float', cols * 50, rows * 50, { text: t.missed, color: '#fca5a5' });
      setShake((n) => n + 1);
      ctx.audio.play('miss');
    });
  };
  const reset = () => {
    if (!Object.keys(game.current.placed).length) return;
    patch({ placed: {}, shaky: null });
    ctx.audio.play('tap');
  };
  const showHint = () => {
    const open = hints.find((h) => game.current.placed[h.at] !== h.lean);
    const next = open ? null : hintFor(level, game.current.placed);
    if (!next) {
      fx.add('float', cols * 50, rows * 50, { text: t.allPlaced, color: '#a7f3d0' });
      ctx.audio.play('tap');
      return;
    }
    setHints((l) => [...l.filter((h) => h.at !== next.at), next]);
    patch({ lost: game.current.lost + HINT_COST });
    say(next.at, `−${HINT_COST}`, '#fca5a5');
    ctx.audio.play('score');
  };
  const press = (e: PointerEvent, fn: () => void) => {
    e.preventDefault();
    if (!done.current && !firingRef.current) fn();
  };

  const mothAt = v.moth?.at ?? null;
  const light = useMemo(() => shine(level, v.placed, mothAt), [level, v.placed, mothAt]);
  const live = !blind || firing || !!end?.solved;
  const ghosts = hints.filter((h) => v.placed[h.at] !== h.lean);
  const left = spare(v.placed);
  const busy = !!end || firing;

  const tools = (
    <>
      <span className="lm-count">
        <svg viewBox="-55 -30 110 60" aria-hidden>
          <rect
            x="-50"
            y="-11"
            width="100"
            height="22"
            rx="8"
            fill="#64748b"
            stroke="#0b1020"
            strokeWidth="5"
          />
          <rect x="-42" y="-5" width="84" height="10" rx="5" fill="#e6f4ff" />
        </svg>
        <b key={left}>{t.mirrors(left)}</b>
      </span>
      <button
        type="button"
        className="pz-btn"
        aria-label={t.reset}
        disabled={busy || left === level.mirrors}
        onPointerDown={(e) => press(e, reset)}
      >
        🔄<small>{t.reset}</small>
      </button>
      <button
        type="button"
        className="pz-btn"
        aria-label={t.hint}
        disabled={busy || ghosts.length > 0}
        onPointerDown={(e) => press(e, showHint)}
      >
        💡
        <small>
          {t.hint} −{HINT_COST}
        </small>
      </button>
      {blind && (
        <button
          type="button"
          className="pz-btn lm-fire"
          disabled={busy}
          onPointerDown={(e) => press(e, fire)}
        >
          ⚡<small>{t.fire}</small>
        </button>
      )}
    </>
  );

  return (
    <div className={`pz-root lm-root${firing ? ' firing' : ''}`}>
      <PuzzleHead
        board={board}
        stage={t.stage(board.n + 1, board.of)}
        secs={clock.secs}
        pts={end?.pts ?? 0}
      />
      <div className="pz-main">
        <div className={`pz-stage${shake ? (shake % 2 ? ' s1' : ' s2') : ''}`}>
          <svg viewBox={`-8 -8 ${cols * 100 + 16} ${rows * 100 + 16}`} className="pz-svg">
            <rect
              x="-6"
              y="-6"
              width={cols * 100 + 12}
              height={rows * 100 + 12}
              rx="18"
              className="lm-bench"
            />
            {Array.from({ length: cols * rows }, (_, i) => {
              const m = at(i);
              const free = !pieces[i];
              return (
                <rect
                  key={i}
                  x={m.x - 47}
                  y={m.y - 47}
                  width="94"
                  height="94"
                  rx="12"
                  className={`lm-cell${free ? ' free' : ''}`}
                  data-cell={i}
                  role={free ? 'button' : undefined}
                  aria-label={free ? t.cell((i % cols) + 1, Math.floor(i / cols) + 1) : undefined}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    tap(i);
                  }}
                />
              );
            })}
            {live && (
              <g key={blind ? 'shot' : 'on'} className={`lm-light${blind ? ' shot' : ''}`}>
                {light.rays.map((r, k) => {
                  const d = `M${r.x1 * 100 + 50} ${r.y1 * 100 + 50} L${r.x2 * 100 + 50} ${r.y2 * 100 + 50}`;
                  return (
                    <g key={k} fill="none" stroke={LIGHT[r.color]}>
                      <path d={d} className="lm-glow" />
                      <path d={d} className="lm-core" />
                    </g>
                  );
                })}
              </g>
            )}
            <g className="lm-pieces">
              {Object.entries(pieces).map(([k, p]) => {
                const m = at(Number(k));
                return (
                  <g key={k} transform={`translate(${m.x} ${m.y})`}>
                    <g className="lm-in" style={{ animationDelay: `${(m.x + m.y) * 0.5}ms` }}>
                      <PieceArt piece={p} got={light.got[Number(k)]} live={live} />
                    </g>
                  </g>
                );
              })}
              {Object.entries(v.placed).map(([k, lean]) => {
                const m = at(Number(k));
                return (
                  <g key={`m${k}`} transform={`translate(${m.x} ${m.y})`}>
                    <g className={v.shaky === Number(k) ? 'lm-shaky' : 'lm-put'}>
                      <MirrorArt lean={lean} />
                    </g>
                  </g>
                );
              })}
              {ghosts.map((h) => (
                <g key={`g${h.at}`} transform={`translate(${at(h.at).x} ${at(h.at).y})`} className="lm-ghost">
                  <MirrorArt lean={h.lean} ghost />
                </g>
              ))}
              {v.moth && (
                <g transform={`translate(${at(v.moth.at).x} ${at(v.moth.at).y})`}>
                  <text className="lm-moth" y="24" textAnchor="middle">
                    🦋
                  </text>
                </g>
              )}
            </g>
            <FxLayer list={fx.list} />
          </svg>
          {v.shaky !== null && <div className="lm-note">🔁 {t.flip}</div>}
          {end && (
            <PuzzleEnd
              good={end.solved}
              title={end.solved ? `💡 ${t.solved}` : `⏰ ${t.timeUp}`}
              pts={end.pts}
              lines={[end.solved ? (end.spare ? t.spare(end.spare) : t.all) : t.lit(end.lit, targets)]}
              first={board.first && t.first}
              waiting={board.waiting && t.waiting}
            />
          )}
        </div>
        {board.compact && <div className="pz-side">{tools}</div>}
      </div>
      {!board.compact && <div className="pz-tools">{tools}</div>}
    </div>
  );
}
