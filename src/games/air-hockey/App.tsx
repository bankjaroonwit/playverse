import { useEffect, useRef, useState } from 'react';
import { resultFromScores } from '@/core/score';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, SOFT, Title, center } from '../_shared/ui';
import { RinkView, toRink } from './render';
import { CHAOS_KINDS, FAST, RINK, Rink, type Difficulty, type RinkEvent, type Side } from './sim';

const TEXT = {
  th: {
    soloHowTo: 'ลากนิ้วในครึ่งล่างเพื่อคุมแป้น ตีลูกเข้าประตูคอมด้านบน',
    duoHowTo: 'คนละฝั่งจอ ลากนิ้วในครึ่งของตัวเองเพื่อคุมแป้น ตีลูกเข้าประตูอีกฝั่ง',
    firstTo: (n: number) => `ใครได้ ${n} ลูกก่อนชนะ`,
    goal: 'โกล!!',
    cpu: 'คอม',
    wins: (name: string) => `${name} ชนะ!`,
    serve: 'เตรียมตัว…',
    chaos: {
      bumpers: 'ปุ่มเด้งโผล่!',
      wind: 'ลมพัด!',
      giant: 'ลูกยักษ์!',
      turbo: 'เทอร์โบ!',
      ghost: 'ลูกล่องหน!',
    },
    unstick: 'หลุด!',
    bump: 'โบ๊ง!',
  },
  en: {
    soloHowTo: 'Drag in the bottom half to move your paddle and shoot into the computer’s goal.',
    duoHowTo: 'One player at each end. Drag in your half to move your paddle and shoot into the other goal.',
    firstTo: (n: number) => `First to ${n} goals wins`,
    goal: 'GOAL!!',
    cpu: 'CPU',
    wins: (name: string) => `${name} wins!`,
    serve: 'Get ready…',
    chaos: {
      bumpers: 'BUMPERS!',
      wind: 'WIND!',
      giant: 'GIANT PUCK!',
      turbo: 'TURBO!',
      ghost: 'GHOST PUCK!',
    },
    unstick: 'POP!',
    bump: 'BOING!',
  },
} as const;

/** Colours for the second side, picked to stand apart from the first player's. */
const SIDE_PALETTE = ['#22d3ee', '#f43f5e', '#a3e635', '#facc15', '#a78bfa'] as const;
const END_MS = 2800;

