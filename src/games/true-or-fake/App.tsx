import { useEffect, useRef, useState } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
import { ZoneBox } from '../_shared/ZoneBox';
import { STATEMENTS } from './content';
import { RECENT_CAP, buildResult, pickStatements, scoreAnswer, type Pick } from './logic';
import { FAKE_COLOR, REAL_COLOR, TEXT } from './text';

const RECENT_KEY = 'true-or-fake';
/** Long enough to read the one-line reason. */
const REVEAL_MS = 5200;

type Stage =
  | { kind: 'handoff'; p: number }
  | { kind: 'ask'; p: number; q: number }
  | { kind: 'reveal'; p: number; q: number }
  | { kind: 'done'; p: number }
  | { kind: 'summary' };

interface Answer {
  real: boolean;
  sure: boolean;
  points: number;
}

const BTN = {
  border: '3px solid #231942',
  borderRadius: 18,
  color: '#fff',
  fontFamily: 'Mitr, Kanit, sans-serif',
  boxShadow: '0 4px 0 #231942',
  touchAction: 'manipulation',
} as const;

export function TrueOrFake({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const passAndPlay = ctx.mode === 'passAndPlay';
  const count = Number(ctx.settings.questions ?? '12');
  const limitMs = Number(ctx.settings.time ?? '15') * 1000;
  const topic = (ctx.settings.topic ?? 'mix') as Pick;
  const started = life.phase !== 'ready';
  useGameOrientation(ctx);

  const [statements] = useState(() => {
    const list = pickStatements(ctx.rng, STATEMENTS, count, topic, loadRecent(RECENT_KEY));
    rememberRecent(
      RECENT_KEY,
      list.map((s) => s.id),
      RECENT_CAP,
    );
    return list;
  });
  const total = statements.length;

  const [stage, setStage] = useState<Stage>(
    passAndPlay ? { kind: 'handoff', p: 0 } : { kind: 'ask', p: 0, q: 0 },
  );
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [sure, setSure] = useState<Record<string, boolean>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [correct, setCorrect] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const askedAt = useRef(0);
  const answersRef = useRef<Record<string, Answer>>({});
  const totalsRef = useRef(totals);
  const correctRef = useRef(correct);
  const revealedKey = useRef('');

  const active: SessionPlayer[] = passAndPlay ? [ctx.players['p' in stage ? stage.p : 0]!] : [...ctx.players];
  const zones = ctx.input.layoutZones(active.length);
  const qIndex = stage.kind === 'ask' || stage.kind === 'reveal' ? stage.q : 0;
  const statement = statements[qIndex]!;

  const goAsk = (p: number, q: number) => {
    answersRef.current = {};
    setAnswers({});
    setSure({});
    setStage({ kind: 'ask', p, q });
  };

  const reveal = (p: number, q: number) => {
    if (revealedKey.current === `${p}:${q}`) return;
    revealedKey.current = `${p}:${q}`;
    const ids = (passAndPlay ? [ctx.players[p]!] : ctx.players).map((x) => x.id);
    let anyRight = false;
    const next = { ...totalsRef.current };
    const right = { ...correctRef.current };
    for (const id of ids) {
      const a = answersRef.current[id];
      if (!a) continue;
      if (a.points > 0) {
        anyRight = true;
        right[id] = (right[id] ?? 0) + 1;
      }
      if (a.points !== 0) ctx.reportScore(id, a.points);
      next[id] = (next[id] ?? 0) + a.points;
    }
    totalsRef.current = next;
    setTotals(next);
    correctRef.current = right;
    setCorrect(right);
    ctx.hud.setTimer(null);
    ctx.audio.play(anyRight ? 'score' : 'miss');
    setStage({ kind: 'reveal', p, q });
  };

  useEffect(() => {
    if (stage.kind !== 'ask' || !started) return;
    askedAt.current = ctx.timer.now();
    const offFrame = ctx.onFrame((_dt, now) =>
      ctx.hud.setTimer(Math.max(0, limitMs - (now - askedAt.current))),
    );
    const cancel = ctx.timer.after(limitMs, () => reveal(stage.p, stage.q));
    return () => {
      offFrame();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per statement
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

  const canAct = (player: SessionPlayer) =>
    stage.kind === 'ask' && started && life.phase === 'running' && !answersRef.current[player.id];

  const toggleSure = (player: SessionPlayer) => {
    if (!canAct(player)) return;
    setSure((s) => ({ ...s, [player.id]: !s[player.id] }));
    ctx.audio.play('tap');
  };

  const answer = (player: SessionPlayer, real: boolean) => {
    if (!canAct(player) || stage.kind !== 'ask') return;
    const isSure = !!sure[player.id];
    const points = scoreAnswer({
      correct: real === statement.truth,
      sure: isSure,
      elapsedMs: ctx.timer.now() - askedAt.current,
      limitMs,
    });
    answersRef.current = { ...answersRef.current, [player.id]: { real, sure: isSure, points } };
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
                      color: REAL_COLOR,
                    }}
                  >
                    {solo ? t.gotRight(right, total) : t.rightOf(right, total)}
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
            ...BTN,
            marginTop: 6,
            padding: '12px 26px',
            borderRadius: 999,
            background: '#ff4d8d',
            fontSize: 18,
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
        const isSure = mine ? mine.sure : !!sure[p.id];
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
                {started && stage.kind !== 'handoff' && <span>{t.question(qIndex + 1, total)}</span>}
                <span>
                  <span style={{ color: REAL_COLOR }}>✓ {t.correct(correct[p.id] ?? 0)}</span> · {t.total}{' '}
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
                    <div style={{ fontSize: 14, color: '#c2185b', marginTop: 4 }}>{t.sureRule}</div>
                  </div>
                </div>
              ) : (
                <>
                  {/* The statement card; on reveal it gets the TRUE / FAKE stamp and the reason. */}
                  <div
                    style={{
                      flex: 1,
                      minHeight: 0,
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      padding: '10px 12px',
                      borderRadius: 16,
                      background: revealing ? (statement.truth ? '#e8f7ee' : '#fdecee') : '#fff8e7',
                      border: '2px dashed #d9cfe8',
                      textAlign: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'Mitr, Kanit, sans-serif',
                        fontSize: revealing ? 'clamp(14px, 5cqmin, 24px)' : 'clamp(17px, 7cqmin, 34px)',
                        lineHeight: 1.3,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      “{statement.text[ctx.locale]}”
                    </div>
                    {revealing && (
                      <>
                        <div
                          className="animate-pop-in"
                          style={{
                            fontFamily: 'Mitr, Kanit, sans-serif',
                            fontSize: 'clamp(22px, 9cqmin, 44px)',
                            color: statement.truth ? REAL_COLOR : FAKE_COLOR,
                            border: `4px solid ${statement.truth ? REAL_COLOR : FAKE_COLOR}`,
                            borderRadius: 12,
                            padding: '0 14px',
                            transform: 'rotate(-6deg)',
                          }}
                        >
                          {statement.truth ? `✅ ${t.isReal}` : `❌ ${t.isFake}`}
                        </div>
                        <div
                          style={{
                            fontSize: 'clamp(13px, 4.2cqmin, 19px)',
                            color: '#3d335c',
                            lineHeight: 1.35,
                          }}
                        >
                          {statement.why[ctx.locale]}
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      toggleSure(p);
                    }}
                    disabled={revealing || !!mine}
                    style={{
                      alignSelf: 'center',
                      padding: '4px 16px',
                      borderRadius: 999,
                      border: `3px solid ${isSure ? '#c2185b' : '#d9cfe8'}`,
                      background: isSure ? '#ff4d8d' : '#fff',
                      color: isSure ? '#fff' : '#5b4f7a',
                      fontFamily: 'Mitr, Kanit, sans-serif',
                      fontSize: 15,
                      touchAction: 'manipulation',
                      opacity: revealing && !isSure ? 0.4 : 1,
                    }}
                  >
                    {isSure ? t.sureOn : t.sure}
                  </button>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 10,
                      height: 'clamp(54px, 20cqmin, 96px)',
                    }}
                  >
                    {[true, false].map((real) => {
                      const chosen = mine?.real === real;
                      const right = real === statement.truth;
                      const dim = revealing ? !right && !chosen : !!mine && !chosen;
                      return (
                        <button
                          key={String(real)}
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            answer(p, real);
                          }}
                          style={{
                            ...BTN,
                            background: real ? REAL_COLOR : FAKE_COLOR,
                            fontSize: 'clamp(18px, 7cqmin, 32px)',
                            opacity: dim ? 0.3 : 1,
                            outline: chosen ? '4px solid #231942' : 'none',
                            outlineOffset: 2,
                          }}
                        >
                          {revealing && right ? '✓ ' : revealing && chosen ? '✗ ' : real ? '✅ ' : '❌ '}
                          {real ? t.real : t.fake}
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
                    {revealing ? (
                      mine ? (
                        <span
                          style={{
                            color: mine.points > 0 ? REAL_COLOR : mine.points < 0 ? FAKE_COLOR : '#5b4f7a',
                          }}
                        >
                          {t.points(mine.points)}
                        </span>
                      ) : (
                        t.timeUp
                      )
                    ) : mine ? (
                      t.locked
                    ) : (
                      ''
                    )}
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
