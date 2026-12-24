import { useState } from 'react';
import { PuzzleRounds } from '../_shared/puzzleRounds';
import type { GameAppProps } from '../_shared/react';
import { Bench, type BenchShared } from './Bench';
import { CSS } from './css';
import { makeLevel, makeTroubles, specFor, type Difficulty } from './logic';
import { TEXT } from './text';

const GLUED = 3;

export function LaserMirror({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const count = Number(ctx.settings.stages ?? '5');
  // Everyone gets the same stages (and moths), whoever plays first.
  const [shared] = useState<BenchShared>(() => {
    const has = (id: string) => ctx.modifiers.includes(id);
    const difficulty = (ctx.settings.difficulty ?? 'easy') as Difficulty;
    const limitMs = Number(ctx.settings.time ?? '180') * 1000;
    const small = ctx.mode === 'sameScreen';
    const size = small ? { cols: 6, rows: 5 } : { cols: 7, rows: 8 };
    const levels = Array.from({ length: count }, (_, n) =>
      makeLevel(ctx.rng, size, specFor(difficulty, n, small), has('glued') ? GLUED : 0),
    );
    return {
      t,
      limitMs,
      blind: has('blind'),
      levels,
      troubles: levels.map(() => makeTroubles(ctx.rng, limitMs, has('flip'), has('moth'))),
    };
  });
  return (
    <PuzzleRounds
      ctx={ctx}
      life={life}
      count={count}
      css={CSS}
      Board={Bench}
      shared={shared}
      intro={
        <>
          <div className="pz-intro-icon">🔦</div>
          {t.howTo}
        </>
      }
    />
  );
}
