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
  sceneOrder,
  scoreRound,
  stepWorld,
  type Density,
  type GuessScore,
  type Rule,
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
  | { kind: 'reveal'; round: number; actual: number; scores: Record<string, GuessScore> };

interface Plan {
  scene: Scene;
  tod: TimeOfDay;
  density: Density;
  seed: number;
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
  const rule: Rule = ctx.settings.rule === 'closest' ? 'closest' : 'under';
  const mods = {
    blind: ctx.modifiers.includes('blind'),
    busStop: ctx.modifiers.includes('busStop'),
    chaos: ctx.modifiers.includes('chaos'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  // Every round's camera, time of day and traffic are fixed up front from the session seed.
  const [plans] = useState<Plan[]>(() =>
    sceneOrder(ctx.rng, rounds).map((scene) => ({
      scene,
      tod: pickTimeOfDay(ctx.rng),
      density: pickDensity(ctx.rng),
      seed: ctx.rng.int(1, 1e9),
    })),
  );
  const [stage, setStage] = useState<Stage>({ kind: 'preview', round: 0 });
  const stageRef = useLatest(stage);
  const [previewLeft, setPreviewLeft] = useState(PREVIEW_SEC);
  const [liveCount, setLiveCount] = useState(0);
  const [shownGuesses, setShownGuesses] = useState<Record<string, number>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const exactRef = useRef(0);
  const guesses = useRef<Record<string, number>>({});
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
    guesses.current = {};
    setStage(solo ? { kind: 'guess', round: r, i: 0 } : { kind: 'guessHandoff', round: r, i: 0 });
  };

  const finishRound = (r: number) => {
    const rd = getRound(r);
    const actual = rd.world.count;
    const scores = scoreRound(guesses.current, actual, rule);
    const next = { ...totalsRef.current };
    let anyExact = false;
    for (const [id, s] of Object.entries(scores)) {
      next[id] = (next[id] ?? 0) + s.points;
      if (s.points) ctx.reportScore(id, s.points);
      if (s.diff === 0 && !s.over) anyExact = true;
    }
    if (anyExact) exactRef.current += 1;
    totalsRef.current = next;
    setTotals(next);
    ctx.audio.play(anyExact ? 'win' : 'score');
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

  const submitGuess = (n: number) => {
    if (stage.kind !== 'guess' || !running) return;
    guesses.current[players[stage.i]!.id] = n;
    ctx.audio.play('tap');
    if (stage.i + 1 < players.length) setStage({ kind: 'guessHandoff', round: stage.round, i: stage.i + 1 });
    else setStage({ kind: 'ready', round: stage.round });
  };

  const startCounting = () => {
    if (stage.kind !== 'ready' || !running) return;
    clock.current.elapsed = 0;
    clock.current.lastTick = 99;
    setLiveCount(0);
    setShownGuesses({ ...guesses.current });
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
  const ruleLine = rule === 'under' ? t.ruleUnder : t.ruleClosest;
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
            <div style={{ fontSize: 12, color: SOFT }}>
              {t.police} · {ruleLine}
            </div>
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
            <div style={{ fontSize: 13, color: SOFT }}>
              {t.within(secs)} · {ruleLine}
            </div>
            <NumPad
              key={`${stage.round}-${stage.i}`}
              okLabel={t.ok}
              clearLabel={t.clear}
              onSubmit={submitGuess}
            />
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
              const g = shownGuesses[p.id] ?? 0;
              const over = rule === 'under' && !mods.blind && liveCount > g;
              return (
                <div key={p.id} style={{ ...chip, opacity: over ? 0.55 : 1 }}>
                  <Avatar id={p.avatarId} color={p.color.hex} size={24} />
                  <span style={{ flex: 1, fontFamily: DISPLAY }}>{p.name}</span>
                  <span style={{ color: '#c9c3dd' }}>{t.guessed(g)}</span>
                  {rule === 'under' && !mods.blind && (
                    <span
                      style={{
                        ...pill,
                        background: over ? 'rgba(255,70,70,.25)' : 'rgba(60,255,122,.2)',
                        color: over ? '#ff7b7b' : '#5dff95',
                      }}
                    >
                      {over ? t.over : t.safe}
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
              <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                {list.map((p) => {
                  const s = stage.scores[p.id]!;
                  const verdict = s.over ? t.bust : s.diff === 0 ? t.exact : t.off(s.diff);
                  return (
                    <div key={p.id} style={rowStyle}>
                      <Avatar id={p.avatarId} color={p.color.hex} size={28} />
                      <div style={{ flex: 1, textAlign: 'left', lineHeight: 1.15 }}>
                        <div style={{ fontFamily: DISPLAY }}>{p.name}</div>
                        <div style={{ fontSize: 12, color: s.over ? PINK : SOFT }}>
                          {t.guessed(s.guess)} · {verdict}
                          {s.best ? ` · ${t.best}` : ''}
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

function NumPad({
  onSubmit,
  okLabel,
  clearLabel,
}: {
  onSubmit: (n: number) => void;
  okLabel: string;
  clearLabel: string;
}) {
  const [value, setValue] = useState('');
  const press = (d: string) => setValue((v) => (v.length >= 3 ? v : v === '0' ? d : v + d));
  const key = (label: string, onClick: () => void, extra: CSSProperties = {}, disabled = false) => (
    <button
      key={label}
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        ...btn(),
        padding: '10px 0',
        fontSize: 24,
        boxShadow: `0 3px 0 ${INK}`,
        opacity: disabled ? 0.45 : 1,
        ...extra,
      }}
    >
      {label}
    </button>
  );
  return (
    <div style={{ display: 'grid', gap: 10, width: 'min(88%, 300px)' }}>
      <div
        style={{
          fontFamily: DISPLAY,
          fontSize: 44,
          lineHeight: 1.1,
          background: '#fff',
          border: `3px solid ${INK}`,
          borderRadius: 18,
          minHeight: 58,
        }}
      >
        {value || <span style={{ color: '#c9c3dd' }}>?</span>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, () => press(d)))}
        {key(clearLabel, () => setValue((v) => v.slice(0, -1)), { fontSize: 18 })}
        {key('0', () => press('0'))}
        {key(
          okLabel,
          () => onSubmit(Number(value)),
          { background: GREEN, color: '#fff', fontSize: 18 },
          value === '',
        )}
      </div>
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
