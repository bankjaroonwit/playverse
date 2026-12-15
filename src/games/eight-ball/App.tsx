import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resultFromScores } from '@/core/score';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, SOFT, Title, center } from '../_shared/ui';
import { BALL_COLOR, TableView, toTable } from './render';
import {
  judge,
  left,
  newMatch,
  plan,
  targets,
  inGroup,
  type Foul,
  type Group,
  type Level,
  type Match,
} from './rules';
import { BALL_R, Table, isSolid, isStripe, type TableEvent } from './sim';

const TEXT = {
  th: {
    howTo: 'ลากนิ้วถอยหลังแล้วปล่อยเพื่อแทง ลากไกลยิ่งแรง ลงลูกกลุ่มตัวเองให้หมดแล้วปิดด้วยลูก 8',
    soloGoal: 'สู้กับคอม ใครลงลูก 8 ได้ถูกจังหวะก่อนชนะ',
    duoGoal: 'ผลัดกันแทง ใครลงลูก 8 ได้ถูกจังหวะก่อนชนะ',
    cpu: 'คอม',
    turn: (n: string) => `ตาของ ${n}`,
    again: 'ได้แทงต่อ!',
    solids: 'ลูกเต็ม',
    stripes: 'ลูกลาย',
    open: 'ยังไม่แบ่งกลุ่ม',
    got: (n: string, g: string) => `${n} ได้${g}!`,
    foul: { scratch: 'ฟาวล์! ลูกขาวลงหลุม', miss: 'ฟาวล์! แทงไม่โดนลูก', wrong: 'ฟาวล์! โดนลูกผิดกลุ่มก่อน' },
    inHand: (n: string) => `${n} ได้ลูกขาวในมือ วางตรงไหนก็ได้`,
    breakHint: 'เบรก! ลากลูกขาวในแดนล่างได้ แล้วลากถอยเพื่อแทง',
    handHint: 'ลากลูกขาวไปวาง แล้วลากที่อื่นถอยหลังเพื่อแทง',
    aimHint: 'ลากถอยหลังแล้วปล่อยเพื่อแทง',
    timeUp: 'หมดเวลา! แทงให้อัตโนมัติ',
    respot: 'ลูก 8 ลงตอนเบรก วางกลับที่เดิม',
    wins: (n: string) => `${n} ชนะ!`,
    winEight: 'ปิดเกมด้วยลูก 8!',
    early: (n: string) => `${n} ลงลูก 8 ก่อนเวลา แพ้!`,
    scratchEight: (n: string) => `${n} ลงลูก 8 แต่ลูกขาวตกตาม แพ้!`,
    pot: (id: number) => (id === 0 ? 'ลูกขาวลง!' : id === 8 ? 'ลูก 8!' : `ลูก ${id}`),
    bump: 'โบ๊ง!',
    thinking: 'คอมกำลังเล็ง…',
  },
  en: {
    howTo: 'Drag back and let go to shoot — the further, the harder. Clear your group, then sink the 8.',
    soloGoal: 'Play the computer: first to sink the 8 at the right time wins',
    duoGoal: 'Take turns: first to sink the 8 at the right time wins',
    cpu: 'CPU',
    turn: (n: string) => `${n}'s turn`,
    again: 'Shoot again!',
    solids: 'solids',
    stripes: 'stripes',
    open: 'Open table',
    got: (n: string, g: string) => `${n} takes ${g}!`,
    foul: { scratch: 'Foul! Scratch', miss: 'Foul! Missed everything', wrong: 'Foul! Wrong ball first' },
    inHand: (n: string) => `${n} has ball in hand: place it anywhere`,
    breakHint: 'Break! Drag the cue ball along the bottom, then drag back to shoot',
    handHint: 'Drag the cue ball into place, then drag elsewhere to shoot',
    aimHint: 'Drag back and let go to shoot',
    timeUp: 'Time up! Auto shot',
    respot: 'The 8 dropped on the break: back on the spot',
    wins: (n: string) => `${n} wins!`,
    winEight: 'Sank the 8!',
    early: (n: string) => `${n} sank the 8 too early and loses!`,
    scratchEight: (n: string) => `${n} sank the 8 but scratched and loses!`,
    pot: (id: number) => (id === 0 ? 'Scratch!' : id === 8 ? 'The 8!' : `${id}`),
    bump: 'Boing!',
    thinking: 'CPU is lining up…',
  },
} as const;

