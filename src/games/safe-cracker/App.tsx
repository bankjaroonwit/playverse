import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { resultFromScores } from '@/core/score';
import { PUZZLE_CSS } from '../_shared/puzzleRounds';
import type { GameAppProps } from '../_shared/react';
import { Gem } from './Gem';
import { CSS } from './css';
import { codeAt, makeSafe, type Difficulty } from './logic';
import { Pegs, SafeView, type SafeEnd } from './SafeView';
import { TEXT } from './text';

/** Everyone tries the same safe in turn; the code is only shown once they all have. */
type Step = { kind: 'handoff' | 'play' | 'reveal'; n: number; p: number };

export function SafeCracker({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const count = Number(ctx.settings.safes ?? '3');
  const difficulty = (ctx.settings.difficulty ?? 'easy') as Difficulty;
  const limitMs = Number(ctx.settings.time ?? '180') * 1000;
  const passing = ctx.mode === 'passAndPlay';
  const has = (id: string) => ctx.modifiers.includes(id);
  const [safes] = useState(() =>
    Array.from({ length: count }, () =>
      makeSafe(ctx.rng, difficulty, { liar: has('liar'), shift: has('shift') }),
    ),
  );
  const started = life.phase !== 'ready';
  const fresh = (n: number, p: number): Step => ({ kind: passing ? 'handoff' : 'play', n, p });
  const [step, setStep] = useState<Step>(() => fresh(0, 0));
  const [ends, setEnds] = useState<Record<string, SafeEnd>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const opened = useRef(0);
  const leaving = useRef(false);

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

  const onEnd = (e: SafeEnd) => {
    const id = ctx.players[step.p]!.id;
    setEnds((all) => ({ ...all, [id]: e }));
    setScores((s) => ({ ...s, [id]: (s[id] ?? 0) + e.pts }));
    if (e.opened) opened.current++;
    if (step.p + 1 < ctx.players.length) {
      ctx.turns.next();
      setStep(fresh(step.n, step.p + 1));
    } else {
      leaving.current = false;
      setStep({ ...step, kind: 'reveal' });
      ctx.audio.play('win');
    }
  };

  const onNext = (e: PointerEvent) => {
    e.preventDefault();
    if (leaving.current) return;
    leaving.current = true;
    ctx.audio.play('click');
    if (step.n + 1 < count) {
      if (passing) ctx.turns.next();
      setEnds({});
      setStep(fresh(step.n + 1, 0));
    } else
      ctx.finish(
        resultFromScores(Object.fromEntries(ctx.players.map((p) => [p.id, scores[p.id] ?? 0])), {
          scoreUnit: 'points',
          stats: { opened: opened.current },
        }),
      );
  };

  const safe = safes[step.n]!;
  const player = ctx.players[step.p]!;
  const lieAt = safe.lie?.at;
  const board = ctx.players
    .map((p) => ({ p, e: ends[p.id] }))
    .sort((a, b) => (b.e?.pts ?? 0) - (a.e?.pts ?? 0));
  // Only meaningful alone: in a group each player may or may not have reached the lie.
  const soloRows = passing ? undefined : ends[player.id]?.rows;

  return (
    <div data-full-motion className="pz-app">
      <style>{PUZZLE_CSS + CSS}</style>
      {!started ? (
        <div className="pz-intro">
          <div className="pz-intro-icon">🔐</div>
          {t.howTo}
          <div className="sc-demo">
            <div>
              <Gem g={0} />
              <Gem g={1} />
              <Gem g={2} />
              <Gem g={3} />
            </div>
            <Pegs clue={{ exact: 1, near: 2 }} slots={4} />
          </div>
          <div className="sc-legend">
            <span>
              <i className="exact" /> {t.exact}
            </span>
            <span>
              <i className="near" /> {t.near}
            </span>
          </div>
        </div>
      ) : step.kind === 'play' ? (
        <SafeView
          key={`${step.n}-${step.p}`}
          ctx={ctx}
          t={t}
          player={player}
          safe={safe}
          n={step.n}
          of={count}
          base={scores[player.id] ?? 0}
          limitMs={limitMs}
          fade={has('fade')}
          alarm={has('alarm')}
          showLeft={difficulty !== 'hard' && !safe.lie}
          secret={passing && step.p + 1 < ctx.players.length}
          onEnd={onEnd}
        />
      ) : step.kind === 'reveal' ? (
        <div className="pz-root sc-reveal">
          <div className="sc-reveal-title">
            {t.stage(step.n + 1, count)} · {t.code}
          </div>
          <div className="sc-code">
            {codeAt({ ...safe, shifts: false }, 0).map((g, i) => (
              <span key={i} style={{ animationDelay: `${300 + i * 260}ms` }}>
                <Gem g={g} />
              </span>
            ))}
          </div>
          {lieAt !== undefined && (
            <div className="sc-lie">
              🤥 {soloRows && soloRows.length <= lieAt ? t.lieNone : t.lieWas(lieAt + 1)}
            </div>
          )}
          {safe.shifts && <div className="sc-lie">➡️ {t.shiftSoon}</div>}
          <div className="sc-board">
            {board.map(({ p, e }, i) => (
              <div key={p.id} className="sc-line" style={{ animationDelay: `${1300 + i * 140}ms` }}>
                <span className="sc-who" style={{ color: p.color.hex }}>
                  ● <span>{p.name}</span>
                </span>
                <span>
                  {e?.opened ? `🔓 ${t.used(e.rows.length)}` : `🔒 ${e?.timeUp ? t.timeUp : t.failed}`}
                </span>
                <b>+{e?.pts ?? 0}</b>
              </div>
            ))}
          </div>
          <button type="button" className="sc-go live sc-next" onPointerDown={onNext}>
            {step.n + 1 < count ? t.next : t.finish} ▶
          </button>
        </div>
      ) : null}
    </div>
  );
}
