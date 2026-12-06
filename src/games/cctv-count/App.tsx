import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { prepareCanvas } from '../_shared/canvas';
import { createRng, type SeededRng } from '@/core/services';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, GREEN, INK, Note, PAPER, PINK, SOFT, SUN, Title, btn, center } from '../_shared/ui';
import {
  buildResult,
  createWorld,
  pickDensity,
  pickTimeOfDay,
  forecast,
  liveStatus,
  makeLine,
  PICK_POINTS,
  PICKS,
  bucketOf,
  sceneOrder,
  scorePicks,
  stepWorld,
  type Density,
  type Pick,
  type PickLine,
  type PickScore,
  type Scene,
  type TimeOfDay,
  type World,
} from './logic';
import { CamRenderer } from './render';
import { TEXT } from './text';

type Stage =
  | { kind: 'preview'; round: number }
  | { kind: 'guessHandoff'; round: number; i: number }
  | { kind: 'guess'; round: number; i: number }
  | { kind: 'ready'; round: number }
  | { kind: 'watch'; round: number }
  | { kind: 'reveal'; round: number; actual: number; scores: Record<string, PickScore> };

interface Plan {
  scene: Scene;
  tod: TimeOfDay;
  density: Density;
  seed: number;
  /** The two edge numbers players bet around. */
  line: PickLine;
}

interface Round {
  index: number;
  world: World;
  cam: CamRenderer;
  rng: SeededRng;
}

const PREVIEW_SEC = 5;
/** Seconds the final count stays on the camera before the results panel. */
const AFTER_SEC = 1.3;