/** Pulling back this far (table units) is a full-power shot. */
const PULL = 42;
const END_MS = 3200;
const CPU_THINK_MS = 900;
const CPU_AIM_MS = 700;
/** The shot clock for a player who let the last one run out (away from the phone). */
const IDLE_CLOCK_MS = 4000;
const BUMPERS = [
  { x: 27, y: 100, r: 4 },
  { x: 73, y: 100, r: 4 },
];

type Phase = 'aim' | 'cpu' | 'roll' | 'end';

export function EightBall({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const level = (ctx.settings.difficulty ?? 'normal') as Level;
  const guide = (ctx.settings.guide ?? 'on') === 'on';
  const clockMs = ctx.modifiers.includes('shotClock') ? 10_000 : 20_000;

  const p0 = ctx.players[0]!;
  const p1 = ctx.players[1];
  const names: [string, string] = [p0.name, solo ? t.cpu : (p1?.name ?? 'P2')];
  const colors: [string, string] = [p0.color.hex, solo ? '#94a3b8' : (p1?.color.hex ?? '#22d3ee')];
  const firstSide: 0 | 1 = !solo && ctx.turns.current === p1?.id ? 1 : 0;

  const table = useRef<Table | null>(null);
  const view = useRef<TableView | null>(null);
  const match = useRef<Match>(newMatch(firstSide));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<Phase>('aim');
  const shotEvents = useRef<TableEvent[]>([]);
  const groupLeft = useRef(0);
  const clock = useRef(0);
  const drag = useRef<{ mode: 'aim' | 'place'; x: number; y: number } | null>(null);
  const potted = useRef<[number, number]>([0, 0]);
  /** Shot clocks run out in a row, per side: an idle player gets a short clock next time. */
  const idle = useRef<[number, number]>([0, 0]);
  const [shortClock, setShortClock] = useState(false);

  const [phase, setPhase] = useState<Phase>('aim');
  const [turn, setTurn] = useState<0 | 1>(firstSide);
  const [groups, setGroups] = useState<[Group | null, Group | null]>([null, null]);
  const [onTable, setOnTable] = useState<number[]>(() => Array.from({ length: 15 }, (_, i) => i + 1));
  const [banner, setBanner] = useState<{ text: string; color: string; n: number } | null>(null);
  const [clockKey, setClockKey] = useState(0);
  const [hint, setHint] = useState<string>(t.breakHint);
  const [winner, setWinner] = useState<0 | 1 | null>(null);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const isCpu = (side: 0 | 1) => solo && side === 1;
  const say = (text: string, color = '#ffffff') => setBanner((b) => ({ text, color, n: (b?.n ?? 0) + 1 }));
  const sync = () => {
    const m = match.current;
    const tb = table.current!;
    setGroups([...m.groups]);
    setTurn(m.turn);
    setOnTable(tb.balls.filter((b) => !b.potted && b.id !== 0).map((b) => b.id));
    const v = view.current!;
    // Ring the balls you may hit (once the groups are decided, on your own turn).
    v.targets = !isCpu(m.turn) && m.groups[m.turn] ? targets(m, tb, m.turn) : [];
    v.inHand = m.breakShot ? 'behind' : m.inHand ? 'anywhere' : null;
  };

  /** Start the shooter's turn: a human aims, the computer thinks. */
  const beginTurn = () => {
    const m = match.current;
    sync();
    clock.current = 0;
    setClockKey((k) => k + 1);
    setShortClock(idle.current[m.turn] > 0);
    if (isCpu(m.turn)) {
      go('cpu');
      setHint(t.thinking);
      ctx.timer.after(CPU_THINK_MS, cpuShot);
    } else {
      go('aim');
      setHint(m.breakShot ? t.breakHint : m.inHand ? t.handHint : t.aimHint);
    }
  };

  const shoot = (angle: number, power: number) => {
    const tb = table.current!;
    const m = match.current;
    groupLeft.current = left(tb, m.groups[m.turn]);
    shotEvents.current = [];
    tb.shoot(angle, power, m.breakShot);
    view.current!.aim = null;
    view.current!.inHand = null;
    view.current!.targets = [];
    go('roll');
  };

  /** The computer (or the shot clock) lines up and plays a shot, showing the cue first. */
  const cpuShot = () => {
    if (phaseRef.current === 'end') return;
    const m = match.current;
    const tb = table.current!;
    const pl = plan(m, tb, m.turn, isCpu(m.turn) ? level : 'normal', ctx.rng);
    if (pl.place) ctx.audio.play('tap');
    const v = view.current!;
    const steps = 8;
    for (let i = 1; i <= steps; i++)
      ctx.timer.after((CPU_AIM_MS * i) / steps, () => {
        if (phaseRef.current === 'end') return;
        v.aim = { angle: pl.angle, power: (pl.power * i) / steps };
        if (i === steps) shoot(pl.angle, pl.power);
      });
  };

  /** Everything has stopped: apply the rules and move on. */
  const endShot = () => {
    const m = match.current;
    const tb = table.current!;
    const shooter = m.turn;
    const out = judge(m, tb, shotEvents.current, groupLeft.current);
    const v = view.current!;
    // Who potted what, for the score.
    for (const id of out.potted) {
      if (id === 8) continue;
      const owner =
        m.groups[0] && inGroup(id, m.groups[0]) ? 0 : m.groups[1] && inGroup(id, m.groups[1]) ? 1 : shooter;
      potted.current[owner]++;
    }
    if (out.winner !== null) {
      const w = out.winner;
      const loser = w === 0 ? 1 : 0;
      say(
        out.end === 'eight'
          ? `🎱 ${t.winEight} ${t.wins(names[w])}`
          : out.end === 'early-eight'
            ? t.early(names[loser])
            : out.end === 'scratch-eight'
              ? t.scratchEight(names[loser])
              : t.wins(names[w]),
        out.end === 'eight' ? '#fde047' : '#f87171',
      );
      finish(w);
      return;
    }
    if (out.respotted) say(t.respot, '#fde047');
    if (out.foul) {
      v.foul();
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
      say(`${t.foul[out.foul as Foul]} · ${t.inHand(names[m.turn])}`, '#f87171');
    } else if (out.assigned) {
      const g = out.assigned === 'solids' ? t.solids : t.stripes;
      say(t.got(names[shooter], g), '#fde047');
      ctx.audio.play('score');
    } else if (out.again) {
      say(t.again, '#4ade80');
    } else {
      say(t.turn(names[m.turn]), colors[m.turn]);
    }
    if (m.turn !== shooter) {
      if (!solo) ctx.turns.next();
      ctx.audio.play('handoff');
    }
    beginTurn();
  };

  const finish = (w: 0 | 1) => {
    go('end');
    setWinner(w);
    sync();
    view.current!.celebrate(colors[w]);
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    ctx.timer.after(END_MS, () => {
      const score = (side: 0 | 1) => potted.current[side] * 10 + (w === side ? 100 : 0);
      const scores = solo ? { [p0.id]: score(0) } : { [p0.id]: score(0), [p1!.id]: score(1) };
      ctx.finish({
        ...resultFromScores(scores, { scoreUnit: 'points' }),
        stats: { won: w === 0 ? 1 : 0, shots: match.current.shots, potted: potted.current[0] },
      });
    });
  };

  const react = (events: readonly TableEvent[]) => {
    for (const e of events) {
      if (e.kind === 'shot') {
        ctx.audio.play(e.power > 0.6 ? 'click' : 'tap');
        ctx.haptics.vibrate(e.power > 0.6 ? 'medium' : 'light');
      } else if (e.kind === 'pot') {
        ctx.audio.play(e.id === 0 ? 'miss' : 'score');
        ctx.haptics.vibrate('medium');
      } else if (e.kind === 'hit' && e.power > 40) ctx.audio.play('tick');
      else if (e.kind === 'bump') ctx.audio.play('click');
    }
  };

  const loopRef = useRef({ react, endShot, beginTurn, cpuShot });
  useEffect(() => {
    loopRef.current = { react, endShot, beginTurn, cpuShot };
  });

  useEffect(() => {
    if (!running) return;
    if (!table.current) {
      const order = ctx.rng.shuffle(Array.from({ length: 15 }, (_, i) => i + 1));
      table.current = new Table(order, {
        pocketScale: ctx.modifiers.includes('bigPockets') ? 1.4 : 1,
        cushion: ctx.modifiers.includes('bouncy') ? 0.98 : 0.78,
        bumpers: ctx.modifiers.includes('bumpers') ? BUMPERS : [],
      });
      const v = new TableView();
      v.guide = guide;
      view.current = v;
      say(t.turn(names[match.current.turn]), colors[match.current.turn]);
      loopRef.current.beginTurn();
    }
    return ctx.onFrame((dt) => {
      const tb = table.current!;
      const v = view.current!;
      tb.update(dt / 1000);
      const events = tb.drain();
      if (events.length) shotEvents.current.push(...events);
      v.feed(events, tb, { pot: t.pot, bump: t.bump });
      loopRef.current.react(events);
      v.update(dt, tb);
      const p = phaseRef.current;
      if (p === 'aim' && !drag.current) {
        clock.current += dt;
        const side = match.current.turn;
        if (clock.current > (idle.current[side] > 0 ? IDLE_CLOCK_MS : clockMs)) {
          idle.current[side]++;
          // Too slow: the shot is played for you (so one player cannot stall the game).
          clock.current = 0;
          say(t.timeUp, '#fbbf24');
          ctx.audio.play('dryfire');
          go('cpu');
          loopRef.current.cpuShot();
        }
      } else if (p === 'roll' && !tb.moving) {
        phaseRef.current = 'cpu'; // hold until the next turn is set up
        loopRef.current.endShot();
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
        v.draw(g, w, h, tb);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, [running, ctx]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return toTable(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'aim' || drag.current || !table.current) return;
    const p = point(e);
    const m = match.current;
    const c = table.current.cue;
    const canMove = m.breakShot || m.inHand;
    drag.current = {
      mode: canMove && Math.hypot(p.x - c.x, p.y - c.y) < BALL_R + 6 ? 'place' : 'aim',
      x: p.x,
      y: p.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    const tb = table.current;
    const v = view.current;
    if (!d || !tb || !v) return;
    const p = point(e);
    if (d.mode === 'place') {
      const behind = match.current.breakShot;
      if (tb.canPlace(p.x, p.y, behind)) Object.assign(tb.cue, { x: p.x, y: p.y });
      return;
    }
    const px = d.x - p.x;
    const py = d.y - p.y;
    const len = Math.hypot(px, py);
    v.aim = len < 1 ? null : { angle: Math.atan2(py, px), power: Math.min(1, len / PULL) };
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    const v = view.current;
    if (!d || !v || phaseRef.current !== 'aim') return;
    if (d.mode === 'place') {
      ctx.audio.play('tap');
      return;
    }
    const aim = v.aim;
    v.aim = null;
    if (!aim || aim.power < 0.05) return;
    idle.current[match.current.turn] = 0;
    shoot(aim.angle, aim.power);
  };
  const onCancel = () => {
    drag.current = null;
    if (view.current) view.current.aim = null;
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🎱</div>
        <Title size={22}>{t.howTo}</Title>
        <div style={{ color: SOFT, fontSize: 15 }}>{solo ? t.soloGoal : t.duoGoal}</div>
      </div>
    );
  }

  const chip = (side: 0 | 1) => {
    const g = groups[side];
    const mine = onTable.filter((id) =>
      g === 'solids' ? isSolid(id) : g === 'stripes' ? isStripe(id) : false,
    );
    const active = turn === side && phase !== 'end';
    return (
      <div
        key={side}
        style={{
          flex: 1,
          minWidth: 0,
          padding: '5px 8px',
          borderRadius: 14,
          background: active ? 'rgba(15,23,42,0.92)' : 'rgba(15,23,42,0.55)',
          border: `2px solid ${active ? colors[side] : 'rgba(255,255,255,0.15)'}`,
          boxShadow: active ? `0 0 14px ${colors[side]}` : 'none',
          color: '#fff',
          fontFamily: DISPLAY,
          transition: 'all 200ms',
        }}
      >
        <div style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <span style={{ color: colors[side] }}>●</span> {names[side]}
          <span style={{ opacity: 0.7, fontSize: 12 }}>
            {' '}
            · {g === 'solids' ? t.solids : g === 'stripes' ? t.stripes : t.open}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 2, marginTop: 3, minHeight: 12 }}>
          {(g ? mine : []).map((id) => (
            <MiniBall key={id} id={id} />
          ))}
          {g && mine.length === 0 && <MiniBall id={8} />}
        </div>
        {active && phase === 'aim' && (
          <div
            style={{
              height: 3,
              marginTop: 4,
              borderRadius: 2,
              background: 'rgba(255,255,255,0.15)',
              overflow: 'hidden',
            }}
          >
            <div
              key={clockKey}
              // A clock, not decoration: it keeps running under reduced motion too.
              data-full-motion
              style={{
                height: '100%',
                transformOrigin: 'left',
                animation: `eb-clock ${shortClock ? IDLE_CLOCK_MS : clockMs}ms linear both`,
                animationPlayState: running ? 'running' : 'paused',
              }}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-full-motion
      style={{ position: 'absolute', inset: 0, background: '#1c1410', overflow: 'hidden' }}
    >
      <style>{CSS}</style>
      <div style={{ position: 'absolute', left: 8, right: 8, top: 8, display: 'flex', gap: 8, zIndex: 2 }}>
        {chip(0)}
        {chip(1)}
      </div>
      <canvas
        ref={canvasRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 62,
          bottom: 30,
          width: '100%',
          height: 'calc(100% - 92px)',
          touchAction: 'none',
        }}
      />
      {banner && (
        <div key={banner.n} style={{ ...bannerStyle, color: banner.color, borderColor: banner.color }}>
          {banner.text}
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 6,
          textAlign: 'center',
          color: 'rgba(255,255,255,0.7)',
          fontFamily: DISPLAY,
          fontSize: 13,
          pointerEvents: 'none',
        }}
      >
        {phase === 'end' ? '' : hint}
      </div>
      {winner !== null && (
        <div style={{ ...winStyle, borderColor: colors[winner], boxShadow: `0 0 30px ${colors[winner]}` }}>
          🏆 {solo && winner === 1 ? t.wins(t.cpu) : t.wins(names[winner])}
        </div>
      )}
    </div>
  );
}

function MiniBall({ id }: { id: number }) {
  const c = BALL_COLOR[id > 8 ? id - 8 : id] ?? '#fff';
  const stripe = id > 8;
  return (
    <span
      style={{
        width: 11,
        height: 11,
        borderRadius: '50%',
        background: stripe ? `linear-gradient(#fff 0 25%, ${c} 25% 75%, #fff 75%)` : c,
        border: '1px solid rgba(0,0,0,0.5)',
        boxShadow: 'inset -1px -1px 2px rgba(0,0,0,0.35)',
        flexShrink: 0,
      }}
      title={String(id)}
    />
  );
}

const bannerStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '44%',
  maxWidth: '88%',
  padding: '8px 16px',
  borderRadius: 16,
  border: '2px solid',
  background: 'rgba(15,23,42,0.9)',
  fontFamily: DISPLAY,
  fontSize: 18,
  textAlign: 'center',
  pointerEvents: 'none',
  animation: 'eb-banner 2.2s ease both',
  zIndex: 3,
};

const winStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  padding: '14px 24px',
  borderRadius: 20,
  border: '3px solid',
  background: 'rgba(15,23,42,0.92)',
  color: '#fff',
  fontFamily: DISPLAY,
  fontSize: 28,
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  animation: 'eb-win .7s cubic-bezier(.3,1.5,.5,1) both',
  zIndex: 4,
};

const CSS = `
@keyframes eb-clock { 0% { transform: scaleX(1); background: #4ade80 } 70% { background: #4ade80 } 75%, 100% { background: #f87171 } 100% { transform: scaleX(0) } }
@keyframes eb-banner { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 12% { transform: translate(-50%, -50%) scale(1.08); opacity: 1 } 20%, 80% { transform: translate(-50%, -50%) scale(1); opacity: 1 } 100% { transform: translate(-50%, -70%) scale(.95); opacity: 0 } }
@keyframes eb-win { 0% { transform: translate(-50%, -50%) scale(.3) rotate(-8deg); opacity: 0 } 60% { transform: translate(-50%, -50%) scale(1.15) rotate(2deg); opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1) rotate(-3deg) } }
`;
