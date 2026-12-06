import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Avatar } from '@/ui';
import { prepareCanvas } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, Note, PAPER, PINK, SOFT, Title, btn, center } from '../_shared/ui';
import {
  buildResult,
  centroid,
  cutsNeeded,
  makePlans,
  pieces,
  roundBonus,
  scoreCut,
  shares,
  toShapeSpace,
  turnSeconds,
  type CutScore,
  type Line,
  type Pt,
  type RoundPlan,
} from './logic';
import {
  LW,
  drawCutLine,
  drawPlannedCut,
  drawShape,
  drawShares,
  drawTable,
  viewFor,
  type PieceView,
} from './render';
import { TEXT } from './text';

type Stage =
  | { kind: 'handoff'; round: number; i: number }
  | { kind: 'intro'; round: number; i: number }
  | { kind: 'play'; round: number; i: number }
  | { kind: 'result'; round: number; i: number; score: CutScore }
  | { kind: 'summary'; round: number; scores: Record<string, CutScore>; bonus: Record<string, number> };

interface Turn {
  t: number;
  lines: Line[];
  drag: { a: Pt; b: Pt } | null;
  ended: boolean;
  endT: number;
  slash: { a: Pt; b: Pt; t: number } | null;
  rot: number;
}

const SPIN = 0.7;
const GHOST_AT = 1.5;
/** Seconds the pieces take to slide apart before the score shows. */
const SHOW_SEC = 1.3;
const MIN_SWIPE = 24;

const newTurn = (rot: number): Turn => ({
  t: 0,
  lines: [],
  drag: null,
  ended: false,
  endT: 0,
  slash: null,
  rot,
});

/** Pieces sliding apart: k goes 0 → 1. */
function spread(plan: RoundPlan, lines: Line[], k: number): PieceView[] {
  const parts = pieces(plan.shape.poly, lines);
  const gap = 0.14 * k;
  if (lines.length === 1) {
    const l = lines[0]!;
    const dx = l.b[0] - l.a[0];
    const dy = l.b[1] - l.a[1];
    const len = Math.hypot(dx, dy) || 1;
    // The side(l, p) > 0 piece lies towards (-dy, dx).
    const n: Pt = [-dy / len, dx / len];
    return parts.map((poly, i) => ({
      poly,
      off: [n[0] * gap * (i ? -1 : 1), n[1] * gap * (i ? -1 : 1)] as Pt,
    }));
  }
  return parts.map((poly) => {
    if (poly.length < 3) return { poly, off: [0, 0] as Pt };
    const [x, y] = centroid(poly);
    const len = Math.hypot(x, y) || 1;
    return { poly, off: [(x / len) * gap, (y / len) * gap] as Pt };
  });
}

