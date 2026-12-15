import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resultFromScores } from '@/core/score';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, SOFT, Title, center } from '../_shared/ui';
import { classicBoard, newGame, play, randomBoard, ranking, type Game, type Step } from './logic';
import { BoardView, SPECIAL_ICON, type Words } from './render';

const TEXT = {
  th: {
    howTo: 'ทอยเต๋าเดินไปให้ถึงช่องสุดท้ายก่อน ขึ้นบันไดพุ่งขึ้น เจองูไหลลง ช่องพิเศษมีทั้งดีและร้าย',
    goal: (n: number) => `ถึงช่อง ${n} พอดีชนะ`,
    roll: 'ทอยเต๋า!',
    rolling: 'กำลังทอย…',
    wait: 'รอสักครู่…',
    cpuRolls: (n: string) => `${n} กำลังทอย…`,
    turn: (n: string) => `ตาของ ${n}`,
    cell: (n: number) => (n <= 0 ? 'จุดเริ่ม' : `ช่อง ${n}`),
    cpu: (i: number) => `คอม ${i}`,
    wins: (n: string) => `${n} ชนะ!`,
    autoRoll: 'ทอยให้อัตโนมัติ',
    words: {
      ladder: 'ขึ้น!!',
      snake: 'อ๊ากก!',
      bounce: 'เกิน! เด้งกลับ',
      blocked: 'โล่กันงู!',
      again: 'ทอยอีก!',
      trapped: 'ติดกับดัก ข้ามตา',
      sixes: '6 สามครั้ง! กลับจุดเริ่ม',
      wind: 'ลมพัด! ถอยหลัง 2',
      slither: 'งูย้ายที่!',
      bump: 'ชนเด้ง!',
      special: {
        swap: 'สลับที่!',
        again: 'ทอยอีกที!',
        trap: 'กับดัก!',
        rocket: 'จรวด!',
        shield: 'ได้โล่!',
        mystery: 'กล่องสุ่ม',
      },
      back: 'ถอยหลัง',
      win: 'ถึงเส้นชัย!!',
    } satisfies Words,
  },
  en: {
    howTo:
      'Roll and race to the last square. Ladders carry you up, snakes slide you down, and special squares help or hinder.',
    goal: (n: number) => `Land exactly on ${n} to win`,
    roll: 'Roll!',
    rolling: 'Rolling…',
    wait: 'Wait…',
    cpuRolls: (n: string) => `${n} is rolling…`,
    turn: (n: string) => `${n}'s turn`,
    cell: (n: number) => (n <= 0 ? 'Start' : `Square ${n}`),
    cpu: (i: number) => `CPU ${i}`,
    wins: (n: string) => `${n} wins!`,
    autoRoll: 'Auto roll',
    words: {
      ladder: 'UP!!',
      snake: 'ARGH!',
      bounce: 'Too far! Back',
      blocked: 'Shielded!',
      again: 'Roll again!',
      trapped: 'Trapped: skip',
      sixes: 'Three sixes! Back to start',
      wind: 'Gust! Back 2',
      slither: 'A snake moved!',
      bump: 'Bump!',
      special: {
        swap: 'Swap!',
        again: 'Roll again!',
        trap: 'Trap!',
        rocket: 'Rocket!',
        shield: 'Shield!',
        mystery: 'Mystery',
      },
      back: 'Back',
      win: 'FINISH!!',
    } satisfies Words,
  },
} as const;

const CPU_COLORS = ['#94a3b8', '#f59e0b', '#22d3ee'];
const ROLL_MS = 700;
const CPU_WAIT_MS = 800;
/** A human who does not roll within this long gets an automatic roll. */
const IDLE_MS = 9000;
const END_MS = 3200;

type Phase = 'ready' | 'rolling' | 'moving' | 'end';

