import { useState } from 'react';
import { PuzzleRounds } from '../_shared/puzzleRounds';
import type { GameAppProps } from '../_shared/react';
import { CSS } from './css';
import { LEVELS, playOf, type Tier } from './levels';
import { Night, type NightShared } from './Night';
import { TEXT } from './text';

export function MosquitoNet({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const count = Number(ctx.settings.levels ?? '5');
  // Everyone gets the same levels, whoever plays first.
  const [shared] = useState<NightShared>(() => {
    const has = (id: string) => ctx.modifiers.includes(id);
    const tier = (ctx.settings.difficulty ?? 'easy') as Tier;
    const order = ctx.rng
      .shuffle(LEVELS[tier].map((_, i) => i))
      .slice(0, count)
      .sort((a, b) => a - b);
    return {
      t,
      limitMs: Number(ctx.settings.time ?? '120') * 1000,
      mods: { swarm: has('swarm'), wind: has('wind'), giant: has('giant') },
      levels: order.map((n) => playOf(tier, n, ctx.rng.chance(0.5), has('lessInk'))),
      seeds: order.map(() => ctx.rng.int(1, 1e6)),
    };
  });
  return (
    <PuzzleRounds
      ctx={ctx}
      life={life}
      count={count}
      css={CSS}
      Board={Night}
      shared={shared}
      intro={
        <>
          <div className="pz-intro-icon">🦟</div>
          {t.howTo}
        </>
      }
    />
  );
}