export function CctvCount({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const players = ctx.players;
  const solo = players.length === 1;
  const rounds = Number(ctx.settings.rounds ?? '3');
  const secs = Number(ctx.settings.time ?? '15');
  const mods = {
    blind: ctx.modifiers.includes('blind'),
    busStop: ctx.modifiers.includes('busStop'),
    chaos: ctx.modifiers.includes('chaos'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  // Every round's camera, time of day, traffic and edge numbers are fixed up front from the
  // session seed. The edges come from a forecast run on a separate random stream.
  const [plans] = useState<Plan[]>(() =>
    sceneOrder(ctx.rng, rounds).map((scene) => {
      const tod = pickTimeOfDay(ctx.rng);
      const density = pickDensity(ctx.rng);
      const seed = ctx.rng.int(1, 1e9);
      const world = createWorld(
        scene,
        { density, chaos: mods.chaos, busStop: mods.busStop },
        createRng(seed),
      );
      const line = makeLine(forecast(world, secs, createRng(seed ^ 0x5bd1e995)), ctx.rng);
      return { scene, tod, density, seed, line };
    }),
  );
  const [stage, setStage] = useState<Stage>({ kind: 'preview', round: 0 });
  const stageRef = useLatest(stage);
  const [previewLeft, setPreviewLeft] = useState(PREVIEW_SEC);
  const [liveCount, setLiveCount] = useState(0);
  const [shownPicks, setShownPicks] = useState<Record<string, Pick>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const exactRef = useRef(0);
  const picks = useRef<Record<string, Pick>>({});
  const canvas = useRef<HTMLCanvasElement>(null);
  const roundRef = useRef<Round | null>(null);
  const clock = useRef({ preview: PREVIEW_SEC, elapsed: 0, lastTick: 99 });

  /** The live world and camera of a round (built on first use, outside render). */
  const getRound = (index: number): Round => {
    if (roundRef.current?.index === index) return roundRef.current;
    const plan = plans[index]!;
    const rng = createRng(plan.seed);
    const world = createWorld(
      plan.scene,
      { density: plan.density, chaos: mods.chaos, busStop: mods.busStop },
      rng,
    );
    const cam = new CamRenderer(plan.scene, plan.tod, plan.seed);
    roundRef.current = { index, world, cam, rng };
    clock.current = { preview: PREVIEW_SEC, elapsed: 0, lastTick: 99 };
    return roundRef.current;
  };
  const round = plans[stage.round]!;

  const afterPreview = (r: number) => {
    picks.current = {};
    setStage(solo ? { kind: 'guess', round: r, i: 0 } : { kind: 'guessHandoff', round: r, i: 0 });
  };

  const finishRound = (r: number) => {
    const rd = getRound(r);
    const actual = rd.world.count;
    const scores = scorePicks(
      picks.current,
      players.map((p) => p.id),
      actual,
      plans[r]!.line,
    );
    const next = { ...totalsRef.current };
    let exactWin = false;
    let anyWin = false;
    for (const [id, s] of Object.entries(scores)) {
      next[id] = (next[id] ?? 0) + s.points;
      if (s.points) ctx.reportScore(id, s.points);
      if (s.won) anyWin = true;
      if (s.won && s.pick === 'exact') exactWin = true;
    }
    if (exactWin) exactRef.current += 1;
    totalsRef.current = next;
    setTotals(next);
    ctx.audio.play(exactWin ? 'win' : anyWin ? 'score' : 'miss');
    setStage({ kind: 'reveal', round: r, actual, scores });
  };

  // The camera: simulate during preview and counting, draw whenever it is on screen.
  useEffect(() => {
    if (!started) return;
    return ctx.onFrame((dtMs) => {
      const st = stageRef.current;
      const rd = getRound(st.round);
      const sec = dtMs / 1000;
      const c = clock.current;
      let remaining: number | null = null;
      let tag: string | undefined;
      if (st.kind === 'preview') {
        stepWorld(rd.world, sec, rd.rng, null);
        c.preview -= sec;
        const left = Math.max(0, Math.ceil(c.preview));
        setPreviewLeft(left);
        tag = t.previewIn(left);
        if (c.preview <= 0) afterPreview(st.round);
      } else if (st.kind === 'watch') {
        c.elapsed += sec;
        const rem = secs - c.elapsed;
        if (rem > 0) {
          rd.world.counting = true;
          stepWorld(rd.world, sec, rd.rng, rem);
          remaining = rem;
          tag = t.lastSeconds;
          const whole = Math.ceil(rem);
          if (whole <= 3 && whole < c.lastTick) {
            c.lastTick = whole;
            ctx.audio.play('tick');
          }
          if (rd.world.crossings.length) {
            setLiveCount(rd.world.count);
            if (rd.world.crossings.some((x) => x.value > 1)) ctx.haptics.vibrate('medium');
          }
        } else {
          rd.world.counting = false;
          stepWorld(rd.world, sec, rd.rng, null);
          remaining = 0;
          if (-rem >= AFTER_SEC) finishRound(st.round);
        }
      } else {
        rd.world.crossings = [];
      }
      if (st.kind === 'guess' || st.kind === 'guessHandoff') return;
      const view = prepareCanvas(canvas.current);
      if (!view) return;
      rd.cam.draw(
        view.g,
        view.w,
        view.h,
        rd.world,
        { showCount: !mods.blind || remaining === null || remaining <= 0, remaining, total: secs, tag },
        sec,
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one frame loop per session
  }, [started]);

  // Pass the phone to each guesser in turn.
  useEffect(() => {
    if (stage.kind !== 'guessHandoff') return;
    let alive = true;
    void ctx.turns.handoff(players[stage.i]!.id, { message: t.secretMsg }).then(() => {
      if (alive) setStage({ kind: 'guess', round: stage.round, i: stage.i });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per guesser
  }, [stage]);

  const submitPick = (pick: Pick) => {
    if (stage.kind !== 'guess' || !running) return;
    picks.current[players[stage.i]!.id] = pick;
    ctx.audio.play('tap');
    if (stage.i + 1 < players.length) setStage({ kind: 'guessHandoff', round: stage.round, i: stage.i + 1 });
    else setStage({ kind: 'ready', round: stage.round });
  };

  const startCounting = () => {
    if (stage.kind !== 'ready' || !running) return;
    clock.current.elapsed = 0;
    clock.current.lastTick = 99;
    setLiveCount(0);
    setShownPicks({ ...picks.current });
    ctx.audio.play('go');
    setStage({ kind: 'watch', round: stage.round });
  };

  const next = () => {
    if (stage.kind !== 'reveal' || !running) return;
    if (stage.round + 1 >= rounds) {
      ctx.finish(buildResult(totalsRef.current, exactRef.current));
      return;
    }
    if (!solo) ctx.turns.next();
    setPreviewLeft(PREVIEW_SEC);
    setStage({ kind: 'preview', round: stage.round + 1 });
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🚦</div>
        <Title size={24}>{t.howTo}</Title>
        <Note>{t.howToSub}</Note>
      </div>
    );
  }

  const roundLabel = t.round(stage.round + 1, rounds);
  const line = round.line;
  const sceneCard = (
    <div style={{ display: 'grid', gap: 2, justifyItems: 'center' }}>
      <div style={{ fontSize: 13, color: SOFT }}>{roundLabel}</div>
      <div style={{ fontFamily: DISPLAY, fontSize: 20 }}>📹 {round.scene.name[ctx.locale]}</div>
      <div style={{ fontSize: 13, color: SOFT }}>
        {t.tod[round.tod]} · {t.traffic}: {t.density[round.density]}
      </div>
    </div>
  );

  const overlay = (() => {
    switch (stage.kind) {
      case 'preview':
        return (
          <div style={{ ...bottomCard, gap: 4 }}>
            {sceneCard}
            <div style={{ fontFamily: DISPLAY, fontSize: 17, color: PINK }}>
              👀 {t.preview} · {previewLeft}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, width: '100%' }}>
              {PICKS.map((k) => (
                <PickTag key={k} pick={k} label={t.pick(k, line)} small />
              ))}
            </div>
            <div style={{ fontSize: 12, color: SOFT }}>{t.police}</div>
          </div>
        );
      case 'guessHandoff':
        return <div style={{ ...center, background: PAPER }} />;
      case 'guess':
        return (
          <div style={{ ...center, background: PAPER, gap: 10 }}>
            {sceneCard}
            {!solo && <div style={{ fontSize: 13, color: PINK }}>🤫 {t.secretMsg}</div>}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Avatar id={players[stage.i]!.avatarId} color={players[stage.i]!.color.hex} size={36} />
              <Title size={22}>{t.yourGuess(players[stage.i]!.name)}</Title>
            </span>
            <div style={{ fontSize: 13, color: SOFT }}>{t.within(secs)}</div>
            <div style={{ display: 'grid', gap: 8, width: 'min(92%, 340px)' }}>
              {PICKS.map((k) => (
                <button key={k} type="button" onClick={() => submitPick(k)} style={pickBtn(k)}>
                  <span style={{ fontSize: 24 }}>{PICK_STYLE[k].icon}</span>
                  <span style={{ flex: 1, textAlign: 'left' }}>{t.pick(k, line)}</span>
                  <span style={{ fontSize: 15, opacity: 0.85 }}>+{PICK_POINTS[k]}</span>
                </button>
              ))}
            </div>
          </div>
        );
      case 'ready':
        return (
          <div style={{ ...center, background: 'rgba(15,12,30,.55)', color: '#fff' }}>
            <div style={{ fontSize: 56 }}>📱</div>
            <Title size={26}>{t.readyTitle}</Title>
            <Note color="#e9e3ff">{t.readySub}</Note>
            {mods.blind && <div style={{ color: SUN, fontFamily: DISPLAY }}>🙈 {t.blind}</div>}
            <button type="button" onClick={startCounting} style={btn(PINK, '#fff')}>
              {t.start}
            </button>
          </div>
        );
      case 'watch':
        return (
          <div style={{ position: 'absolute', left: 8, right: 8, bottom: 8, display: 'grid', gap: 4 }}>
            {players.map((p) => {
              const pick = shownPicks[p.id];
              const status = pick && !mods.blind ? liveStatus(pick, liveCount, line) : 'alive';
              return (
                <div key={p.id} style={{ ...chip, opacity: status === 'lost' ? 0.55 : 1 }}>
                  <Avatar id={p.avatarId} color={p.color.hex} size={24} />
                  <span style={{ flex: 1, fontFamily: DISPLAY }}>{p.name}</span>
                  {pick && (
                    <span style={{ color: '#e9e3ff', fontSize: 13 }}>
                      {PICK_STYLE[pick].icon} {t.pick(pick, line)}
                    </span>
                  )}
                  {status !== 'alive' && (
                    <span
                      style={{
                        ...pill,
                        background: status === 'lost' ? 'rgba(255,70,70,.25)' : 'rgba(60,255,122,.25)',
                        color: status === 'lost' ? '#ff7b7b' : '#5dff95',
                      }}
                    >
                      {status === 'lost' ? t.lost : t.won}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        );
      case 'reveal': {
        const list = [...players].sort(
          (a, b) => (stage.scores[b.id]?.points ?? 0) - (stage.scores[a.id]?.points ?? 0),
        );
        return (
          <div
            style={{
              ...center,
              background: 'rgba(15,12,30,.6)',
              justifyContent: 'flex-end',
              padding: '12px 12px 16px',
            }}
          >
            <div className="animate-pop-in" style={panel}>
              <div style={{ fontSize: 13, color: SOFT }}>
                {roundLabel} · {t.timeUp}
              </div>
              <div style={{ fontFamily: DISPLAY, fontSize: 64, lineHeight: 1, color: GREEN }}>
                {stage.actual}
              </div>
              <PickTag
                pick={bucketOf(stage.actual, line)}
                label={t.winningBox(t.pick(bucketOf(stage.actual, line), line))}
              />
              <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                {list.map((p) => {
                  const s = stage.scores[p.id]!;
                  return (
                    <div key={p.id} style={rowStyle}>
                      <Avatar id={p.avatarId} color={p.color.hex} size={28} />
                      <div style={{ flex: 1, textAlign: 'left', lineHeight: 1.15 }}>
                        <div style={{ fontFamily: DISPLAY }}>{p.name}</div>
                        <div style={{ fontSize: 12, color: s.won ? GREEN : PINK }}>
                          {s.pick ? `${PICK_STYLE[s.pick].icon} ${t.pick(s.pick, line)}` : t.noPick} ·{' '}
                          {s.won ? t.won : t.lost}
                        </div>
                      </div>
                      <div style={{ fontFamily: DISPLAY, fontSize: 20, color: s.points ? GREEN : SOFT }}>
                        {t.pts(s.points)}
                      </div>
                      {!solo && (
                        <div style={{ fontSize: 12, color: SOFT, minWidth: 44, textAlign: 'right' }}>
                          {t.total} {totals[p.id] ?? 0}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <button type="button" onClick={next} style={btn(PINK, '#fff')}>
                {stage.round + 1 >= rounds ? t.results : t.nextRound}
              </button>
            </div>
          </div>
        );
      }
    }
  })();

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: '#0b0d12',
        overflow: 'hidden',
        fontFamily: 'Kanit, sans-serif',
      }}
    >
      <canvas
        ref={canvas}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />
      {overlay}
    </div>
  );
}

/** Look of each box, after the classic traffic-bet overlay: colour and icon. */
const PICK_STYLE: Record<Pick, { icon: string; bg: string }> = {
  under: { icon: '🔻', bg: '#ff5a6e' },
  range: { icon: '🔷', bg: '#3a86ff' },
  over: { icon: '🔺', bg: '#2ec27e' },
  exact: { icon: '⭐', bg: '#ffc93c' },
};

function pickBtn(k: Pick): CSSProperties {
  return {
    ...btn(PICK_STYLE[k].bg, k === 'exact' ? INK : '#fff'),
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 19,
    padding: '12px 16px',
  };
}

function PickTag({ pick, label, small = false }: { pick: Pick; label: string; small?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        background: PICK_STYLE[pick].bg,
        color: pick === 'exact' ? INK : '#fff',
        border: `2px solid ${INK}`,
        borderRadius: 12,
        padding: small ? '2px 6px' : '4px 12px',
        fontFamily: DISPLAY,
        fontSize: small ? 13 : 16,
      }}
    >
      {PICK_STYLE[pick].icon} {label}
    </div>
  );
}

const bottomCard: CSSProperties = {
  position: 'absolute',
  left: 10,
  right: 10,
  bottom: 10,
  display: 'grid',
  justifyItems: 'center',
  textAlign: 'center',
  padding: '10px 12px',
  background: 'rgba(255,246,233,.94)',
  border: `3px solid ${INK}`,
  borderRadius: 20,
  color: INK,
};

const chip: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '4px 10px 4px 4px',
  borderRadius: 999,
  background: 'rgba(8,10,14,.8)',
  color: '#fff',
  fontSize: 14,
};

const pill: CSSProperties = { borderRadius: 999, padding: '1px 9px', fontSize: 12 };

const panel: CSSProperties = {
  display: 'grid',
  justifyItems: 'center',
  gap: 10,
  width: 'min(94%, 380px)',
  maxHeight: '100%',
  overflowY: 'auto',
  background: PAPER,
  border: `3px solid ${INK}`,
  borderRadius: 24,
  padding: '14px 14px 16px',
  boxShadow: `0 5px 0 ${INK}`,
  color: INK,
};

const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  background: '#fff',
  border: `2px solid ${INK}`,
  borderRadius: 14,
  padding: '5px 10px 5px 5px',
};