export function SnakesLadders({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const size = ctx.settings.size === '64' ? 8 : 10;
  const cpus = Number(ctx.settings.cpus ?? '1');

  const humans = ctx.players.map((p) => ({ id: p.id, name: p.name, color: p.color.hex, cpu: false }));
  const seats = solo
    ? [
        ...humans,
        ...Array.from({ length: cpus }, (_, i) => ({
          id: `cpu${i + 1}`,
          name: t.cpu(i + 1),
          color: CPU_COLORS[i]!,
          cpu: true,
        })),
      ]
    : humans;
  const firstSeat = Math.max(
    0,
    seats.findIndex((s) => s.id === ctx.turns.current),
  );

  const game = useRef<Game | null>(null);
  const view = useRef<BoardView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<Phase>('ready');
  const waitUntil = useRef(0);
  const idle = useRef(0);

  const [phase, setPhase] = useState<Phase>('ready');
  const [turn, setTurn] = useState(firstSeat);
  const [pos, setPos] = useState<number[]>(() => seats.map(() => 0));
  const [dice, setDice] = useState<number[]>(ctx.modifiers.includes('doubleDice') ? [6, 6] : [6]);
  const [spin, setSpin] = useState(0);
  const [banner, setBanner] = useState<{ text: string; color: string; n: number } | null>(null);
  const [winner, setWinner] = useState<number | null>(null);
  const [status, setStatus] = useState<{ shield: boolean[]; skip: boolean[] }>({
    shield: seats.map(() => false),
    skip: seats.map(() => false),
  });

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const say = (text: string, color: string) => setBanner((b) => ({ text, color, n: (b?.n ?? 0) + 1 }));

  /** Roll for whoever's turn it is: tumble the dice, then play the turn out. */
  const roll = () => {
    if (phaseRef.current !== 'ready' || !game.current) return;
    go('rolling');
    idle.current = 0;
    ctx.audio.play('tick');
    ctx.haptics.vibrate('light');
    setSpin((n) => n + 1);
    const g = game.current;
    const tumble = (k: number) => {
      if (k <= 0) return;
      setDice(g.rules.doubleDice ? [ctx.rng.int(1, 6), ctx.rng.int(1, 6)] : [ctx.rng.int(1, 6)]);
      ctx.timer.after(80, () => tumble(k - 1));
    };
    tumble(7);
    ctx.timer.after(ROLL_MS, () => {
      const turnOut = play(g, ctx.rng);
      setDice(turnOut.dice.length ? turnOut.dice : g.rules.doubleDice ? [1, 1] : [1]);
      ctx.audio.play('click');
      view.current!.play(turnOut.steps);
      go('moving');
    });
  };

  /** The move has played out: next turn, or the end. */
  const settle = () => {
    const g = game.current!;
    const v = view.current!;
    setPos([...g.pos]);
    setStatus({ shield: [...g.shield], skip: [...g.skip] });
    v.shields = [...g.shield];
    v.trapped = [...g.skip];
    if (g.winner !== null) {
      go('end');
      setWinner(g.winner);
      say(t.wins(seats[g.winner]!.name), '#fde047');
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
      ctx.timer.after(END_MS, () => {
        const order = ranking(g);
        const pts = (i: number) => (i === g.winner ? g.board.last + 50 : g.pos[i]!);
        const scores = Object.fromEntries(
          humans.map((h) => [h.id, pts(seats.findIndex((s) => s.id === h.id))]),
        );
        ctx.finish({
          ...resultFromScores(scores, { scoreUnit: 'points' }),
          stats: { won: g.winner === 0 ? 1 : 0, turns: g.turns, place: order.indexOf(0) + 1 },
        });
      });
      return;
    }
    const prev = v.turn;
    setTurn(g.turn);
    v.turn = g.turn;
    if (g.turn !== prev) {
      if (!solo) ctx.turns.next();
      ctx.audio.play('handoff');
      say(t.turn(seats[g.turn]!.name), seats[g.turn]!.color);
    }
    idle.current = 0;
    go('ready');
    waitUntil.current = seats[g.turn]!.cpu ? CPU_WAIT_MS : 0;
  };

  const onBeat = (s: Step) => {
    switch (s.kind) {
      case 'hop':
        ctx.audio.play('tap');
        break;
      case 'ladder':
        ctx.audio.play('score');
        ctx.haptics.vibrate('medium');
        break;
      case 'snake':
        ctx.audio.play('miss');
        ctx.haptics.vibrate('heavy');
        break;
      case 'special':
      case 'again':
        ctx.audio.play('cock');
        break;
      case 'blocked':
        ctx.audio.play('score');
        break;
      case 'jump':
        if (s.why === 'rocket' || s.why === 'swap') ctx.audio.play('go');
        if (s.why === 'bump' || s.why === 'wind' || s.why === 'sixes') ctx.audio.play('dryfire');
        break;
      case 'wind':
      case 'slither':
        ctx.audio.play('countdown');
        break;
      default:
        break;
    }
  };

  const loop = useRef({ roll, settle, onBeat });
  useEffect(() => {
    loop.current = { roll, settle, onBeat };
  });

  useEffect(() => {
    if (!running) return;
    if (!game.current) {
      const specials = (ctx.settings.specials ?? 'on') === 'on';
      const board =
        (ctx.settings.board ?? 'random') === 'classic'
          ? classicBoard(size, specials)
          : randomBoard(ctx.rng, size, specials);
      const g = newGame(board, seats.length, {
        threeSixes: true,
        doubleDice: ctx.modifiers.includes('doubleDice'),
        bump: ctx.modifiers.includes('bump'),
        wind: ctx.modifiers.includes('wind'),
        slither: ctx.modifiers.includes('slither'),
      });
      g.turn = firstSeat;
      game.current = g;
      const v = new BoardView(
        board,
        seats.map((s) => s.color),
        seats.map((s) => [...s.name][0]!.toUpperCase()),
        t.words,
      );
      v.turn = firstSeat;
      v.onBeat = (s) => loop.current.onBeat(s);
      view.current = v;
      say(t.turn(seats[firstSeat]!.name), seats[firstSeat]!.color);
      waitUntil.current = seats[firstSeat]!.cpu ? CPU_WAIT_MS : 0;
    }
    return ctx.onFrame((dt) => {
      const v = view.current!;
      const g = game.current!;
      v.update(dt);
      const p = phaseRef.current;
      if (p === 'moving' && !v.busy) loop.current.settle();
      else if (p === 'ready') {
        if (seats[g.turn]!.cpu) {
          waitUntil.current -= dt;
          if (waitUntil.current <= 0) loop.current.roll();
        } else if ((idle.current += dt) > IDLE_MS) {
          say(t.autoRoll, '#fbbf24');
          loop.current.roll();
        }
      }
      const el = canvasRef.current;
      const c = el?.getContext('2d');
      if (el && c) {
        const w = el.clientWidth;
        const h = el.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (el.width !== Math.round(w * dpr)) el.width = Math.round(w * dpr);
        if (el.height !== Math.round(h * dpr)) el.height = Math.round(h * dpr);
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        v.draw(c, w, h);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, [running, ctx]);

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🐍🪜</div>
        <Title size={22}>{t.howTo}</Title>
        <div style={{ color: SOFT, fontSize: 15 }}>{t.goal(size * size)}</div>
      </div>
    );
  }

  const me = seats[turn]!;
  const canRoll = phase === 'ready' && !me.cpu;
  const last = size * size;
  const many = seats.length > 4;
  return (
    <div
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '8px 10px 10px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        fontFamily: DISPLAY,
        color: '#fff',
        background:
          'radial-gradient(circle at 50% 0%, #3b2f7a 0%, transparent 60%), radial-gradient(circle at 50% 100%, #1e3a5f 0%, transparent 55%), #1a1538',
      }}
    >
      <style>{CSS}</style>
      {/* Players: token, name, square, progress */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${many ? 3 : Math.min(seats.length, 2)}, 1fr)`,
          gap: 6,
        }}
      >
        {seats.map((s, i) => {
          const active = i === turn && phase !== 'end';
          const p = pos[i]!;
          return (
            <div
              key={s.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                minWidth: 0,
                padding: many ? '4px 6px' : '6px 9px',
                borderRadius: 14,
                background: active
                  ? `linear-gradient(135deg, ${s.color}55, rgba(15,23,42,0.9))`
                  : 'rgba(15,23,42,0.6)',
                border: `2px solid ${active ? s.color : 'rgba(255,255,255,0.1)'}`,
                boxShadow: active ? `0 0 14px ${s.color}88` : 'none',
                transform: active ? 'scale(1.02)' : 'none',
                transition: 'all 220ms',
              }}
            >
              <span
                style={{
                  flexShrink: 0,
                  width: many ? 22 : 28,
                  height: many ? 22 : 28,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: many ? 11 : 14,
                  background: `radial-gradient(circle at 35% 30%, #fff, ${s.color} 45%, ${s.color})`,
                  border: '2px solid #231942',
                  textShadow: '0 1px 1px rgba(0,0,0,0.5)',
                }}
              >
                {[...s.name][0]!.toUpperCase()}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: many ? 12 : 14,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {s.name}
                  {status.shield[i] && ` ${SPECIAL_ICON.shield}`}
                  {status.skip[i] && ` ${SPECIAL_ICON.trap}`}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div
                    style={{
                      flex: 1,
                      height: 5,
                      borderRadius: 3,
                      background: 'rgba(255,255,255,0.12)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${(p / last) * 100}%`,
                        height: '100%',
                        borderRadius: 3,
                        background: s.color,
                        transition: 'width 400ms ease',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 11, opacity: 0.85, flexShrink: 0 }}>{p <= 0 ? '—' : p}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {/* The board */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      </div>
      {/* Dice and the roll button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '10px 14px',
          borderRadius: 22,
          background: 'rgba(15,23,42,0.7)',
          border: `2px solid ${phase === 'end' ? 'rgba(255,255,255,0.1)' : me.color + '99'}`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), 0 6px 18px rgba(0,0,0,0.35)`,
          transition: 'border-color 220ms',
        }}
      >
        <div
          key={spin}
          style={{
            display: 'flex',
            gap: 8,
            animation:
              phase === 'rolling'
                ? 'sl-tumble .7s ease-out both'
                : 'sl-land .35s cubic-bezier(.3,1.6,.5,1) both',
          }}
        >
          {dice.map((d, i) => (
            <Die key={i} n={d} color={me.color} />
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div
            style={{
              fontSize: 13,
              opacity: 0.8,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <span style={{ color: me.color }}>●</span> {t.turn(me.name)} · {t.cell(pos[turn]!)}
          </div>
          <button
            type="button"
            onClick={() => loop.current.roll()}
            disabled={!canRoll}
            style={{
              fontFamily: DISPLAY,
              fontSize: 22,
              padding: '10px 14px',
              borderRadius: 16,
              border: '3px solid #231942',
              background: canRoll ? `linear-gradient(180deg, ${me.color}, ${me.color}cc)` : '#475569',
              color: '#fff',
              textShadow: '0 2px 0 rgba(0,0,0,0.35)',
              boxShadow: canRoll ? `0 4px 0 #231942, 0 0 18px ${me.color}` : '0 4px 0 #231942',
              opacity: canRoll ? 1 : 0.75,
              animation: canRoll ? 'sl-pulse 1.2s ease-in-out infinite' : 'none',
              touchAction: 'manipulation',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {phase === 'ready'
              ? me.cpu
                ? t.cpuRolls(me.name)
                : `🎲 ${t.roll}`
              : phase === 'rolling'
                ? t.rolling
                : t.wait}
          </button>
        </div>
      </div>
      {banner && (
        <div key={banner.n} style={{ ...bannerStyle, color: banner.color, borderColor: banner.color }}>
          {banner.text}
        </div>
      )}
      {winner !== null && (
        <div
          style={{
            ...winStyle,
            borderColor: seats[winner]!.color,
            boxShadow: `0 0 30px ${seats[winner]!.color}`,
          }}
        >
          🏆 {t.wins(seats[winner]!.name)}
        </div>
      )}
    </div>
  );
}

/** One die face with pips. */
function Die({ n, color }: { n: number; color: string }) {
  const P: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [
      [0, 0],
      [2, 2],
    ],
    3: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    4: [
      [0, 0],
      [2, 0],
      [0, 2],
      [2, 2],
    ],
    5: [
      [0, 0],
      [2, 0],
      [1, 1],
      [0, 2],
      [2, 2],
    ],
    6: [
      [0, 0],
      [2, 0],
      [0, 1],
      [2, 1],
      [0, 2],
      [2, 2],
    ],
  };
  return (
    <div
      style={{
        position: 'relative',
        width: 54,
        height: 54,
        borderRadius: 14,
        background: 'linear-gradient(145deg, #ffffff, #e2e8f0)',
        border: '3px solid #231942',
        boxShadow: `0 4px 0 #231942, 0 0 14px ${color}66`,
      }}
    >
      {(P[n] ?? []).map(([x, y], i) => (
        <span
          key={i}
          style={{
            position: 'absolute',
            left: 8 + x * 13,
            top: 8 + y * 13,
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: n === 1 ? '#e11d48' : '#231942',
          }}
        />
      ))}
    </div>
  );
}

const bannerStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '42%',
  maxWidth: '88%',
  padding: '8px 16px',
  borderRadius: 16,
  border: '2px solid',
  background: 'rgba(15,23,42,0.9)',
  fontSize: 20,
  textAlign: 'center',
  pointerEvents: 'none',
  animation: 'sl-banner 1.8s ease both',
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
  fontSize: 28,
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  animation: 'sl-win .7s cubic-bezier(.3,1.5,.5,1) both',
  zIndex: 4,
};

const CSS = `
@keyframes sl-tumble { 0% { transform: rotate(0) scale(1) } 30% { transform: rotate(240deg) scale(1.15) translateY(-14px) } 70% { transform: rotate(560deg) scale(1.05) } 100% { transform: rotate(720deg) scale(1) } }
@keyframes sl-land { 0% { transform: scale(1.35) } 100% { transform: scale(1) } }
@keyframes sl-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.06) } }
@keyframes sl-banner { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 14% { transform: translate(-50%, -50%) scale(1.08); opacity: 1 } 22%, 78% { transform: translate(-50%, -50%) scale(1); opacity: 1 } 100% { transform: translate(-50%, -70%) scale(.95); opacity: 0 } }
@keyframes sl-win { 0% { transform: translate(-50%, -50%) scale(.3) rotate(-8deg); opacity: 0 } 60% { transform: translate(-50%, -50%) scale(1.15) rotate(2deg); opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1) rotate(-3deg) } }
`;
