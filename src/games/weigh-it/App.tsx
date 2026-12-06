import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { fx, prepareCanvas } from '../_shared/canvas';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, Note, PAPER, PINK, SOFT, SUN, Title, btn, center } from '../_shared/ui';
import {
  WEIGHTS,
  beamAngle,
  buildResult,
  createPour,
  formatGrams,
  levelOf,
  inAir,
  makePlan,
  roundBonus,
  roundTypes,
  scoreTurn,
  settled,
  stepNeedle,
  stepPour,
  sum,
  turnSeconds,
  type Food,
  type Needle,
  type Pour,
  type RoundPlan,
  type TurnScore,
} from './logic';
import {
  LW,
  drawBalance,
  drawBowl,
  drawCat,
  drawGrains,
  drawKitchen,
  drawPlate,
  drawSack,
  drawScale,
  layout,
  stepGrains,
  type Grain,
} from './render';
import { TEXT } from './text';

type Stage =
  | { kind: 'handoff'; round: number; i: number }
  | { kind: 'intro'; round: number; i: number }
  | { kind: 'play'; round: number; i: number }
  | { kind: 'result'; round: number; i: number; score: TurnScore }
  | { kind: 'summary'; round: number; scores: Record<string, TurnScore>; bonus: Record<string, number> };

interface Turn {
  t: number;
  pour: Pour;
  needle: Needle;
  holding: boolean;
  items: Food[];
  weights: number[];
  beam: { a: number; v: number };
  ended: boolean;
  settleT: number;
  catAt: number;
  grains: Grain[];
  measured: number;
}

const CAT_SEC = 1.4;

function newTurn(catAt: number): Turn {
  return {
    t: 0,
    pour: createPour(),
    needle: { value: 0, vel: 0 },
    holding: false,
    items: [],
    weights: [],
    beam: { a: -0.32, v: 0 },
    ended: false,
    settleT: 0,
    catAt,
    grains: [],
    measured: 0,
  };
}

/** Dial maximum: a round number comfortably above the target. */
function dialMax(target: number): number {
  const raw = target * 1.6;
  const step = raw > 2000 ? 1000 : raw > 600 ? 500 : 100;
  return Math.ceil(raw / step) * step;
}

function lcdText(g: number): string {
  const v = Math.max(0, Math.round(g));
  return v >= 1000 ? `${(v / 1000).toFixed(2)}kg` : `${v}g`;
}

