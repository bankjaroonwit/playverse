import { useEffect, useRef, useState } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { ZoneBox } from '../_shared/ZoneBox';
import { Board } from './Board';
import { CSS } from './css';
import { FIRST_PTS, firstToDrain, makeStage, type Difficulty, type View } from './logic';
import { TEXT } from './text';

const SHOW_MS = 2800;

/** `p` is only used when players take turns; `n` is the stage. */
type Step = { kind: 'handoff' | 'play'; p: number; n: number };

export function PipeRush({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const count = Number(ctx.settings.stages ?? '3');
  const difficulty = (ctx.settings.difficulty ?? 'normal') as Difficulty;
  const passAndPlay = ctx.mode === 'passAndPlay';
  const sameScreen = ctx.mode === 'sameScreen';
  useGameOrientation(ctx); // re-render on rotation so the zones follow
  const started = life.phase !== 'ready';

  // Everyone gets the same stages, whoever plays first.
  const [stages] = useState(() => {
    const has = (id: string) => ctx.modifiers.includes(id);
    const mods = { rust: has('rust'), quake: has('quake'), dark: has('dark'), surge: has('surge') };
    const size = sameScreen ? { cols: 7, rows: 4 } : { cols: 6, rows: 8 };
    return Array.from({ length: count }, (_, n) => makeStage(ctx.rng, n, size, difficulty, mods));
  });

  const [step, setStep] = useState<Step>({ kind: passAndPlay ? 'handoff' : 'play', p: 0, n: 0 });
  const [scores, setScores] = useState<Record<string, number>>({});
  const [ends, setEnds] = useState<Record<string, View>>({});
  const [first, setFirst] = useState<string[]>([]);
  const endsRef = useRef<Record<string, View>>({});
  const total = useRef<Record<string, number>>({});
  const stats = useRef({ tubs: 0, longest: 0 });

  const active: readonly SessionPlayer[] = sameScreen ? ctx.players : [ctx.players[step.p]!];
  const zones = ctx.input.layoutZones(active.length);

  useEffect(() => {
    if (step.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[step.p]!.id).then(() => {
      if (alive) setStep({ ...step, kind: 'play' });
    });
    return () => {
      alive = false;
    };
  }, [step, started, ctx]);

  const next = () => {
    endsRef.current = {};
    setEnds({});
    setFirst([]);
    setScores({ ...total.current });
    if (step.n + 1 < count) setStep({ ...step, n: step.n + 1 });
    else if (passAndPlay && step.p + 1 < ctx.players.length) {
      ctx.turns.next();
      setStep({ kind: 'handoff', p: step.p + 1, n: 0 });
    } else
      ctx.finish(
        resultFromScores(Object.fromEntries(ctx.players.map((p) => [p.id, total.current[p.id] ?? 0])), {
          scoreUnit: 'points',
          stats: stats.current,
        }),
      );
  };

  const onEnd = (id: string, v: View) => {
    if (endsRef.current[id]) return;
    const all = { ...endsRef.current, [id]: v };
    endsRef.current = all;
    setEnds(all);
    const give = (pid: string, n: number) => {
      total.current[pid] = (total.current[pid] ?? 0) + n;
    };
    give(id, v.pts);
    if (v.end === 'drain') stats.current.tubs++;
    stats.current.longest = Math.max(stats.current.longest, v.fills.length);
    if (!active.every((p) => all[p.id])) return;
    if (sameScreen) {
      const won = firstToDrain(all);
      won.forEach((pid) => give(pid, FIRST_PTS));
      setFirst(won);
    }
    ctx.timer.after(SHOW_MS, next);
  };

  return (
    <div data-full-motion className="pr-app">
      <style>{CSS}</style>
      {!started ? (
        <div className="pr-intro">
          <div className="pr-intro-icon">🚰</div>
          {t.howTo}
        </div>
      ) : step.kind === 'handoff' ? null : (
        zones.map((zone) => {
          const p = active[zone.index]!;
          return (
            <ZoneBox
              key={p.id}
              zone={zone}
              style={{ boxSizing: 'border-box', border: sameScreen ? `3px solid ${p.color.hex}` : undefined }}
            >
              <Board
                key={`${step.p}-${step.n}`}
                ctx={ctx}
                t={t}
                player={p}
                stage={stages[step.n]!}
                n={step.n}
                of={count}
                base={scores[p.id] ?? 0}
                hint={difficulty !== 'hard'}
                compact={sameScreen}
                first={first.includes(p.id)}
                waiting={active.some((x) => !ends[x.id])}
                onEnd={(v) => onEnd(p.id, v)}
              />
            </ZoneBox>
          );
        })
      )}
    </div>
  );
}
