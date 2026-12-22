import { useRef, useState } from 'react';
import type { GameContext } from '@/core/game/contract';
import { Face } from './Face';
import type { Case } from './logic';
import type { Text } from './text';

/** A shorter press is a tap; a longer one only looks (blurry photo). */
const TAP_MS = 260;

/** The 12 suspects. `live`: faces can be looked at; `onTap`: a quick tap on one. */
export function Lineup({
  ctx,
  file,
  out,
  dark,
  aim,
  fuzzy,
  live,
  onTap,
}: {
  ctx: GameContext;
  file: Case;
  out: ReadonlySet<number>;
  dark: boolean;
  aim: boolean;
  fuzzy: boolean;
  live: boolean;
  onTap(i: number): void;
}) {
  const [peek, setPeek] = useState<number | null>(null);
  const press = useRef({ i: -1, at: 0 });

  const down = (i: number) => {
    press.current = { i, at: ctx.timer.now() };
    if (live && fuzzy) setPeek(i);
  };
  const up = (i: number) => {
    const p = press.current;
    press.current = { i: -1, at: 0 };
    setPeek(null);
    if (live && p.i === i && (!fuzzy || ctx.timer.now() - p.at < TAP_MS)) onTap(i);
  };
  const cancel = () => {
    press.current = { i: -1, at: 0 };
    setPeek(null);
  };

  return (
    // Two keys: the line-up is dealt in again when the lights come on.
    <div key={dark ? 'dark' : 'lit'} className={`wd-grid ${dark ? 'dark' : ''} ${aim ? 'aim' : ''}`}>
      {file.suspects.map((s, i) => (
        <button
          key={i}
          type="button"
          aria-label={`${i + 1}`}
          className={`wd-cell ${out.has(i) ? 'out' : ''} ${fuzzy ? 'fuzzy' : ''} ${live && peek === i ? 'peek' : ''}`}
          style={{ animationDelay: `${aim ? -i * 70 : i * 45}ms` }}
          disabled={!live}
          onPointerDown={() => down(i)}
          onPointerUp={() => up(i)}
          onPointerLeave={cancel}
          onPointerCancel={cancel}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) onTap(i);
          }}
        >
          <span className="wd-num">{i + 1}</span>
          <Face s={s} />
          {out.has(i) && (
            <>
              <svg className="wd-x" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M20 20 L80 80 M80 20 L20 80" />
              </svg>
              <i className="wd-puff" />
            </>
          )}
        </button>
      ))}
    </div>
  );
}

export function Clues({ t, file, shown }: { t: Text; file: Case; shown: number }) {
  return (
    <div className="wd-clues">
      {file.clues.map((c, i) => {
        const open = i < shown;
        return (
          <div
            key={`${i}${open}`}
            className={`wd-clue ${open ? 'open' : 'shut'}`}
            style={{ animationDelay: i < file.start ? `${500 + i * 150}ms` : undefined }}
          >
            <b>{i + 1}</b>
            <span>{open ? t.clue(c) : '?'}</span>
          </div>
        );
      })}
    </div>
  );
}