export function WeighIt({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const players = ctx.players;
  const solo = players.length === 1;
  const rounds = Number(ctx.settings.rounds ?? '3');
  const mods = {
    blind: ctx.modifiers.includes('blind'),
    wind: ctx.modifiers.includes('wind'),
    cat: ctx.modifiers.includes('cat'),
    timer: ctx.modifiers.includes('timer'),
  };
  const level = levelOf(ctx.settings.level);
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const fullAllowance = () => ({ presses: level.presses, removals: level.removals, moves: level.moves });

  const [plans] = useState<RoundPlan[]>(() =>
    roundTypes(ctx.rng, rounds, ctx.settings.mode ?? 'mix').map((type) => makePlan(ctx.rng, type)),
  );
  const [catTimes] = useState<number[]>(() =>
    plans.map((p) => ctx.rng.range(2, turnSeconds(p.type, mods) - 3)),
  );
  const [stage, setStage] = useState<Stage>(() =>
    solo ? { kind: 'intro', round: 0, i: 0 } : { kind: 'handoff', round: 0, i: 0 },
  );
  const stageRef = useLatest(stage);
  const [timeLeft, setTimeLeft] = useState(() => turnSeconds(plans[0]!.type, mods));
  const [onPlate, setOnPlate] = useState<Food[]>([]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [settling, setSettling] = useState(false);
  /** What is left of this turn's limited pours, removals and weight moves (null = unlimited). */
  const [left, setLeft] = useState(fullAllowance);
  const leftRef = useLatest(left);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const roundScores = useRef<Record<string, TurnScore>>({});
  const perfects = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const turn = useRef<Turn>(newTurn(catTimes[0] ?? 99));

  const plan = plans[stage.round]!;
  const limit = turnSeconds(plan.type, mods);

  const endTurn = () => {
    const tr = turn.current;
    if (tr.ended) return;
    tr.ended = true;
    tr.holding = false;
    tr.settleT = 0;
    setSettling(true);
  };

  const finishTurn = (round: number, i: number) => {
    const p = plans[round]!;
    const tr = turn.current;
    const measured =
      p.type === 'pour'
        ? tr.pour.mass
        : p.type === 'items'
          ? sum(tr.items.map((f) => f.grams))
          : sum(tr.weights);
    const score = scoreTurn(measured, p.target);
    const id = players[i]!.id;
    roundScores.current[id] = score;
    if (score.perfect) perfects.current += 1;
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + score.points };
    totalsRef.current = next;
    setTotals(next);
    if (score.points) ctx.reportScore(id, score.points);
    ctx.audio.play(score.perfect ? 'win' : score.points >= 4 ? 'score' : 'miss');
    if (score.perfect) ctx.haptics.vibrate('success');
    setSettling(false);
    setStage({ kind: 'result', round, i, score });
  };

  // Simulation and drawing.
  useEffect(() => {
    if (!started) return;
    return ctx.onFrame((dtMs) => {
      const st = stageRef.current;
      const p = plans[st.round]!;
      const tr = turn.current;
      const dt = dtMs / 1000;
      const lim = turnSeconds(p.type, mods);
      const view = prepareCanvas(canvas.current);
      const playing = st.kind === 'play';
      let catK = 0;

      if (playing) {
        if (!tr.ended) {
          tr.t += dt;
          setTimeLeft(Math.max(0, Math.ceil(lim - tr.t)));
          if (tr.t >= lim) {
            ctx.audio.play('countdown');
            endTurn();
          }
        } else tr.settleT += dt;
        if (mods.cat && tr.t > tr.catAt && tr.t < tr.catAt + CAT_SEC) catK = (tr.t - tr.catAt) / CAT_SEC;
      }

      // Physics for the current challenge.
      const catLoad = catK > 0 ? p.target * 0.55 : 0;
      if (p.type === 'pour') {
        if (playing) {
          stepPour(tr.pour, dt, tr.holding && !tr.ended, p.target, mods.wind, ctx.rng, level);
          if (tr.holding && !tr.ended && view) {
            const { spout } = layout(view.h / (view.w / LW));
            const n = Math.min(12, 2 + Math.round(tr.pour.flow / (p.target * 0.03)));
            for (let k = 0; k < n; k++)
              tr.grains.push({
                x: spout.x + fx(-4, 4),
                y: spout.y + fx(-2, 2),
                vx: fx(-25, 25),
                vy: fx(40, 120),
                color: p.material.colors[k % 2]!,
                inBowl: true,
              });
          }
        }
        stepNeedle(tr.needle, tr.pour.mass + catLoad, dt);
      } else if (p.type === 'items') {
        stepNeedle(tr.needle, sum(tr.items.map((f) => f.grams)) + catLoad, dt);
      } else {
        const target = beamAngle(p.target + catLoad, sum(tr.weights), level.deadZone);
        tr.beam.v += (40 * (target - tr.beam.a) - 6 * tr.beam.v) * dt;
        tr.beam.a += tr.beam.v * dt;
      }

      if (playing && tr.ended) {
        const done =
          p.type === 'pour'
            ? (inAir(tr.pour) === 0 && tr.settleT > 0.9 && settled(tr.needle, tr.pour.mass)) || tr.settleT > 3
            : tr.settleT > (p.type === 'balance' ? 1.3 : 1.0);
        if (done) finishTurn(st.round, (st as { i: number }).i);
      }

      if (!view) return;
      const s = view.w / LW;
      const lh = view.h / s;
      const g = view.g;
      g.save();
      g.scale(s, s);
      drawKitchen(g, lh, performance.now() / 1000);
      const blind = mods.blind && playing && tr.t > 1;
      if (p.type === 'balance') {
        drawBalance(g, lh, tr.beam.a, tr.weights, catK);
      } else {
        drawScale(
          g,
          lh,
          tr.needle.value,
          dialMax(p.target),
          level.lcd || !playing || tr.ended ? lcdText(tr.needle.value) : null,
          blind,
          level.notch ? p.target : null,
        );
        if (p.type === 'pour') {
          tr.grains = stepGrains(tr.grains, dt, lh, tr.pour.gust > 0);
          drawBowl(g, lh, tr.pour.mass / (p.target * 1.7), p.material);
          drawGrains(g, tr.grains);
          drawSack(g, lh, tr.holding && !tr.ended ? 1 : 0, p.material, p.material.name[ctx.locale]);
          if (tr.pour.gust > 0 && playing) {
            g.font = '34px sans-serif';
            g.fillText('🌬️', 18, layout(lh).spout.y + 40);
          }
        } else drawPlate(g, lh, tr.items);
        if (catK > 0) drawCat(g, lh, catK);
      }
      g.restore();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one frame loop per session
  }, [started]);

  /** Fresh state for a player's turn, then the handoff (or straight to the intro when solo). */
  const startTurn = (round: number, i: number) => {
    turn.current = newTurn(catTimes[round] ?? 99);
    setOnPlate([]);
    setChosen([]);
    setSettling(false);
    setLeft(fullAllowance());
    setTimeLeft(turnSeconds(plans[round]!.type, mods));
    setStage(solo ? { kind: 'intro', round, i } : { kind: 'handoff', round, i });
  };

  // Pass the phone at the start of each turn.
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

  const setHold = (on: boolean) => {
    const tr = turn.current;
    if (stage.kind !== 'play' || tr.ended) return;
    if (on && !tr.holding) {
      const presses = leftRef.current.presses;
      if (!running || presses === 0) return;
      if (presses !== null) setLeft((l) => ({ ...l, presses: presses - 1 }));
    }
    tr.holding = on && running;
  };

  const addFood = (f: Food) => {
    const tr = turn.current;
    if (stage.kind !== 'play' || tr.ended || !running || tr.items.length >= 14) return;
    tr.items = [...tr.items, f];
    setOnPlate(tr.items);
    ctx.audio.play('tap');
  };

  const removeFood = () => {
    const tr = turn.current;
    const removals = leftRef.current.removals;
    if (stage.kind !== 'play' || tr.ended || !running || !tr.items.length || removals === 0) return;
    if (removals !== null) setLeft((l) => ({ ...l, removals: removals - 1 }));
    tr.items = tr.items.slice(0, -1);
    setOnPlate(tr.items);
    ctx.audio.play('click');
  };

  const toggleWeight = (index: number) => {
    const tr = turn.current;
    const moves = leftRef.current.moves;
    if (stage.kind !== 'play' || tr.ended || !running || moves === 0) return;
    if (moves !== null) setLeft((l) => ({ ...l, moves: moves - 1 }));
    const next = chosen.includes(index) ? chosen.filter((x) => x !== index) : [...chosen, index];
    setChosen(next);
    tr.weights = next.map((k) => WEIGHTS[k]!);
    ctx.audio.play('tap');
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
        <div style={{ fontSize: 72 }}>⚖️</div>
        <Title size={24}>{t.howTo}</Title>
        <Note>{t.howToSub}</Note>
      </div>
    );
  }

  const player = 'i' in stage ? players[stage.i]! : players[0]!;
  const roundLabel = t.round(stage.round + 1, rounds);
  const targetText = formatGrams(plan.target, ctx.locale);
  const kindName = t.kind[plan.type];

  const targetCard = (
    <div style={targetBox}>
      <div style={{ fontSize: 12, color: SOFT }}>
        {roundLabel} · {kindName}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, justifyContent: 'center' }}>
        <span style={{ fontSize: 14 }}>{plan.type === 'balance' ? t.boxLabel : t.target}</span>
        <span style={{ fontFamily: DISPLAY, fontSize: 30, lineHeight: 1.1 }}>
          {plan.type === 'balance' ? '?' : targetText}
        </span>
      </div>
    </div>
  );

  const overlay = (() => {
    switch (stage.kind) {
      case 'handoff':
        return <div style={{ ...center, background: PAPER }} />;
      case 'intro':
        return (
          <div style={{ ...center, background: 'rgba(255,246,233,.92)' }}>
            {!solo && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Avatar id={player.avatarId} color={player.color.hex} size={36} />
                <span style={{ fontFamily: DISPLAY, fontSize: 18 }}>{player.name}</span>
              </span>
            )}
            <div style={{ fontSize: 13, color: SOFT }}>{roundLabel}</div>
            <div style={{ fontSize: 52 }}>{t.kindIcon[plan.type]}</div>
            <Title size={24}>{kindName}</Title>
            <div style={{ fontFamily: DISPLAY, fontSize: 40, color: PINK }}>
              {plan.type === 'balance' ? t.matchBox : targetText}
            </div>
            <Note>{t.kindHow(plan.type, plan.material.name[ctx.locale])}</Note>
            {t.levelRule(plan.type, level) && (
              <div style={{ fontSize: 14, color: PINK, fontFamily: DISPLAY }}>
                {t.levelRule(plan.type, level)}
              </div>
            )}
            <div style={{ fontSize: 13, color: SOFT }}>
              ⏱️ {t.seconds(limit)}
              {mods.blind && plan.type !== 'balance' ? ` · 🙈 ${t.blindNote}` : ''}
            </div>
            <button type="button" onClick={begin} style={btn(PINK, '#fff')}>
              {t.start}
            </button>
          </div>
        );
      case 'play':
        return (
          <>
            {targetCard}
            <div style={timerPill}>⏱️ {timeLeft}</div>
            <div style={controls}>{settling ? <div style={waitNote}>{t.weighing}</div> : playControls()}</div>
          </>
        );
      case 'result': {
        const s = stage.score;
        return (
          <div style={{ ...center, justifyContent: 'flex-end', padding: '12px 12px 18px' }}>
            <div className="animate-pop-in" style={panel}>
              {!solo && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Avatar id={player.avatarId} color={player.color.hex} size={26} />
                  <span style={{ fontFamily: DISPLAY }}>{player.name}</span>
                </span>
              )}
              <div style={{ fontSize: 13, color: SOFT }}>
                {plan.type === 'balance' ? t.boxWas : t.target} {targetText}
              </div>
              <div style={{ fontFamily: DISPLAY, fontSize: 44, lineHeight: 1 }}>
                {formatGrams(s.measured, ctx.locale)}
              </div>
              <div
                style={{
                  fontFamily: DISPLAY,
                  fontSize: 20,
                  color: s.perfect ? GREEN : s.points ? INK : PINK,
                }}
              >
                {s.perfect ? t.perfect : s.measured > s.target ? t.over(s.diff) : t.under(s.diff)}
              </div>
              <div style={{ fontFamily: DISPLAY, fontSize: 28, color: s.points ? GREEN : SOFT }}>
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
        const list = [...players].sort((a, b) => stage.scores[a.id]!.diff - stage.scores[b.id]!.diff);
        return (
          <div style={{ ...center, background: 'rgba(35,25,66,.45)' }}>
            <div className="animate-pop-in" style={panel}>
              <div style={{ fontSize: 13, color: SOFT }}>
                {roundLabel} · {plan.type === 'balance' ? t.boxWas : t.target} {targetText}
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
                          {formatGrams(s.measured, ctx.locale)} · {t.off(s.diff)}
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

  function playControls() {
    if (plan.type === 'pour') {
      return (
        <div style={{ display: 'flex', gap: 10, width: '100%' }}>
          <button
            type="button"
            onPointerDown={(e) => {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Synthetic or already-released pointers cannot be captured; holding still works.
              }
              setHold(true);
            }}
            onPointerUp={() => setHold(false)}
            onPointerCancel={() => setHold(false)}
            onLostPointerCapture={() => setHold(false)}
            onContextMenu={(e) => e.preventDefault()}
            disabled={left.presses === 0}
            style={{
              ...btn(SUN),
              flex: 2,
              fontSize: 19,
              padding: '16px 8px',
              touchAction: 'none',
              opacity: left.presses === 0 ? 0.45 : 1,
            }}
          >
            {t.hold}
            {left.presses !== null && <span style={{ fontSize: 14 }}> {t.timesLeft(left.presses)}</span>}
          </button>
          <button type="button" onClick={endTurn} style={{ ...btn(GREEN, '#fff'), flex: 1, fontSize: 18 }}>
            {t.done}
          </button>
        </div>
      );
    }
    if (plan.type === 'items') {
      return (
        <div style={{ display: 'grid', gap: 8, width: '100%' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {plan.foods.map((f) => (
              <button key={f.def.id} type="button" onClick={() => addFood(f)} style={foodBtn}>
                <span style={{ fontSize: 26, lineHeight: 1 }}>{f.def.emoji}</span>
                <span style={{ fontSize: 11 }}>{f.def.name[ctx.locale]}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={removeFood}
              disabled={!onPlate.length || left.removals === 0}
              style={{
                ...btn(),
                flex: 1,
                fontSize: 16,
                padding: '10px 6px',
                opacity: onPlate.length && left.removals !== 0 ? 1 : 0.5,
              }}
            >
              ↩ {t.remove}
              {left.removals !== null && <span style={{ fontSize: 13 }}> {t.timesLeft(left.removals)}</span>}
            </button>
            <button
              type="button"
              onClick={endTurn}
              style={{ ...btn(GREEN, '#fff'), flex: 1, fontSize: 16, padding: '10px 6px' }}
            >
              {t.done}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div style={{ display: 'grid', gap: 8, width: '100%' }}>
        {left.moves !== null && (
          <div
            style={{ ...waitNote, fontSize: 14, padding: '2px 12px', justifySelf: 'center', borderWidth: 2 }}
          >
            {t.movesLeft(left.moves)}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {WEIGHTS.map((w, k) => {
            const on = chosen.includes(k);
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                disabled={left.moves === 0}
                onClick={() => toggleWeight(k)}
                style={{
                  ...foodBtn,
                  background: on ? SUN : '#fff',
                  boxShadow: on ? `0 2px 0 ${INK}` : `0 3px 0 ${INK}`,
                  opacity: left.moves === 0 && !on ? 0.5 : 1,
                }}
              >
                <span style={{ fontFamily: DISPLAY, fontSize: 15 }}>{w >= 1000 ? '1kg' : `${w}g`}</span>
              </button>
            );
          })}
          <button type="button" onClick={endTurn} style={{ ...foodBtn, background: GREEN, color: '#fff' }}>
            <span style={{ fontFamily: DISPLAY, fontSize: 14 }}>{t.done}</span>
          </button>
        </div>
      </div>
    );
  }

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
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />
      {overlay}
    </div>
  );
}

const targetBox: CSSProperties = {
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
};

const controls: CSSProperties = {
  position: 'absolute',
  left: 10,
  right: 10,
  bottom: 10,
  display: 'flex',
  justifyContent: 'center',
};

const waitNote: CSSProperties = {
  fontFamily: DISPLAY,
  fontSize: 20,
  background: '#fff',
  border: `3px solid ${INK}`,
  borderRadius: 18,
  padding: '12px 22px',
};

const foodBtn: CSSProperties = {
  display: 'grid',
  justifyItems: 'center',
  gap: 2,
  padding: '6px 2px',
  background: '#fff',
  border: `2.5px solid ${INK}`,
  borderRadius: 14,
  boxShadow: `0 3px 0 ${INK}`,
  fontFamily: 'Kanit, sans-serif',
  color: INK,
  touchAction: 'manipulation',
  cursor: 'pointer',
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