export function AirHockey({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const target = Number(ctx.settings.goals ?? '5');
  const difficulty = (ctx.settings.difficulty ?? 'normal') as Difficulty;
  const chaosKinds = CHAOS_KINDS.filter((k) => ctx.modifiers.includes(k));

  const p0 = ctx.players[0]!;
  const p1 = solo ? null : (ctx.players[1] ?? null);
  const names: [string, string] = [p0.name, p1?.name ?? t.cpu];
  const colors: [string, string] = (() => {
    const a = p0.color.hex;
    // The other side gets the palette colour least like the first player's (or player 2's own, if it stands apart).
    const own = p1?.color.hex;
    if (own && colorGap(own, a) > 120) return [a, own];
    const b = [...SIDE_PALETTE].sort((x, y) => colorGap(y, a) - colorGap(x, a))[0]!;
    return [a, b];
  })();

  const rink = useRef<Rink | null>(null);
  const view = useRef<RinkView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Side>());
  const ended = useRef(false);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [serving, setServing] = useState(true);
  const [winner, setWinner] = useState<Side | null>(null);

  const sounds = (events: readonly RinkEvent[]) => {
    for (const e of events) {
      if (e.kind === 'hit') {
        ctx.audio.play(e.power > FAST ? 'click' : 'tap');
        ctx.haptics.vibrate(e.power > FAST ? 'medium' : 'light');
      } else if (e.kind === 'wall' && e.power > 70) ctx.audio.play('click');
      else if (e.kind === 'goal') {
        ctx.audio.play('score');
        ctx.haptics.vibrate('heavy');
      } else if (e.kind === 'serve') ctx.audio.play('tick');
      else if (e.kind === 'bump') {
        ctx.audio.play('click');
        ctx.haptics.vibrate('light');
      } else if (e.kind === 'chaos') {
        ctx.audio.play('go');
        ctx.haptics.vibrate('medium');
      } else if (e.kind === 'unstick') ctx.audio.play('tap');
    }
  };
  const soundsRef = useRef(sounds);
  useEffect(() => {
    soundsRef.current = sounds;
  });

  useEffect(() => {
    if (!running) return;
    if (!rink.current) {
      rink.current = new Rink(ctx.rng, solo ? 1 : null, difficulty, chaosKinds);
      view.current = new RinkView(colors);
    }
    return ctx.onFrame((dt) => {
      const r = rink.current!;
      const v = view.current!;
      r.update((dt / 1000) * v.timeScale());
      const events = r.drain();
      v.feed(events, r, { goal: t.goal, chaos: t.chaos, unstick: t.unstick, bump: t.bump });
      soundsRef.current(events);
      v.update(dt, r);
      if (events.some((e) => e.kind === 'goal')) setScore([r.score[0], r.score[1]]);
      setServing(r.serving);
      const c = canvasRef.current;
      const g = c?.getContext('2d');
      if (c && g) {
        const w = c.clientWidth;
        const h = c.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (c.width !== Math.round(w * dpr)) c.width = Math.round(w * dpr);
        if (c.height !== Math.round(h * dpr)) c.height = Math.round(h * dpr);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        v.draw(g, w, h, r);
      }
      // First to the target wins.
      if (!ended.current && Math.max(r.score[0], r.score[1]) >= target) {
        ended.current = true;
        const win: Side = r.score[0] > r.score[1] ? 0 : 1;
        setWinner(win);
        v.celebrate(colors[win]);
        ctx.audio.play('win');
        ctx.haptics.vibrate('success');
        const [a, b] = r.score;
        ctx.timer.after(END_MS, () => {
          const scores = solo ? { [p0.id]: a * 100 + (win === 0 ? 500 : 0) } : { [p0.id]: a, [p1!.id]: b };
          ctx.finish({
            ...resultFromScores(scores, { scoreUnit: solo ? 'points' : 'count' }),
            stats: { goalsFor: a, goalsAgainst: b },
          });
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, [running, ctx]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return toRink(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = rink.current;
    if (!r || !running || ended.current) return;
    const p = point(e);
    // Solo: every finger steers your paddle. Two players: whichever half the finger starts in.
    const side: Side = solo ? 0 : p.y > RINK.H / 2 ? 0 : 1;
    pointers.current.set(e.pointerId, side);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    r.aim(side, p.x, p.y);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = rink.current;
    const side = pointers.current.get(e.pointerId);
    if (!r || side === undefined || ended.current) return;
    const p = point(e);
    r.aim(side, p.x, p.y);
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId);
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🏒</div>
        <Title size={22}>{solo ? t.soloHowTo : t.duoHowTo}</Title>
        <div style={{ color: SOFT, fontSize: 15 }}>{t.firstTo(target)}</div>
      </div>
    );
  }

  const scoreTag = (side: Side) => (
    <div
      style={{
        position: 'absolute',
        left: 12,
        [side === 0 ? 'bottom' : 'top']: 10,
        transform: side === 1 && !solo ? 'rotate(180deg)' : undefined,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 12px',
        borderRadius: 999,
        background: 'rgba(11,18,64,0.75)',
        border: `2px solid ${colors[side]}`,
        boxShadow: `0 0 14px ${colors[side]}88`,
        color: '#fff',
        fontFamily: DISPLAY,
        pointerEvents: 'none',
      }}
    >
      <span style={{ fontSize: 14, opacity: 0.85 }}>{names[side]}</span>
      <span
        key={score[side]}
        style={{
          fontSize: 26,
          color: colors[side],
          textShadow: `0 0 10px ${colors[side]}`,
          display: 'inline-block',
          animation: 'ah-pop .5s cubic-bezier(.3,1.6,.5,1) both',
        }}
      >
        {score[side]}
      </span>
    </div>
  );

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#060a2a', overflow: 'hidden' }}>
      <style>{`
@keyframes ah-pop { 0% { transform: scale(2.4); filter: brightness(2) } 100% { transform: none } }
@keyframes ah-blink { 0%, 100% { opacity: .35 } 50% { opacity: 1 } }
@keyframes ah-win { 0% { transform: translate(-50%, -50%) scale(.3) rotate(-8deg); opacity: 0 } 60% { transform: translate(-50%, -50%) scale(1.15) rotate(2deg); opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1) rotate(-3deg) } }
`}</style>
      <canvas
        ref={canvasRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
      />
      {scoreTag(1)}
      {scoreTag(0)}
      {serving && winner === null && (
        <div
          style={{
            position: 'absolute',
            right: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            color: '#a5f3fc',
            fontFamily: DISPLAY,
            fontSize: 14,
            animation: 'ah-blink .6s ease-in-out infinite',
            pointerEvents: 'none',
          }}
        >
          {t.serve}
        </div>
      )}
      {winner !== null && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            padding: '12px 24px',
            borderRadius: 20,
            background: 'rgba(6,10,42,0.85)',
            border: `3px solid ${colors[winner]}`,
            boxShadow: `0 0 30px ${colors[winner]}`,
            color: '#fff',
            fontFamily: DISPLAY,
            fontSize: 30,
            whiteSpace: 'nowrap',
            animation: 'ah-win .7s cubic-bezier(.3,1.5,.5,1) both',
            pointerEvents: 'none',
          }}
        >
          🏆 {t.wins(names[winner])}
        </div>
      )}
    </div>
  );
}

/** Rough distance between two #rrggbb colours. */
function colorGap(a: string, b: string) {
  const rgb = (h: string) => {
    const n = parseInt(h.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
}
