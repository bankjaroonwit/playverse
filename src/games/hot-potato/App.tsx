import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PAPER, PINK, ScoreStrip, SOFT, Title, btn, center, shell } from '../_shared/ui';
import {
  buildResult,
  makeTask,
  nextHolder,
  rollFuse,
  roundPoints,
  tickInterval,
  type Fuse,
  type Task,
} from './logic';
import { DARES, TEXT } from './text';

type Stage =
  | { kind: 'start'; round: number; holder: number }
  | { kind: 'live'; round: number }
  | { kind: 'boom'; round: number; holder: number; dare: number | null };

export function HotPotato({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const rounds = Number(ctx.settings.rounds ?? '5');
  const fuse = (ctx.settings.fuse ?? 'normal') as Fuse;
  const mods = {
    hard: ctx.modifiers.includes('hard'),
    reverse: ctx.modifiers.includes('reverse'),
    dares: ctx.modifiers.includes('dares'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [stage, setStage] = useState<Stage>({ kind: 'start', round: 1, holder: 0 });
  const [holder, setHolder] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [task, setTask] = useState<Task>(() => makeTask(ctx.rng, mods.hard));
  const [taskKey, setTaskKey] = useState(0);
  const [done, setDone] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [heat, setHeat] = useState(0);
  const [flash, setFlash] = useState('');
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const holderRef = useRef(0);
  const totalsRef = useRef(totals);
  const passes = useRef<Record<string, number>>(Object.fromEntries(ctx.players.map((p) => [p.id, 0])));
  const boomed = useRef(-1);

  const newTask = (avoid?: Task['kind']) => {
    setTask(makeTask(ctx.rng, mods.hard, avoid));
    setTaskKey((k) => k + 1);
    setDone(false);
  };

  const explode = (round: number) => {
    if (boomed.current === round) return;
    boomed.current = round;
    const victim = ctx.players[holderRef.current]!;
    const pts = roundPoints(
      ctx.players.map((p) => p.id),
      victim.id,
    );
    const next = { ...totalsRef.current };
    for (const [id, v] of Object.entries(pts)) {
      if (!v) continue;
      next[id] = (next[id] ?? 0) + v;
      ctx.reportScore(id, v);
    }
    totalsRef.current = next;
    setTotals(next);
    ctx.audio.play('miss');
    ctx.haptics.vibrate('heavy');
    setStage({
      kind: 'boom',
      round,
      holder: holderRef.current,
      dare: mods.dares ? ctx.rng.int(0, DARES.length - 1) : null,
    });
  };

  // Round start: hand the phone to the first holder (game time is frozen meanwhile).
  useEffect(() => {
    if (stage.kind !== 'start' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[stage.holder]!.id, { message: t.secret }).then(() => {
      if (!alive) return;
      holderRef.current = stage.holder;
      setHolder(stage.holder);
      setDir(1);
      setHeat(0);
      newTask();
      setStage({ kind: 'live', round: stage.round });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per round start
  }, [stage, started]);

  // Live: hidden fuse plus ticking that speeds up.
  useEffect(() => {
    if (stage.kind !== 'live') return;
    const fuseMs = rollFuse(ctx.rng, fuse);
    const lit = ctx.timer.now();
    let cancelTick = () => {};
    const tick = () => {
      const elapsed = ctx.timer.now() - lit;
      ctx.audio.play('tick');
      setPulse((p) => p + 1);
      setHeat(Math.min(1, elapsed / fuseMs));
      if (elapsed > fuseMs * 0.7) ctx.haptics.vibrate('light');
      cancelTick = ctx.timer.after(tickInterval(elapsed, fuseMs), tick);
    };
    tick();
    const cancelFuse = ctx.timer.after(fuseMs, () => explode(stage.round));
    return () => {
      cancelTick();
      cancelFuse();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one fuse per round
  }, [stage]);

  const pass = () => {
    if (stage.kind !== 'live' || !done || !running) return;
    const me = ctx.players[holderRef.current]!;
    passes.current[me.id] = (passes.current[me.id] ?? 0) + 1;
    let d = dir;
    if (mods.reverse && ctx.rng.chance(0.25)) {
      d = d === 1 ? -1 : 1;
      setDir(d);
      setFlash(t.reversed);
      ctx.timer.after(1200, () => setFlash(''));
    }
    const nextIndex = nextHolder(holderRef.current, d, n);
    holderRef.current = nextIndex;
    setHolder(nextIndex);
    ctx.turns.next();
    ctx.audio.play('handoff');
    ctx.haptics.vibrate('medium');
    newTask(task.kind);
  };

  const completeTask = () => {
    if (done) return;
    setDone(true);
    ctx.audio.play('score');
    ctx.haptics.vibrate('success');
  };

  const failTask = () => {
    ctx.audio.play('miss');
    ctx.haptics.vibrate('error');
    newTask(task.kind);
  };

  const nextRound = () => {
    if (stage.kind !== 'boom') return;
    if (stage.round >= rounds) {
      ctx.finish(buildResult(totalsRef.current, passes.current));
      return;
    }
    setStage({ kind: 'start', round: stage.round + 1, holder: nextHolder(stage.holder, 1, n) });
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 80 }}>💣</div>
        <Title size={24}>{t.howTo}</Title>
      </div>
    );
  }

  if (stage.kind === 'start') return <div style={center} />;

  if (stage.kind === 'boom') {
    const victim = ctx.players[stage.holder]!;
    return (
      <div style={{ ...center, background: '#ffe1e1' }}>
        <div className="animate-pop-in" style={{ fontSize: 96 }}>
          💥
        </div>
        <Title size={40}>{t.boom}</Title>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Avatar id={victim.avatarId} color={victim.color.hex} size={48} />
          <Title size={24}>{t.exploded(victim.name)}</Title>
        </span>
        <div style={{ color: SOFT }}>{t.survivors}</div>
        {stage.dare !== null && (
          <div
            style={{
              background: '#fff',
              border: `3px dashed ${PINK}`,
              borderRadius: 18,
              padding: '10px 16px',
              maxWidth: 320,
            }}
          >
            <div style={{ fontSize: 13, color: PINK }}>{t.dare}</div>
            <div style={{ fontFamily: DISPLAY, fontSize: 20 }}>{DARES[stage.dare]![ctx.locale]}</div>
          </div>
        )}
        <ScoreStrip players={ctx.players} totals={totals} />
        <button type="button" onClick={nextRound} style={btn(PINK, '#fff')}>
          {stage.round >= rounds ? t.finish : t.nextRound}
        </button>
      </div>
    );
  }

  const me = ctx.players[holder]!;
  const next = ctx.players[nextHolder(holder, dir, n)]!;
  const bg = `rgb(255, ${Math.round(246 - heat * 70)}, ${Math.round(233 - heat * 110)})`;

  return (
    <div style={{ ...shell, background: heat > 0 ? bg : PAPER, transition: 'background 400ms' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: SOFT }}>
        <span>{t.round(stage.round, rounds)}</span>
        {flash && <b style={{ color: PINK }}>{flash}</b>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
        <span style={{ color: SOFT }}>{t.holding}</span>
        <Avatar id={me.avatarId} color={me.color.hex} size={44} />
        <Title size={28}>{me.name}</Title>
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          key={taskKey}
          style={{
            flex: 1,
            minHeight: 0,
            background: '#fff',
            border: `3px solid ${INK}`,
            borderRadius: 22,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            position: 'relative',
          }}
        >
          <TaskView
            task={task}
            done={done}
            running={running}
            pulse={pulse}
            ctx={ctx}
            onDone={completeTask}
            onFail={failTask}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={pass}
        disabled={!done}
        style={{
          ...btn(done ? '#2ec27e' : '#e9e4f2', done ? '#fff' : SOFT),
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          fontSize: done ? 26 : 18,
          padding: '10px 16px',
          boxShadow: done ? `0 4px 0 ${INK}` : 'none',
        }}
      >
        <span>{done ? `${t.pass}` : t.doTask}</span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 15,
            whiteSpace: 'nowrap',
          }}
        >
          {t.passTo} <Avatar id={next.avatarId} color={next.color.hex} size={26} /> {next.name}
        </span>
      </button>
    </div>
  );
}

function TaskView({
  task,
  done,
  running,
  pulse,
  ctx,
  onDone,
  onFail,
}: {
  task: Task;
  done: boolean;
  running: boolean;
  pulse: number;
  ctx: GameAppProps['ctx'];
  onDone: () => void;
  onFail: () => void;
}) {
  const t = TEXT[ctx.locale];
  const [taps, setTaps] = useState(0);
  const [hold, setHold] = useState(0);
  const [nextNum, setNextNum] = useState(1);
  const holdFrom = useRef<number | null>(null);
  const onDoneRef = useLatest(onDone);

  // Hold task: fill while pressed, drop back when released early.
  useEffect(() => {
    if (task.kind !== 'hold' || done) return;
    return ctx.onFrame((_dt, now) => {
      if (holdFrom.current === null) return;
      const k = Math.min(1, (now - holdFrom.current) / task.ms);
      setHold(k);
      if (k >= 1) {
        holdFrom.current = null;
        onDoneRef.current();
      }
    });
  }, [task, done, ctx, onDoneRef]);

  const bomb = (size: number, onPress?: () => void) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        if (running) onPress?.();
      }}
      style={{
        fontSize: size,
        lineHeight: 1,
        background: 'none',
        border: 'none',
        transform: `scale(${pulse % 2 ? 1.08 : 1})`,
        transition: 'transform 90ms',
        touchAction: 'manipulation',
        cursor: 'pointer',
      }}
    >
      💣
    </button>
  );

  const heading = (text: string) => (
    <div style={{ fontFamily: DISPLAY, fontSize: 20, textAlign: 'center' }}>{done ? t.done : text}</div>
  );

  const grid = (items: React.ReactNode[], cols: number) => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gap: 10,
        flex: 1,
        alignContent: 'center',
      }}
    >
      {items}
    </div>
  );

  const choice = (key: string, label: React.ReactNode, ok: boolean, size = 34) => (
    <button
      key={key}
      type="button"
      disabled={done}
      onPointerDown={(e) => {
        e.preventDefault();
        if (!running || done) return;
        if (ok) onDone();
        else onFail();
      }}
      style={{ ...btn(), fontSize: size, padding: '14px 8px', boxShadow: `0 3px 0 ${INK}` }}
    >
      {label}
    </button>
  );

  switch (task.kind) {
    case 'tap':
      return (
        <>
          {heading(t.tap(task.count))}
          <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
            {bomb(110, () => {
              if (done) return;
              const k = taps + 1;
              setTaps(k);
              ctx.audio.play('tap');
              if (k >= task.count) onDone();
            })}
          </div>
          <div style={{ textAlign: 'center', fontFamily: DISPLAY, fontSize: 22 }}>
            {Math.min(taps, task.count)} / {task.count}
          </div>
        </>
      );
    case 'hold':
      return (
        <>
          {heading(t.hold)}
          <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
            <button
              type="button"
              disabled={done}
              onPointerDown={(e) => {
                e.preventDefault();
                if (running && !done) holdFrom.current = ctx.timer.now();
              }}
              onPointerUp={() => {
                holdFrom.current = null;
                if (!done) setHold(0);
              }}
              onPointerLeave={() => {
                holdFrom.current = null;
                if (!done) setHold(0);
              }}
              style={{
                width: 150,
                height: 150,
                borderRadius: '50%',
                border: `4px solid ${INK}`,
                background: `conic-gradient(#2ec27e ${hold * 360}deg, #fff ${hold * 360}deg)`,
                fontSize: 64,
                touchAction: 'none',
              }}
            >
              💣
            </button>
          </div>
        </>
      );
    case 'match':
      return (
        <>
          {heading(t.match)}
          <div style={{ textAlign: 'center', fontSize: 56 }}>{task.target}</div>
          {grid(
            task.options.map((e) => choice(e, e, e === task.target)),
            task.options.length > 4 ? 3 : 2,
          )}
        </>
      );
    case 'math':
      return (
        <>
          {heading(t.math)}
          <div style={{ textAlign: 'center', fontFamily: DISPLAY, fontSize: 48 }}>{task.text} = ?</div>
          {grid(
            task.options.map((v) => choice(String(v), v, v === task.answer, 30)),
            3,
          )}
        </>
      );
    case 'order':
      return (
        <>
          {heading(t.order(task.count))}
          <div style={{ flex: 1, position: 'relative' }}>
            {task.positions.map((p, i) => {
              const num = i + 1;
              const hit = num < nextNum || done;
              return (
                <button
                  key={num}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (!running || done || hit) return;
                    if (num !== nextNum) return onFail();
                    ctx.audio.play('tap');
                    if (num === task.count) onDone();
                    setNextNum(num + 1);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${p.x * 100}%`,
                    top: `${p.y * 100}%`,
                    transform: 'translate(-50%, -50%)',
                    width: 62,
                    height: 62,
                    borderRadius: '50%',
                    border: `3px solid ${INK}`,
                    background: hit ? '#c8f7dc' : '#fff',
                    fontFamily: DISPLAY,
                    fontSize: 28,
                    boxShadow: hit ? 'none' : `0 3px 0 ${INK}`,
                    touchAction: 'manipulation',
                  }}
                >
                  {num}
                </button>
              );
            })}
          </div>
        </>
      );
  }
}
