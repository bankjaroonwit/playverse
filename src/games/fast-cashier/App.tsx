import { useEffect, useRef, useState } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { ZoneBox } from '../_shared/ZoneBox';
import { Burst } from './Burst';
import { CSS } from './css';
import { makeQueue, type Difficulty, type Mods, type View } from './logic';
import { TEXT } from './text';
import { Till } from './Till';

const CLOSE_MS = 1700;
const RECEIPT_MS = 4200;

type Stage = { kind: 'handoff' | 'play' | 'receipt'; p: number };

export function FastCashier({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const seconds = Number(ctx.settings.time ?? '90');
  const difficulty = (ctx.settings.difficulty ?? 'normal') as Difficulty;
  const [mods] = useState<Mods>(() => ({
    empty: ctx.modifiers.includes('empty'),
    extra: ctx.modifiers.includes('extra'),
    fake: ctx.modifiers.includes('fake'),
    cat: ctx.modifiers.includes('cat'),
  }));
  const passAndPlay = ctx.mode === 'passAndPlay';
  const sameScreen = ctx.mode === 'sameScreen';
  useGameOrientation(ctx); // re-render on rotation so the zones follow
  const started = life.phase !== 'ready';

  // Everyone gets the same customers (and cats), whoever plays first.
  const [queue] = useState(() => makeQueue(ctx.rng, 80, difficulty, mods));
  const [cats] = useState(() => {
    const at: number[] = [];
    if (mods.cat)
      for (let ms = ctx.rng.int(6000, 10_000); ms < seconds * 1000 - 5000; ms += ctx.rng.int(9000, 15_000))
        at.push(ms);
    return at;
  });

  const [stage, setStage] = useState<Stage>({ kind: passAndPlay ? 'handoff' : 'play', p: 0 });
  const [ends, setEnds] = useState<Record<string, View>>({});
  const endsRef = useRef(ends);

  const active: readonly SessionPlayer[] = sameScreen ? ctx.players : [ctx.players[stage.p]!];
  const zones = ctx.input.layoutZones(active.length);

  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[stage.p]!.id).then(() => {
      if (alive) setStage({ kind: 'play', p: stage.p });
    });
    return () => {
      alive = false;
    };
  }, [stage, started, ctx]);

  const onOver = (pid: string, v: View) => {
    if (endsRef.current[pid]) return;
    const all = { ...endsRef.current, [pid]: v };
    endsRef.current = all;
    setEnds(all);
    if (active.every((p) => all[p.id])) {
      ctx.timer.after(CLOSE_MS, () => {
        ctx.audio.play('win');
        ctx.haptics.vibrate('success');
        setStage({ kind: 'receipt', p: stage.p });
      });
    }
  };

  // The receipt prints, then the next player or the results.
  useEffect(() => {
    if (stage.kind !== 'receipt') return;
    return ctx.timer.after(RECEIPT_MS, () => {
      if (passAndPlay && stage.p + 1 < ctx.players.length) {
        ctx.turns.next();
        setStage({ kind: 'handoff', p: stage.p + 1 });
        return;
      }
      const all = Object.values(endsRef.current);
      ctx.finish(
        resultFromScores(
          Object.fromEntries(ctx.players.map((p) => [p.id, endsRef.current[p.id]?.score ?? 0])),
          {
            scoreUnit: 'points',
            stats: {
              served: all.reduce((n, v) => n + v.served, 0),
              bestCombo: Math.max(0, ...all.map((v) => v.bestStreak)),
            },
          },
        ),
      );
    });
  }, [stage, ctx, passAndPlay]);

  const top = Math.max(...active.map((p) => ends[p.id]?.score ?? 0));
  const tied = active.filter((p) => ends[p.id]?.score === top).length > 1;

  return (
    <div data-full-motion className="fc-app">
      <style>{CSS}</style>
      {!started ? (
        <div className="fc-intro">
          <div className="fc-intro-icon">🏪</div>
          {t.howTo}
        </div>
      ) : stage.kind === 'handoff' ? null : (
        zones.map((zone) => {
          const p = active[zone.index]!;
          const end = ends[p.id];
          return (
            <ZoneBox
              key={p.id}
              zone={zone}
              style={{ boxSizing: 'border-box', border: sameScreen ? `3px solid ${p.color.hex}` : undefined }}
            >
              <div className="fc-root">
                {stage.kind === 'receipt' && end ? (
                  <Receipt
                    t={t}
                    player={p}
                    v={end}
                    badge={!sameScreen ? null : end.score < top ? null : tied ? t.draw : t.winner}
                  />
                ) : (
                  <Till
                    ctx={ctx}
                    t={t}
                    player={p}
                    queue={queue}
                    cats={cats}
                    seconds={seconds}
                    hideTotal={difficulty === 'hard'}
                    canReject={mods.fake}
                    onOver={(v) => onOver(p.id, v)}
                  />
                )}
              </div>
            </ZoneBox>
          );
        })
      )}
    </div>
  );
}

function Receipt({
  t,
  player,
  v,
  badge,
}: {
  t: (typeof TEXT)['th'];
  player: SessionPlayer;
  v: View;
  badge: string | null;
}) {
  const rows: [string, number][] = [
    [t.served, v.served],
    [t.lost, v.lost],
    [t.best, v.bestStreak],
  ];
  return (
    <div className="fc-done">
      <div className="fc-receipt">
        <div className="fc-r-title">🏪 {t.receipt}</div>
        <div style={{ color: player.color.hex, fontWeight: 700 }}>● {player.name}</div>
        <hr />
        {rows.map(([k, n], i) => (
          <div key={k} className="fc-r-row" style={{ animationDelay: `${500 + i * 280}ms` }}>
            <span>{k}</span>
            <b>{n}</b>
          </div>
        ))}
        <hr />
        <div className="fc-r-total" style={{ animationDelay: '1400ms' }}>
          <span>{t.total}</span>
          <b>{v.score.toLocaleString()}</b>
        </div>
        <div className="fc-r-thanks">{t.thanks}</div>
        {badge && <div className="fc-r-badge">👑 {badge}</div>}
      </div>
      <Burst n={36} kind="confetti" />
    </div>
  );
}