export function FairSlice({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const players = ctx.players;
  const solo = players.length === 1;
  const rounds = Number(ctx.settings.rounds ?? '3');
  const mods = {
    spin: ctx.modifiers.includes('spin'),
    ghost: ctx.modifiers.includes('ghost'),
    odd: ctx.modifiers.includes('odd'),
    quick: ctx.modifiers.includes('quick'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [plans] = useState<RoundPlan[]>(() => makePlans(ctx.rng, rounds, ctx.settings.mode ?? 'mix', mods));
  const [rots] = useState<number[]>(() => plans.map(() => (mods.spin ? ctx.rng.range(0, Math.PI * 2) : 0)));
  const [stage, setStage] = useState<Stage>(() =>
    solo ? { kind: 'intro', round: 0, i: 0 } : { kind: 'handoff', round: 0, i: 0 },
  );
  const stageRef = useLatest(stage);
  const [timeLeft, setTimeLeft] = useState(() => turnSeconds(plans[0]!.type, mods));
  const [cutsDone, setCutsDone] = useState(0);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const roundScores = useRef<Record<string, CutScore>>({});
  const perfects = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const turn = useRef<Turn>(newTurn(rots[0] ?? 0));

  const plan = plans[stage.round]!;
  const limit = turnSeconds(plan.type, mods);
  const need = cutsNeeded(plan.type);

  const finishTurn = (round: number, i: number) => {
    const p = plans[round]!;
    const score = scoreCut(p, turn.current.lines);
    const id = players[i]!.id;
    roundScores.current[id] = score;
    if (score.perfect) perfects.current += 1;
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + score.points };
    totalsRef.current = next;
    setTotals(next);
    if (score.points) ctx.reportScore(id, score.points);
    ctx.audio.play(score.perfect ? 'win' : score.points >= 4 ? 'score' : 'miss');
    if (score.perfect) ctx.haptics.vibrate('success');
    setStage({ kind: 'result', round, i, score });
  };

  const endTurn = () => {
    const tr = turn.current;
    if (tr.ended) return;
    tr.ended = true;
    tr.endT = tr.t;
    tr.drag = null;
  };

  useEffect(() => {
    if (!started) return;
    return ctx.onFrame((dtMs) => {
      const st = stageRef.current;
      const p = plans[st.round]!;
      const tr = turn.current;
      const dt = dtMs / 1000;
      const playing = st.kind === 'play';
      const lim = turnSeconds(p.type, mods);
      if (playing) {
        tr.t += dt;
        if (!tr.ended) {
          if (mods.spin) tr.rot += SPIN * dt;
          setTimeLeft(Math.max(0, Math.ceil(lim - tr.t)));
          if (tr.t >= lim) {
            ctx.audio.play('countdown');
            endTurn();
          }
        } else if (tr.t - tr.endT >= SHOW_SEC) {
          finishTurn(st.round, (st as { i: number }).i);
        }
      }

      const view = prepareCanvas(canvas.current);
      if (!view) return;
      const s = view.w / LW;
      const lh = view.h / s;
      const g = view.g;
      g.save();
      g.scale(s, s);
      drawTable(g, lh);
      const v = viewFor(lh, tr.rot);
      const done = tr.ended || st.kind === 'result' || st.kind === 'summary';
      const cutDone = done && tr.lines.length >= cutsNeeded(p.type);
      const k = cutDone ? Math.min(1, (tr.t - tr.endT) / 0.5) : 0;
      const parts = cutDone ? spread(p, tr.lines, st.kind === 'play' ? k : 1) : null;
      let alpha = 1;
      if (mods.ghost && playing && !tr.ended) alpha = Math.max(0, 1 - (tr.t - GHOST_AT) / 0.5);
      drawShape(g, v, p.shape, parts, alpha, tr.lines);
      if (!cutDone) for (const l of tr.lines) drawPlannedCut(g, v, l, lh);
      if (tr.drag && playing && !tr.ended) drawCutLine(g, lh, tr.drag.a, tr.drag.b, 'guide');
      if (tr.slash) {
        const f = 1 - (tr.t - tr.slash.t) / 0.35;
        if (f > 0) drawCutLine(g, lh, tr.slash.a, tr.slash.b, 'slash', f);
      }
      if (parts && k >= 1) {
        const values = shares(p.shape.poly, tr.lines);
        const want = p.type === 'quarters' ? [25] : [p.split, 100 - p.split];
        drawShares(g, v, parts, values, (pct) => want.some((w) => Math.abs(pct - w) <= 1));
      }
      g.restore();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one frame loop per session
  }, [started]);

  const startTurn = (round: number, i: number) => {
    turn.current = newTurn(rots[round] ?? 0);
    setCutsDone(0);
    setTimeLeft(turnSeconds(plans[round]!.type, mods));
    setStage(solo ? { kind: 'intro', round, i } : { kind: 'handoff', round, i });
  };

  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(players[stage.i]!.id).then(() => {
      if (alive) setStage({ kind: 'intro', round: stage.round, i: stage.i });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per turn
  }, [stage, started]);

  const begin = () => {
    if (stage.kind !== 'intro' || !running) return;
    ctx.audio.play('go');
    setStage({ kind: 'play', round: stage.round, i: stage.i });
  };

  /** Pointer position in logical units. */
  const toLogical = (e: ReactPointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = LW / Math.max(1, r.width);
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const tr = turn.current;
    if (stage.kind !== 'play' || tr.ended || !running) return;
    const p = toLogical(e);
    tr.drag = { a: p, b: p };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointers cannot be captured; dragging still works.
    }
  };

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const tr = turn.current;
    if (!tr.drag) return;
    tr.drag.b = toLogical(e);
  };

  const onUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const tr = turn.current;
    const d = tr.drag;
    tr.drag = null;
    if (!d || stage.kind !== 'play' || tr.ended || !running) return;
    const b = toLogical(e);
    if (Math.hypot(b[0] - d.a[0], b[1] - d.a[1]) < MIN_SWIPE) return;
    const el = e.currentTarget.getBoundingClientRect();
    const lh = (el.height * LW) / Math.max(1, el.width);
    const v = viewFor(lh, tr.rot);
    tr.lines.push({ a: toShapeSpace(d.a, v.c, v.s, v.rot), b: toShapeSpace(b, v.c, v.s, v.rot) });
    tr.slash = { a: d.a, b, t: tr.t };
    setCutsDone(tr.lines.length);
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
    if (tr.lines.length >= cutsNeeded(plans[stage.round]!.type)) endTurn();
  };

  const afterResult = () => {
    if (stage.kind !== 'result' || !running) return;
    if (!solo) ctx.turns.next();
    if (stage.i + 1 < players.length) {
      startTurn(stage.round, stage.i + 1);
      return;
    }
    if (solo) {
      nextRound(stage.round);
      return;
    }
    const scores = { ...roundScores.current };
    const bonus = roundBonus(scores);
    const next = { ...totalsRef.current };
    for (const [id, b] of Object.entries(bonus)) {
      if (!b) continue;
      next[id] = (next[id] ?? 0) + b;
      ctx.reportScore(id, b);
    }
    totalsRef.current = next;
    setTotals(next);
    setStage({ kind: 'summary', round: stage.round, scores, bonus });
  };

  const nextRound = (round: number) => {
    roundScores.current = {};
    if (round + 1 >= rounds) {
      ctx.finish(buildResult(totalsRef.current, perfects.current));
      return;
    }
    startTurn(round + 1, 0);
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🔪</div>
        <Title size={24}>{t.howTo}</Title>
        <Note>{t.howToSub}</Note>
      </div>
    );
  }

  const player = 'i' in stage ? players[stage.i]! : players[0]!;
  const roundLabel = t.round(stage.round + 1, rounds);
  const goal = t.goal(plan.type, plan.split);
  const shapeName = plan.shape.name[ctx.locale];

  const verdict = (s: CutScore) => {
    if (!s.cut) return t.noCut;
    if (s.perfect) return t.perfect;
    const main =
      plan.type === 'quarters' ? t.quarterOff(s.error) : t.split(s.shares[1] ?? 0, s.shares[0] ?? 100);
    return s.toppings ? `${main} · ${t.toppings(s.toppings[0], s.toppings[1])}` : main;
  };

  const overlay = (() => {
    switch (stage.kind) {
      case 'handoff':
        return <div style={{ ...center, background: PAPER }} />;
      case 'intro':
        return (
          <div style={{ ...center, background: 'rgba(255,246,233,.9)' }}>
            {!solo && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Avatar id={player.avatarId} color={player.color.hex} size={36} />
                <span style={{ fontFamily: DISPLAY, fontSize: 18 }}>{player.name}</span>
              </span>
            )}
            <div style={{ fontSize: 13, color: SOFT }}>{roundLabel}</div>
            <Title size={26}>{shapeName}</Title>
            <div style={{ fontFamily: DISPLAY, fontSize: 30, color: PINK }}>{goal}</div>
            <Note>{t.how(plan.type)}</Note>
            <div style={{ fontSize: 13, color: SOFT }}>
              ⏱️ {t.seconds(limit)}
              {mods.spin ? ` · 🌀 ${t.spinNote}` : ''}
              {mods.ghost ? ` · 👻 ${t.ghostNote}` : ''}
            </div>
            <button type="button" onClick={begin} style={btn(PINK, '#fff')}>
              {t.start}
            </button>
          </div>
        );
      case 'play':
        return (
          <>
            <div style={topCard}>
              <div style={{ fontSize: 12, color: SOFT }}>
                {roundLabel} · {shapeName}
              </div>
              <div style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 1.15 }}>{goal}</div>
            </div>
            <div style={timerPill}>⏱️ {timeLeft}</div>
            <div style={hint}>{need > 1 ? t.cutCount(cutsDone, need) : t.swipe}</div>
          </>
        );
      case 'result': {
        const s = stage.score;
        return (
          <div
            style={{
              ...center,
              justifyContent: 'flex-end',
              padding: '12px 12px 18px',
              pointerEvents: 'none',
            }}
          >
            <div className="animate-pop-in" style={{ ...panel, pointerEvents: 'auto' }}>
              {!solo && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Avatar id={player.avatarId} color={player.color.hex} size={26} />
                  <span style={{ fontFamily: DISPLAY }}>{player.name}</span>
                </span>
              )}
              <div style={{ fontSize: 13, color: SOFT }}>
                {shapeName} · {goal}
              </div>
              <div
                style={{
                  fontFamily: DISPLAY,
                  fontSize: 24,
                  color: s.perfect ? GREEN : s.points ? INK : PINK,
                }}
              >
                {verdict(s)}
              </div>
              <div style={{ fontFamily: DISPLAY, fontSize: 30, color: s.points ? GREEN : SOFT }}>
                +{s.points}
              </div>
              <button type="button" onClick={afterResult} style={btn(PINK, '#fff')}>
                {stage.i + 1 < players.length
                  ? t.nextPlayer(players[stage.i + 1]!.name)
                  : solo
                    ? stage.round + 1 >= rounds
                      ? t.results
                      : t.nextRound
                    : t.summary}
              </button>
            </div>
          </div>
        );
      }
      case 'summary': {
        const list = [...players].sort(
          (a, b) =>
            stage.scores[b.id]!.points - stage.scores[a.id]!.points ||
            stage.scores[a.id]!.error - stage.scores[b.id]!.error,
        );
        return (
          <div style={{ ...center, background: 'rgba(35,25,66,.45)' }}>
            <div className="animate-pop-in" style={panel}>
              <div style={{ fontSize: 13, color: SOFT }}>
                {roundLabel} · {shapeName} · {goal}
              </div>
              <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                {list.map((p) => {
                  const s = stage.scores[p.id]!;
                  const b = stage.bonus[p.id] ?? 0;
                  return (
                    <div key={p.id} style={row}>
                      <Avatar id={p.avatarId} color={p.color.hex} size={28} />
                      <div style={{ flex: 1, textAlign: 'left', lineHeight: 1.15 }}>
                        <div style={{ fontFamily: DISPLAY }}>{p.name}</div>
                        <div style={{ fontSize: 12, color: SOFT }}>
                          {verdict(s)}
                          {b ? ` · ${t.best}` : ''}
                        </div>
                      </div>
                      <div style={{ fontFamily: DISPLAY, fontSize: 18, color: GREEN }}>+{s.points + b}</div>
                      <div style={{ fontSize: 12, color: SOFT, minWidth: 48, textAlign: 'right' }}>
                        {t.total} {totals[p.id] ?? 0}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => running && nextRound(stage.round)}
                style={btn(PINK, '#fff')}
              >
                {stage.round + 1 >= rounds ? t.results : t.nextRound}
              </button>
            </div>
          </div>
        );
      }
    }
  })();

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        fontFamily: 'Kanit, sans-serif',
        color: INK,
      }}
    >
      <canvas
        ref={canvas}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (turn.current.drag = null)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none',
        }}
      />
      {overlay}
    </div>
  );
}

