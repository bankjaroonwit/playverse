import { useState } from 'react';
import { PuzzleRounds } from '../_shared/puzzleRounds';
import type { GameAppProps } from '../_shared/react';
import { Lot, type LotShared } from './Lot';
import { CSS } from './css';
import { makeTroubles, pickLots, type Tier } from './logic';
import { TEXT } from './text';

export function ParkingJam({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const count = Number(ctx.settings.lots ?? '3');
  // Everyone gets the same lots (and cats and guards), whoever plays first.
  const [shared] = useState<LotShared>(() => {
    const has = (id: string) => ctx.modifiers.includes(id);
    const limitMs = Number(ctx.settings.time ?? '180') * 1000;
    const lots = pickLots(ctx.rng, (ctx.settings.difficulty ?? 'easy') as Tier, count, has('ice'));
    return {
      t,
      limitMs,
      ice: has('ice'),
      fuel: has('fuel'),
      lots,
      troubles: lots.map(() => makeTroubles(ctx.rng, limitMs, has('cat'), has('guard'))),
    };
  });
  return (
    <PuzzleRounds
      ctx={ctx}
      life={life}
      count={count}
      css={CSS}
      Board={Lot}
      shared={shared}
      intro={
        <>
          <div className="pz-intro-icon">🚕</div>
          {t.howTo}
        </>
      }
    />
  );
}
