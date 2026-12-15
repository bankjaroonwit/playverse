import { useEffect, useRef, useState } from 'react';
import { resultFromScores } from '@/core/score';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, SOFT, Title, center } from '../_shared/ui';
import { HOLES, pickCourse } from './holes';
import { CHAOS_COLOR, GolfView, toField } from './render';
import { CHAOS_KINDS, Course, scoreName, type ChaosKind, type GolfEvent } from './sim';

const TEXT = {
  th: {
    howTo: 'แตะค้างแล้วลากถอยหลังเหมือนหนังสติ๊ก ปล่อยนิ้วเพื่อตี ลากไกลยิ่งแรง',
    goal: (n: number) => `${n} หลุม · ตีน้อยไม้สุดชนะ`,
    hole: (n: number, of: number) => `หลุม ${n}/${of}`,
    par: (n: number) => `พาร์ ${n}`,
    stroke: (n: number) => `ไม้ที่ ${n}`,
    turn: (name: string) => `ตาของ ${name}`,
    timeUp: 'หมดเวลา!',
    pickUp: 'เก็บลูก',
    wins: (name: string) => `${name} ชนะ!`,
    tie: 'เสมอกัน!',
    strokes: (n: number) => `${n} ไม้`,
    names: { ace: 'โฮลอินวัน!!', eagle: 'อีเกิล!', birdie: 'เบอร์ดี้!', par: 'พาร์', bogey: 'โบกี้' },
    chaos: {
      spinner: 'กังหันโผล่!',
      wind: 'ลมพัด!',
      ice: 'พื้นน้ำแข็ง!',
      bigCup: 'หลุมยักษ์!',
      tinyCup: 'หลุมจิ๋ว!',
      portals: 'ประตูวาร์ป!',
    },
    splash: 'จ๋อม!',
    clack: 'โป๊ก!',
    bump: 'โบ๊ง!',
    warp: 'วาร์ป!',
  },
  en: {
    howTo: 'Press, pull back like a slingshot and let go to putt. Pull further to hit harder.',
    goal: (n: number) => `${n} holes · fewest strokes wins`,
    hole: (n: number, of: number) => `Hole ${n}/${of}`,
    par: (n: number) => `Par ${n}`,
    stroke: (n: number) => `Stroke ${n}`,
    turn: (name: string) => `${name}'s turn`,
    timeUp: 'Time up!',
    pickUp: 'Picked up',
    wins: (name: string) => `${name} wins!`,
    tie: 'It’s a tie!',
    strokes: (n: number) => `${n} strokes`,
    names: { ace: 'HOLE IN ONE!!', eagle: 'Eagle!', birdie: 'Birdie!', par: 'Par', bogey: 'Bogey' },
    chaos: {
      spinner: 'Spinner!',
      wind: 'Wind!',
      ice: 'Ice!',
      bigCup: 'Giant cup!',
      tinyCup: 'Tiny cup!',
      portals: 'Portals!',
    },
    splash: 'Splash!',
    clack: 'Clack!',
    bump: 'Boing!',
    warp: 'Warp!',
  },
} as const;

const CHAOS_EMOJI: Record<ChaosKind, string> = {
  spinner: '🌀',
  wind: '🌬️',
  ice: '🧊',
  bigCup: '🕳️',
  tinyCup: '🎯',
  portals: '🌌',
};

/** Pulling back this far (field units) is a full-power shot. */
const PULL = 38;
const SHOT_CLOCK_MS = 12_000;
const INTRO_MS = 1600;
const HOLE_END_MS = 2400;
const END_MS = 3000;
/** The most strokes a hole can take (then the ball is picked up). */
const maxStrokes = (par: number) => par + 3;

type Phase = 'intro' | 'aim' | 'roll' | 'holeEnd' | 'end';

