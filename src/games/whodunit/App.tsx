import { useEffect, useRef, useState } from 'react';
import { resultFromScores } from '@/core/score';
import type { GameAppProps } from '../_shared/react';
import { CaseView, type Outcome } from './CaseView';
import { CSS } from './css';
import { levelOf, makeCase, type Case } from './logic';
import { TEXT } from './text';

interface Turn {
  n: number;
  stage: 'handoff' | 'play';
  file: Case;
}

export function Whodunit({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rounds = Number(ctx.settings.cases ?? '3');
  const seconds = Number(ctx.settings.time ?? '60');
  const passing = ctx.mode === 'passAndPlay';
  const count = ctx.players.length;
  const [mods] = useState(() => ({
    liar: ctx.modifiers.includes('liar'),
    disguise: ctx.modifiers.includes('disguise'),
    blur: ctx.modifiers.includes('blur'),
    rush: ctx.modifiers.includes('rush'),
  }));
  const limitMs = seconds * 1000 * (mods.rush ? 0.5 : 1);

  const [crimes] = useState(() => ctx.rng.shuffle([...t.crimes]));
  const newTurn = (n: number): Turn => ({
    n,
    stage: passing ? 'handoff' : 'play',
    file: makeCase(ctx.rng, levelOf(Math.floor(n / count), rounds), mods),
  });
  const [turn, setTurn] = useState<Turn>(() => newTurn(0));
  const [scores, setScores] = useState<Record<string, number>>({});
  const solved = useRef(0);
  const started = life.phase !== 'ready';
  const player = ctx.players[turn.n % count]!;

  useEffect(() => {
    if (turn.stage !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[turn.n % count]!.id).then(() => {
      if (alive) setTurn({ ...turn, stage: 'play' });
    });
    return () => {
      alive = false;
    };
  }, [turn, started, ctx, count]);

  const onScored = (o: Outcome) => {
    if (o.right) solved.current++;
    setScores((s) => ({ ...s, [player.id]: (s[player.id] ?? 0) + o.points }));
  };

  const onNext = () => {
    if (turn.n + 1 >= rounds * count) {
      ctx.finish(
        resultFromScores(Object.fromEntries(ctx.players.map((p) => [p.id, scores[p.id] ?? 0])), {
          scoreUnit: 'points',
          stats: { solved: solved.current },
        }),
      );
      return;
    }
    if (passing) ctx.turns.next();
    setTurn(newTurn(turn.n + 1));
  };

  return (
    <div data-full-motion className="wd-app">
      <style>{CSS}</style>
      {!started ? (
        <div className="wd-ready">
          <div>🕵️</div>
          {t.howTo}
        </div>
      ) : turn.stage === 'handoff' ? null : (
        <CaseView
          key={turn.n}
          ctx={ctx}
          t={t}
          file={turn.file}
          crime={crimes[turn.n % crimes.length]!}
          player={player}
          round={Math.floor(turn.n / count) + 1}
          rounds={rounds}
          total={scores[player.id] ?? 0}
          limitMs={limitMs}
          mods={mods}
          last={turn.n + 1 >= rounds * count}
          onScored={onScored}
          onNext={onNext}
        />
      )}
    </div>
  );
}
