import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, PINK, ScoreStrip, SOFT, Title, btn, center, shell } from '../_shared/ui';
import {
  MAX_STEPS,
  buildResult,
  canBank,
  makeStep,
  resolvePick,
  torchDoor,
  type PickOutcome,
  type RunState,
  type Step,
} from './logic';
import { ITEM_EMOJI, SCENES, TEXT } from './text';

type Stage =
  | { kind: 'handoff'; run: number }
  | { kind: 'pick'; run: number; step: Step; state: RunState }
  | { kind: 'reveal'; run: number; step: Step; picked: number; outcome: PickOutcome; state: RunState }
  | { kind: 'runEnd'; run: number; banked: number; top: boolean };

const START: RunState = { pot: 0, cleared: 0, shield: false, torch: false };

export function OneWrongChoice({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const solo = ctx.mode === 'solo';
  const runsEach = Number(ctx.settings.runs ?? '3');
  const totalRuns = n * runsEach;
  const mods = {
    cursed: ctx.modifiers.includes('cursed'),
    greedy: ctx.modifiers.includes('greedy'),
    items: !ctx.modifiers.includes('noItems'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [stage, setStage] = useState<Stage>({ kind: 'handoff', run: 0 });
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const stats = useRef({ bestRun: 0, busts: 0 });

  const player = ctx.players[stage.run % n]!;
  const round = Math.floor(stage.run / n) + 1;
  const newStep = (index: number) => makeStep(ctx.rng, index, { cursed: mods.cursed, items: mods.items });

  // Pass the phone to whoever's run it is (solo goes straight in).
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    const begin = () => alive && setStage({ kind: 'pick', run: stage.run, step: newStep(1), state: START });
    if (solo) queueMicrotask(begin);
    else void ctx.turns.handoff(player.id).then(begin);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
  }, [stage, started]);

  const pick = (door: number) => {
    if (stage.kind !== 'pick' || !running) return;
    const outcome = resolvePick(stage.step, door, stage.state, mods.greedy);
    if (outcome.kind === 'bust') {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
      stats.current.busts += 1;
    } else if (outcome.kind === 'shielded') {
      ctx.audio.play('countdown');
      ctx.haptics.vibrate('medium');
    } else {
      ctx.audio.play('score');
      ctx.haptics.vibrate('light');
    }
    const state = outcome.kind === 'bust' ? stage.state : outcome.state;
    setStage({ kind: 'reveal', run: stage.run, step: stage.step, picked: door, outcome, state });
  };

  const bank = (run: number, pot: number, top = false) => {
    if (pot > 0) {
      const next = { ...totalsRef.current, [player.id]: (totalsRef.current[player.id] ?? 0) + pot };
      totalsRef.current = next;
      setTotals(next);
      ctx.reportScore(player.id, pot);
      stats.current.bestRun = Math.max(stats.current.bestRun, pot);
      ctx.audio.play('win');
    }
    setStage({ kind: 'runEnd', run, banked: pot, top });
  };

  const goOn = () => {
    if (stage.kind !== 'reveal' || !running) return;
    if (stage.state.cleared >= MAX_STEPS) return bank(stage.run, stage.state.pot, true);
    ctx.audio.play('tap');
    setStage({ kind: 'pick', run: stage.run, step: newStep(stage.step.index + 1), state: stage.state });
  };

  const nextRun = () => {
    if (stage.kind !== 'runEnd' && !(stage.kind === 'reveal' && stage.outcome.kind === 'bust')) return;
    if (stage.kind === 'reveal') return setStage({ kind: 'runEnd', run: stage.run, banked: 0, top: false });
    if (stage.run + 1 >= totalRuns) {
      ctx.finish(buildResult(totalsRef.current, stats.current));
      return;
    }
    if (!solo) ctx.turns.next();
    setStage({ kind: 'handoff', run: stage.run + 1 });
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🚪</div>
        <Title size={22}>{t.howTo}</Title>
      </div>
    );
  }
  if (stage.kind === 'handoff') return <div style={center} />;

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: SOFT }}>
      <Avatar id={player.avatarId} color={player.color.hex} size={30} />
      <span style={{ fontFamily: DISPLAY, color: INK, fontSize: 16 }}>
        {solo ? player.name : t.run(player.name)}
      </span>
      <span style={{ flex: 1 }} />
      <span>{t.round(round, runsEach)}</span>
    </div>
  );

  if (stage.kind === 'runEnd') {
    return (
      <div style={center}>
        {header}
        <div className="animate-pop-in" style={{ fontSize: 72 }}>
          {stage.banked > 0 ? '💰' : '💀'}
        </div>
        {stage.top && <div style={{ color: GREEN, fontFamily: DISPLAY }}>{t.top}</div>}
        <Title size={30}>{t.runOver(stage.banked)}</Title>
        <ScoreStrip players={ctx.players} totals={totals} highlight={player.id} />
        <button type="button" onClick={nextRun} style={btn(PINK, '#fff')}>
          {stage.run + 1 >= totalRuns ? t.finish : t.next}
        </button>
      </div>
    );
  }

  const { step, state } = stage;
  const scene = SCENES[(step.index - 1) % SCENES.length]!;
  const lit = stage.kind === 'pick' && state.torch ? torchDoor(step) : -1;
  const reveal = stage.kind === 'reveal' ? stage : null;
  const bankable = canBank(state.cleared, mods.greedy);

  return (
    <div style={{ ...shell, background: scene.bg, transition: 'background 300ms' }}>
      {header}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Title size={26}>{t.step(step.index)}</Title>
        <span style={{ fontSize: 14, color: SOFT }}>
          {t.pot} <b style={{ fontFamily: DISPLAY, fontSize: 30, color: INK }}>{state.pot}</b>
        </span>
      </div>
      {/* Progress ladder */}
      <div style={{ display: 'flex', gap: 4 }}>
        {Array.from({ length: MAX_STEPS }, (_, i) => (
          <span
            key={i}
            style={{
              flex: 1,
              height: 8,
              borderRadius: 4,
              background:
                i < state.cleared ? GREEN : i === step.index - 1 ? '#ffc93c' : 'rgba(35,25,66,0.15)',
            }}
          />
        ))}
      </div>
      <div style={{ textAlign: 'center', fontSize: 15, minHeight: 22, color: SOFT }}>
        {stage.kind === 'pick'
          ? lit >= 0
            ? t.torchHint
            : step.traps.length > 1
              ? t.pickCursed
              : t.pick
          : ''}
        {state.shield && stage.kind === 'pick' ? ` · ${t.haveShield}` : ''}
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${step.doors}, 1fr)`,
          gap: 10,
          alignItems: 'center',
        }}
      >
        {Array.from({ length: step.doors }, (_, door) => {
          const trap = step.traps.includes(door);
          const item = step.item?.door === door ? step.item.kind : null;
          const opened = !!reveal;
          const chosen = reveal?.picked === door;
          return (
            <button
              key={`${step.index}-${door}`}
              type="button"
              disabled={!!reveal}
              onClick={() => pick(door)}
              className={chosen ? 'animate-pop-in' : undefined}
              style={{
                height: 'min(100%, 220px)',
                borderRadius: 22,
                border: `${chosen ? 5 : 3}px solid ${INK}`,
                background: opened ? (trap ? '#ffd6d6' : '#e3fbe9') : '#fff',
                boxShadow: door === lit ? `0 0 0 5px #fff3a0, 0 0 24px 8px #ffe066` : `0 4px 0 ${INK}`,
                fontSize: 'min(14vmin, 64px)',
                opacity: opened && !chosen ? 0.6 : 1,
                touchAction: 'manipulation',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <span>{opened ? (trap ? scene.trap : item ? ITEM_EMOJI[item] : '✨') : scene.door}</span>
              <span style={{ fontFamily: DISPLAY, fontSize: 18 }}>{opened ? '' : door + 1}</span>
            </button>
          );
        })}
      </div>

      <div
        style={{
          minHeight: 120,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          justifyContent: 'flex-end',
        }}
      >
        {reveal && (
          <>
            <div
              style={{
                textAlign: 'center',
                fontFamily: DISPLAY,
                fontSize: 22,
                color: reveal.outcome.kind === 'bust' ? PINK : INK,
              }}
            >
              {reveal.outcome.kind === 'bust'
                ? t.bust
                : reveal.outcome.kind === 'shielded'
                  ? t.shielded
                  : t.safe(reveal.outcome.gained)}
            </div>
            {reveal.outcome.kind === 'safe' && reveal.outcome.item && (
              <div style={{ textAlign: 'center', fontSize: 15 }}>{t.item[reveal.outcome.item]}</div>
            )}
            {reveal.outcome.kind === 'bust' ? (
              <button type="button" onClick={nextRun} style={btn(PINK, '#fff')}>
                {t.next}
              </button>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  disabled={!bankable || state.pot === 0}
                  onClick={() => running && bank(reveal.run, state.pot)}
                  style={{
                    ...btn(
                      bankable && state.pot > 0 ? GREEN : '#e9e4f2',
                      bankable && state.pot > 0 ? '#fff' : SOFT,
                    ),
                    fontSize: 18,
                    boxShadow: bankable ? `0 4px 0 ${INK}` : 'none',
                  }}
                >
                  {bankable ? t.bank(state.pot) : t.bankLocked}
                </button>
                <button type="button" onClick={goOn} style={{ ...btn(PINK, '#fff'), fontSize: 20 }}>
                  {t.goOn}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