export function MiniGolf({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  // Which holes this game plays: picked once, from the seeded rng (same course for a daily challenge).
  const [holes] = useState(() => pickCourse(ctx.rng, ctx.settings.holes ?? '6'));
  const chaosKinds = CHAOS_KINDS.filter((k) => ctx.modifiers.includes(k));
  const players = ctx.players;
  const ids = players.map((p) => p.id);
  const colorOf = new Map(players.map((p) => [p.id, p.color.hex]));
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? '';

  const course = useRef<Course | null>(null);
  const view = useRef<GolfView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<Phase>('intro');
  const currentRef = useRef<string>(ctx.turns.current);
  const holePos = useRef(0);
  const clock = useRef(0);
  const lastChaos = useRef<ChaosKind | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const totalsRef = useRef<Record<string, number>>(Object.fromEntries(ids.map((id) => [id, 0])));
  const aces = useRef(0);
  /** Shot clocks run out in a row, per player (two and the ball is picked up). */
  const idle = useRef(new Map<string, number>());

  const [phase, setPhase] = useState<Phase>('intro');
  const [hole, setHole] = useState(0);
  const [current, setCurrent] = useState(ctx.turns.current);
  const [strokes, setStrokes] = useState(0);
  const [chaos, setChaos] = useState<ChaosKind | null>(null);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ids.map((id) => [id, 0])),
  );
  const [holeScores, setHoleScores] = useState<Record<string, number>>({});
  const [turnBanner, setTurnBanner] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  const [tied, setTied] = useState(false);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const done = (c: Course, id: string) => {
    const b = c.ball(id);
    return b.holed || b.strokes >= maxStrokes(c.hole.par);
  };

  const startHole = (pos: number) => {
    holePos.current = pos;
    setHole(pos);
    const c = new Course(holes[pos]!, ids, ctx.rng);
    course.current = c;
    setChaos(null);
    setHoleScores({});
    go('intro');
    ctx.audio.play('go');
    ctx.timer.after(INTRO_MS, () => beginTurn(currentRef.current));
  };

  const beginTurn = (id: string) => {
    const c = course.current!;
    currentRef.current = id;
    setCurrent(id);
    c.place(id);
    setStrokes(c.ball(id).strokes);
    clock.current = 0;
    // Maybe a troublemaker takes over this stroke.
    let kind: ChaosKind | null = null;
    if (chaosKinds.length && ctx.rng.chance(0.4)) {
      const others = chaosKinds.filter((k) => k !== lastChaos.current);
      kind = ctx.rng.pick(others.length ? others : chaosKinds);
      lastChaos.current = kind;
    }
    c.setChaos(kind);
    setChaos(kind);
    if (kind) {
      view.current?.chaos(kind, c, t.chaos[kind]);
      ctx.audio.play('countdown');
      ctx.haptics.vibrate('medium');
    }
    if (ids.length > 1) {
      setTurnBanner((n) => n + 1);
      ctx.audio.play('handoff');
    }
    go('aim');
  };

  const endTurn = () => {
    const c = course.current!;
    const id = currentRef.current;
    const b = c.ball(id);
    if (!b.holed && b.strokes >= maxStrokes(c.hole.par)) {
      view.current?.word(b.x, b.y - 8, t.pickUp, '#e5e7eb', 7, 1);
      ctx.audio.play('miss');
      // Off the course, so it no longer blocks everyone else.
      c.pickUp(id);
    }
    if (ids.every((p) => done(c, p))) return endHole();
    // Next player who still has a ball out.
    let next = ctx.turns.next();
    for (let i = 0; i < ids.length && done(c, next); i++) next = ctx.turns.next();
    beginTurn(next);
  };

  const endHole = () => {
    const c = course.current!;
    c.setChaos(null);
    setChaos(null);
    const scores = Object.fromEntries(ids.map((id) => [id, c.ball(id).strokes]));
    const next = { ...totalsRef.current };
    for (const id of ids) next[id] = (next[id] ?? 0) + scores[id]!;
    totalsRef.current = next;
    setTotals(next);
    setHoleScores(scores);
    go('holeEnd');
    ctx.timer.after(HOLE_END_MS, () => {
      if (holePos.current + 1 < holes.length) {
        // Whoever played best goes first on the next hole.
        const best = [...ids].sort((a, b) => scores[a]! - scores[b]!)[0]!;
        for (let i = 0; i < ids.length && ctx.turns.current !== best; i++) ctx.turns.next();
        currentRef.current = ctx.turns.current;
        startHole(holePos.current + 1);
      } else finishGame();
    });
  };

  const finishGame = () => {
    go('end');
    const tot = totalsRef.current;
    const win = [...ids].sort((a, b) => tot[a]! - tot[b]!)[0]!;
    setWinner(win);
    setTied(ids.length > 1 && ids.filter((id) => tot[id] === tot[win]).length > 1);
    view.current?.rain(colorOf.get(win) ?? '#ffc93c');
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    const par = holes.reduce((s, h) => s + HOLES[h]!.par, 0);
    ctx.timer.after(END_MS, () =>
      ctx.finish({
        ...resultFromScores(tot, { scoreUnit: 'count', lowerIsBetter: true }),
        stats: { holes: holes.length, par, holesInOne: aces.current },
      }),
    );
  };

  const react = (events: readonly GolfEvent[]) => {
    const c = course.current!;
    const v = view.current!;
    for (const e of events) {
      switch (e.kind) {
        case 'shot':
          ctx.audio.play(e.power > 0.7 ? 'click' : 'tap');
          ctx.haptics.vibrate(e.power > 0.7 ? 'medium' : 'light');
          break;
        case 'wall':
          if (e.power > 60) ctx.audio.play('tick');
          break;
        case 'clack':
        case 'bump':
          ctx.audio.play('click');
          ctx.haptics.vibrate('light');
          break;
        case 'splash':
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
          if (e.id === currentRef.current) setStrokes(c.ball(e.id).strokes);
          break;
        case 'warp':
          ctx.audio.play('cock');
          break;
        case 'cup': {
          const name = scoreName(e.strokes, c.hole.par);
          const color = colorOf.get(e.id) ?? '#fde047';
          const word = name === 'over' ? `+${e.strokes - c.hole.par}` : t.names[name];
          v.word(e.x, e.y - 12, word, color, name === 'ace' ? 14 : name === 'over' ? 8 : 10, 1.6);
          if (name === 'ace') {
            aces.current++;
            v.flashOf('#fde047', 0.55);
            ctx.audio.play('win');
            ctx.haptics.vibrate('success');
          } else {
            if (name === 'eagle' || name === 'birdie') v.flashOf(color, 0.3);
            ctx.audio.play('score');
            ctx.haptics.vibrate('heavy');
          }
          break;
        }
        default:
          break;
      }
    }
  };
  const reactRef = useRef(react);
  const turnRef = useRef({ endTurn, startHole });
  useEffect(() => {
    reactRef.current = react;
    turnRef.current = { endTurn, startHole };
  });

  useEffect(() => {
    if (!running) return;
    if (!course.current) {
      view.current = new GolfView(colorOf);
      turnRef.current.startHole(0);
    }
    return ctx.onFrame((dt) => {
      const c = course.current!;
      const v = view.current!;
      c.update(dt / 1000);
      const events = c.drain();
      v.feed(events, c, t);
      reactRef.current(events);
      v.update(dt, c);
      const p = phaseRef.current;
      if (p === 'aim') {
        clock.current += dt;
        if (clock.current > SHOT_CLOCK_MS && !drag.current) {
          // Too slow: the stroke counts anyway. Twice in a row and the ball is picked up,
          // so one player wandering off cannot stall everyone.
          const id = currentRef.current;
          const b = c.ball(id);
          const n = (idle.current.get(id) ?? 0) + 1;
          idle.current.set(id, n);
          c.penalty(id);
          if (n >= 2) b.strokes = Math.max(b.strokes, maxStrokes(c.hole.par));
          v.word(b.x, b.y - 8, t.timeUp, '#f87171', 8, 1);
          ctx.audio.play('dryfire');
          go('roll');
        }
      } else if (p === 'roll' && !c.busy) {
        phaseRef.current = 'intro'; // hold until the next turn is set up
        turnRef.current.endTurn();
      }
      const el = canvasRef.current;
      const g = el?.getContext('2d');
      if (el && g) {
        const w = el.clientWidth;
        const h = el.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (el.width !== Math.round(w * dpr)) el.width = Math.round(w * dpr);
        if (el.height !== Math.round(h * dpr)) el.height = Math.round(h * dpr);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        v.draw(g, w, h, c, p === 'aim' || p === 'roll' ? currentRef.current : null);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, [running, ctx]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return toField(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };
  const pullOf = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = drag.current!;
    const p = point(e);
    return { x: (s.x - p.x) / PULL, y: (s.y - p.y) / PULL };
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'aim' || drag.current) return;
    drag.current = point(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current || !view.current) return;
    view.current.aim = pullOf(e);
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const pull = pullOf(e);
    drag.current = null;
    if (view.current) view.current.aim = null;
    if (phaseRef.current !== 'aim' || Math.hypot(pull.x, pull.y) < 0.06) return;
    idle.current.set(currentRef.current, 0);
    course.current!.shoot(currentRef.current, pull.x, pull.y);
    setStrokes(course.current!.ball(currentRef.current).strokes);
    go('roll');
  };
  const onCancel = () => {
    drag.current = null;
    if (view.current) view.current.aim = null;
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>⛳</div>
        <Title size={22}>{t.howTo}</Title>
        <div style={{ color: SOFT, fontSize: 15 }}>{t.goal(holes.length)}</div>
      </div>
    );
  }

  const par = HOLES[holes[hole]!]!.par;
  const pill = {
    position: 'absolute',
    padding: '4px 12px',
    borderRadius: 999,
    background: 'rgba(5,46,22,0.8)',
    color: '#fff',
    fontFamily: DISPLAY,
    pointerEvents: 'none',
  } as const;

  return (
    // Its cards and banners tell what happened, so they animate under reduced motion too.
    <div
      data-full-motion
      style={{ position: 'absolute', inset: 0, background: '#0b3d24', overflow: 'hidden' }}
    >
      <style>{CSS}</style>
      <canvas
        ref={canvasRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
      />
      <div style={{ ...pill, left: 10, top: 10, fontSize: 15 }}>
        ⛳ {t.hole(hole + 1, holes.length)} · {t.par(par)}
      </div>
      {(phase === 'aim' || phase === 'roll') && (
        <div
          key={`${current}-${turnBanner}`}
          style={{
            ...pill,
            right: 10,
            top: 10,
            border: `2px solid ${colorOf.get(current)}`,
            fontSize: 15,
            animation: 'mg-pop .45s cubic-bezier(.3,1.6,.5,1) both',
          }}
        >
          {ids.length > 1 ? `${nameOf(current)} · ` : ''}
          {t.stroke(Math.max(1, strokes + (phase === 'aim' ? 1 : 0)))}
          {phase === 'aim' && (
            <div style={{ height: 3, marginTop: 3, borderRadius: 2, background: 'rgba(255,255,255,0.2)' }}>
              <div
                style={{
                  height: '100%',
                  borderRadius: 2,
                  transformOrigin: 'left',
                  // The shot clock runs down in CSS (no re-render every tick); it freezes with the game.
                  animation: `mg-clock ${SHOT_CLOCK_MS}ms linear both`,
                  animationPlayState: running ? 'running' : 'paused',
                }}
              />
            </div>
          )}
        </div>
      )}
      {chaos && (phase === 'aim' || phase === 'roll') && (
        <div
          key={`chaos-${turnBanner}-${chaos}`}
          style={{
            ...pill,
            left: '50%',
            top: 46,
            transform: 'translateX(-50%)',
            border: `2px solid ${CHAOS_COLOR[chaos]}`,
            boxShadow: `0 0 14px ${CHAOS_COLOR[chaos]}`,
            fontSize: 14,
            whiteSpace: 'nowrap',
            animation: 'mg-drop .5s cubic-bezier(.3,1.6,.5,1) both',
          }}
        >
          {CHAOS_EMOJI[chaos]} {t.chaos[chaos]}
        </div>
      )}
      {ids.length > 1 && phase === 'aim' && (
        <div
          key={`turn-${turnBanner}`}
          style={{
            ...pill,
            left: '50%',
            top: '42%',
            background: colorOf.get(current),
            fontSize: 24,
            whiteSpace: 'nowrap',
            animation: 'mg-turn 1.4s ease both',
          }}
        >
          {t.turn(nameOf(current))}
        </div>
      )}
      {phase === 'intro' && (
        <div key={`intro-${hole}`} style={{ ...card, animation: 'mg-card 1.6s ease both' }}>
          <div style={{ fontSize: 40 }}>⛳</div>
          <div style={{ fontSize: 30 }}>{t.hole(hole + 1, holes.length)}</div>
          <div style={{ fontSize: 18, opacity: 0.8 }}>{t.par(par)}</div>
        </div>
      )}
      {phase === 'holeEnd' && (
        <div style={{ ...card, animation: 'mg-cardpop .5s cubic-bezier(.3,1.6,.5,1) both' }}>
          <div style={{ fontSize: 20, marginBottom: 6 }}>{t.hole(hole + 1, holes.length)}</div>
          {ids.map((id, i) => (
            <div
              key={id}
              style={{
                display: 'flex',
                gap: 12,
                justifyContent: 'space-between',
                fontSize: 17,
                animation: `mg-pop .4s ${0.15 + i * 0.12}s cubic-bezier(.3,1.6,.5,1) both`,
              }}
            >
              <span style={{ color: colorOf.get(id) }}>● {nameOf(id)}</span>
              <span>{t.strokes(holeScores[id] ?? 0)}</span>
            </div>
          ))}
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 8,
          display: 'flex',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 6,
          pointerEvents: 'none',
        }}
      >
        {ids.map((id) => (
          <div
            key={`${id}-${totals[id]}`}
            style={{
              ...pill,
              position: 'static',
              fontSize: 13,
              border: `2px solid ${id === current && phase !== 'end' ? '#fff' : (colorOf.get(id) ?? '#fff')}`,
              animation: 'mg-pop .4s cubic-bezier(.3,1.6,.5,1) both',
            }}
          >
            <span style={{ color: colorOf.get(id) }}>●</span> {nameOf(id)} {totals[id]}
          </div>
        ))}
      </div>
      {winner && (
        <div
          style={{
            ...card,
            border: `3px solid ${colorOf.get(winner)}`,
            boxShadow: `0 0 30px ${colorOf.get(winner)}`,
            animation: 'mg-win .7s cubic-bezier(.3,1.5,.5,1) both',
          }}
        >
          <div style={{ fontSize: 30 }}>
            🏆 {tied ? t.tie : ids.length > 1 ? t.wins(nameOf(winner)) : t.strokes(totals[winner]!)}
          </div>
        </div>
      )}
    </div>
  );
}

const card = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  padding: '14px 24px',
  borderRadius: 20,
  background: 'rgba(5,46,22,0.88)',
  border: '2px solid #4ade80',
  color: '#fff',
  fontFamily: DISPLAY,
  textAlign: 'center',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
} as const;

const CSS = `
@keyframes mg-clock { 0% { transform: scaleX(1); background: #4ade80 } 70% { background: #4ade80 } 75%, 100% { background: #f87171 } 100% { transform: scaleX(0) } }
@keyframes mg-pop { 0% { transform: scale(.4); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes mg-cardpop { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 100% { transform: translate(-50%, -50%); opacity: 1 } }
@keyframes mg-drop { 0% { transform: translate(-50%, -30px) scale(.5); opacity: 0 } 100% { transform: translate(-50%, 0); opacity: 1 } }
@keyframes mg-turn { 0% { transform: translate(-50%, -50%) scale(.3); opacity: 0 } 18% { transform: translate(-50%, -50%) scale(1.12); opacity: 1 } 30%, 75% { transform: translate(-50%, -50%) scale(1); opacity: 1 } 100% { transform: translate(-50%, -80%) scale(.9); opacity: 0 } }
@keyframes mg-card { 0% { transform: translate(-50%, -50%) scale(.3) rotate(-6deg); opacity: 0 } 20% { transform: translate(-50%, -50%) scale(1.1) rotate(2deg); opacity: 1 } 30%, 80% { transform: translate(-50%, -50%) scale(1) rotate(0); opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1.3); opacity: 0 } }
@keyframes mg-win { 0% { transform: translate(-50%, -50%) scale(.3) rotate(-8deg); opacity: 0 } 60% { transform: translate(-50%, -50%) scale(1.15) rotate(2deg); opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1) rotate(-3deg) } }
`;
