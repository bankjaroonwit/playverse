import { useEffect, useRef, useState } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
import { ZoneBox } from '../_shared/ZoneBox';
import { QUESTIONS } from './content/questions';
import {
  BLACKOUT_MS,
  RECENT_CAP,
  buildResult,
  choiceOrders,
  filterBank,
  pickQuestions,
  scoreAnswer,
} from './logic';

import { CATEGORY_CHIP, SLOTS, TEXT } from './text';

const RECENT_KEY = 'quiz-mayhem';

type Stage =
  | { kind: 'handoff'; p: number }
  | { kind: 'ask'; p: number; q: number }
  | { kind: 'reveal'; p: number; q: number }
  /** Pass & play: player p answered every question (their own tally before the handoff). */
  | { kind: 'done'; p: number }
  /** Everyone has finished: how many each got right, then on to the rankings. */
  | { kind: 'summary' };

interface Answer {
  choice: number;
  points: number;
}

const REVEAL_MS = 2400;

export function QuizMayhem({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const passAndPlay = ctx.mode === 'passAndPlay';
  const count = Number(ctx.settings.questions ?? '10');
  const limitMs = Number(ctx.settings.time ?? '20') * 1000;
  const mods = {
    shuffle: ctx.modifiers.includes('shuffle'),
    blackout: ctx.modifiers.includes('blackout'),
    double: ctx.modifiers.includes('double'),
  };
  const started = life.phase !== 'ready';
  useGameOrientation(ctx);

  // Fixed for the whole game (and identical for every player in pass & play).
  const [plan] = useState(() => {
    const bank = filterBank(QUESTIONS, ctx.settings.category ?? 'all', ctx.settings.level ?? 'deep', count);
    const questions = pickQuestions(ctx.rng, bank, count, loadRecent(RECENT_KEY));
    rememberRecent(
      RECENT_KEY,
      questions.map((q) => q.id),
      RECENT_CAP,
    );
    const ids = ctx.players.map((p) => p.id);
    return { questions, orders: questions.map(() => choiceOrders(ctx.rng, ids, mods.shuffle)) };
  });
  const total = plan.questions.length;

  const [stage, setStage] = useState<Stage>(
    passAndPlay ? { kind: 'handoff', p: 0 } : { kind: 'ask', p: 0, q: 0 },
  );
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [blackout, setBlackout] = useState(false);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const askedAt = useRef(0);
  const answersRef = useRef<Record<string, Answer>>({});
  const [correct, setCorrect] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const correctRef = useRef(correct);
  const totalsRef = useRef(totals);
  const revealedKey = useRef('');

  const active: SessionPlayer[] = passAndPlay ? [ctx.players['p' in stage ? stage.p : 0]!] : [...ctx.players];
  const zones = ctx.input.layoutZones(active.length);
  const qIndex = stage.kind === 'ask' || stage.kind === 'reveal' ? stage.q : 0;
  const question = plan.questions[qIndex]!;
  const isDouble = mods.double && qIndex === total - 1;

  const goAsk = (p: number, q: number) => {
    answersRef.current = {};
    setAnswers({});
    setBlackout(false);
    setStage({ kind: 'ask', p, q });
  };

  const reveal = (p: number, q: number) => {
    if (revealedKey.current === `${p}:${q}`) return; // answer and time-up in the same frame
    revealedKey.current = `${p}:${q}`;
    const ids = (passAndPlay ? [ctx.players[p]!] : ctx.players).map((x) => x.id);
    let anyCorrect = false;
    const next = { ...totalsRef.current };
    const right = { ...correctRef.current };
    for (const id of ids) {
      const a = answersRef.current[id];
      if (!a) continue;
      if (a.points > 0) {
        anyCorrect = true;
        right[id] = (right[id] ?? 0) + 1;
        ctx.reportScore(id, a.points);
      }
      next[id] = (next[id] ?? 0) + a.points;
    }
    totalsRef.current = next;
    setTotals(next);
    correctRef.current = right;
    setCorrect(right);
    ctx.hud.setTimer(null);
    ctx.audio.play(anyCorrect ? 'score' : 'miss');
    setStage({ kind: 'reveal', p, q });
  };

  // Asking: HUD countdown, optional blackout, time limit. Game timers freeze on pause.
  useEffect(() => {
    if (stage.kind !== 'ask' || !started) return;
    askedAt.current = ctx.timer.now();
    const offFrame = ctx.onFrame((_dt, now) =>
      ctx.hud.setTimer(Math.max(0, limitMs - (now - askedAt.current))),
    );
    const cancels = [ctx.timer.after(limitMs, () => reveal(stage.p, stage.q))];
    if (mods.blackout) cancels.push(ctx.timer.after(BLACKOUT_MS, () => setBlackout(true)));
    return () => {
      offFrame();
      cancels.forEach((c) => c());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per question
  }, [stage, started]);

  useEffect(() => {
    if (stage.kind !== 'reveal') return;
    return ctx.timer.after(REVEAL_MS, () => {
      if (stage.q + 1 < total) return goAsk(stage.p, stage.q + 1);
      if (passAndPlay && stage.p + 1 < ctx.players.length) return setStage({ kind: 'done', p: stage.p });
      setStage({ kind: 'summary' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per reveal
  }, [stage]);

  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[stage.p]!.id).then(() => alive && goAsk(stage.p, 0));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
  }, [stage, started]);

  const answer = (player: SessionPlayer, slot: number) => {
    if (stage.kind !== 'ask' || !started || life.phase !== 'running' || answersRef.current[player.id]) return;
    const choice = plan.orders[stage.q]![player.id]![slot]!;
    const points = scoreAnswer({
      correct: choice === question.answer,
      elapsedMs: ctx.timer.now() - askedAt.current,
      limitMs,
      double: isDouble,
    });
    answersRef.current = { ...answersRef.current, [player.id]: { choice, points } };
    setAnswers(answersRef.current);
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
    if (active.every((p) => answersRef.current[p.id])) reveal(stage.p, stage.q);
  };

  const nextPlayer = () => {
    if (stage.kind !== 'done') return;
    ctx.turns.next();
    setStage({ kind: 'handoff', p: stage.p + 1 });
  };

  if (stage.kind === 'done' || stage.kind === 'summary') {
    const rows =
      stage.kind === 'done'
        ? [ctx.players[stage.p]!]
        : [...ctx.players].sort((a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0));
    const solo = rows.length === 1;
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflowY: 'auto',
          fontFamily: 'Kanit, sans-serif',
          color: '#231942',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          padding: 16,
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 26 }}>
          {stage.kind === 'done' ? t.finished(rows[0]!.name) : t.summary}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 'min(100%, 420px)' }}>
          {rows.map((p) => {
            const right = correct[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className="animate-pop-in"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: solo ? '16px 14px' : '10px 12px',
                  border: `3px solid ${p.color.hex}`,
                  borderRadius: 18,
                  background: '#fff',
                  textAlign: 'left',
                }}
              >
                <Avatar id={p.avatarId} color={p.color.hex} size={solo ? 52 : 38} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 17 }}>{p.name}</span>
                    <span style={{ color: '#5b4f7a', fontSize: 14 }}>{t.score(totals[p.id] ?? 0)}</span>
                  </div>
                  <div
                    style={{
                      fontFamily: 'Mitr, Kanit, sans-serif',
                      fontSize: solo ? 24 : 18,
                      color: '#2a9d55',
                    }}
                  >
                    {solo ? t.gotRight(right, total) : t.rightOf(right, total)}
                  </div>
                  {/* One pip per question: green for each right answer. */}
                  <div style={{ display: 'flex', gap: 3, marginTop: 4 }}>
                    {Array.from({ length: total }, (_, i) => (
                      <span
                        key={i}
                        style={{
                          flex: 1,
                          height: 7,
                          borderRadius: 4,
                          background: i < right ? '#2a9d55' : '#e4dff0',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() =>
            stage.kind === 'done'
              ? nextPlayer()
              : ctx.finish(buildResult(totalsRef.current, correctRef.current))
          }
          style={{
            marginTop: 6,
            padding: '12px 26px',
            borderRadius: 999,
            border: '3px solid #231942',
            background: '#ff4d8d',
            color: '#fff',
            fontFamily: 'Mitr, Kanit, sans-serif',
            fontSize: 18,
            boxShadow: '0 4px 0 #231942',
          }}
        >
          {stage.kind === 'done' ? t.next(ctx.players[stage.p + 1]!.name) : t.seeResults}
        </button>
      </div>
    );
  }

  const revealing = stage.kind === 'reveal';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        fontFamily: 'Kanit, sans-serif',
        color: '#231942',
        userSelect: 'none',
      }}
    >
      {zones.map((zone) => {
        const p = active[zone.index]!;
        const mine = answers[p.id];
        const order = plan.orders[qIndex]![p.id]!;
        return (
          <ZoneBox
            key={p.id}
            zone={zone}
            style={{ padding: 6, boxSizing: 'border-box' }}
            innerStyle={{ padding: 6, boxSizing: 'border-box' }}
          >
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                border: `3px solid ${p.color.hex}`,
                borderRadius: 20,
                background: '#fff',
                padding: 10,
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  columnGap: 8,
                  fontSize: 13,
                  color: '#5b4f7a',
                }}
              >
                <span style={{ fontFamily: 'Mitr, Kanit, sans-serif', color: p.color.hex }}>{p.name}</span>
                {started && stage.kind !== 'handoff' && (
                  <span>
                    {t.question(qIndex + 1, total)}
                    {CATEGORY_CHIP[question.category] && (
                      <span
                        style={{
                          marginLeft: 6,
                          padding: '1px 8px',
                          borderRadius: 999,
                          background: '#f1ecff',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {CATEGORY_CHIP[question.category]!.emoji}{' '}
                        {CATEGORY_CHIP[question.category]![ctx.locale]}
                        {question.level === 'deep' ? ' 🔥' : ''}
                      </span>
                    )}
                  </span>
                )}
                <span>
                  <span style={{ color: '#2a9d55' }}>✓ {t.correct(correct[p.id] ?? 0)}</span> · {t.total}{' '}
                  {totals[p.id] ?? 0}
                </span>
              </div>

              {!started || stage.kind === 'handoff' ? (
                <div style={{ flex: 1, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
                  <div>
                    <div
                      style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 'clamp(22px, 9cqmin, 40px)' }}
                    >
                      {t.ready}
                    </div>
                    <div style={{ fontSize: 15, color: '#5b4f7a' }}>{t.rules(total, limitMs / 1000)}</div>
                  </div>
                </div>
              ) : (
                <>
                  {isDouble && (
                    <div style={{ fontSize: 13, color: '#c2185b', textAlign: 'center' }}>{t.double}</div>
                  )}
                  <div
                    style={{
                      fontFamily: 'Mitr, Kanit, sans-serif',
                      fontSize: 'clamp(15px, 6.4cqmin, 30px)',
                      lineHeight: 1.25,
                      textAlign: 'center',
                      minHeight: '2.5em',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {blackout && !revealing ? t.hidden : question.q[ctx.locale]}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: 'grid',
                      // Two columns where there is room, one tall column in narrow zones.
                      gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                      gridAutoRows: '1fr',
                      gap: 8,
                      minHeight: 0,
                    }}
                  >
                    {order.map((choice, slot) => {
                      const s = SLOTS[slot]!;
                      const chosen = mine?.choice === choice;
                      const correct = choice === question.answer;
                      const dim = revealing ? !correct && !chosen : !!mine && !chosen;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            answer(p, slot);
                          }}
                          style={{
                            background: s.color,
                            color: '#fff',
                            border: chosen ? '4px solid #231942' : '4px solid transparent',
                            borderRadius: 16,
                            padding: '6px 8px',
                            fontFamily: 'inherit',
                            fontSize: 'clamp(13px, 4.6cqmin, 22px)',
                            lineHeight: 1.2,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            textAlign: 'left',
                            opacity: dim ? 0.3 : 1,
                            boxShadow: revealing && correct ? '0 0 0 4px #fff, 0 0 0 7px #2a9d55' : 'none',
                            touchAction: 'manipulation',
                            minHeight: 0,
                            overflow: 'hidden',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <span aria-hidden style={{ fontSize: '1.1em' }}>
                            {revealing && correct ? '✓' : revealing && chosen ? '✗' : s.shape}
                          </span>
                          <span>{question.choices[ctx.locale][choice]}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div
                    style={{
                      textAlign: 'center',
                      fontSize: 15,
                      minHeight: 22,
                      fontFamily: 'Mitr, Kanit, sans-serif',
                    }}
                  >
                    {revealing ? (mine ? t.points(mine.points) : t.timeUp) : mine ? t.locked : ''}
                  </div>
                </>
              )}
            </div>
          </ZoneBox>
        );
      })}
    </div>
  );
}