const topCard: CSSProperties = {
  position: 'absolute',
  top: 8,
  left: '50%',
  transform: 'translateX(-50%)',
  textAlign: 'center',
  background: '#fff',
  border: `3px solid ${INK}`,
  borderRadius: 18,
  padding: '4px 16px 6px',
  boxShadow: `0 3px 0 ${INK}`,
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
};

const timerPill: CSSProperties = {
  position: 'absolute',
  top: 14,
  right: 10,
  fontFamily: DISPLAY,
  fontSize: 16,
  background: '#fff',
  border: `2px solid ${INK}`,
  borderRadius: 999,
  padding: '2px 10px',
  pointerEvents: 'none',
};

const hint: CSSProperties = {
  position: 'absolute',
  left: '50%',
  bottom: 18,
  transform: 'translateX(-50%)',
  fontFamily: DISPLAY,
  fontSize: 17,
  background: '#fff',
  border: `3px solid ${INK}`,
  borderRadius: 18,
  padding: '8px 18px',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
};

const panel: CSSProperties = {
  display: 'grid',
  justifyItems: 'center',
  gap: 8,
  width: 'min(94%, 380px)',
  maxHeight: '100%',
  overflowY: 'auto',
  background: PAPER,
  border: `3px solid ${INK}`,
  borderRadius: 24,
  padding: '14px 14px 16px',
  boxShadow: `0 5px 0 ${INK}`,
};

const row: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  background: '#fff',
  border: `2px solid ${INK}`,
  borderRadius: 14,
  padding: '5px 10px 5px 5px',
};
