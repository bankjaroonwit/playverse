import { useEffect, useRef, useState } from 'react';
import type { GameContext } from '@/core/game/contract';
import { Avatar } from '@/ui';
import { DISPLAY, INK, PINK, PlayerTag, SOFT, Title, btn } from '../_shared/ui';
import { CardFace } from '../_shared/CardFace';
import {
  COLORS,
  buildDeck,
  colorTimeLimit,
  guessBomb,
  hiloCorrect,
  makeColorTrap,
  newBomb,
  slapLosers,
  type Card,
  type ColorTrap,
  type MiniGame,
} from './logic';
import type { OhanaText } from './text';

/**
 * Card 9: the app runs one of five quick mini-games and reports who lost.
 * All timing uses ctx.timer, so pausing the game freezes the mini-game too.
 */
export interface MiniProps {
  ctx: GameContext;
  t: OhanaText;
  drawer: number;
  fast: boolean;
  onDone: (losers: number[]) => void;
}

const col = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 } as const;

export function Mini({ kind, ...props }: MiniProps & { kind: MiniGame }) {
  switch (kind) {
    case 'bomb':
      return <Bomb {...props} />;
    case 'spin':
      return <Spin {...props} />;
    case 'colors':
      return <Colors {...props} />;
    case 'hilo':
      return <HiLo {...props} />;
    case 'slap':
      return <Slap {...props} />;
  }
}

/** Shows the losers for a moment, then hands them back. */
function useFinish(ctx: GameContext, onDone: (l: number[]) => void) {
  const done = useRef(false);
  return (losers: number[], delay = 1400) => {
    if (done.current) return;
    done.current = true;
    ctx.audio.play(losers.length ? 'miss' : 'score');
    ctx.haptics.vibrate(losers.length ? 'heavy' : 'success');
    ctx.timer.after(delay, () => onDone(losers));
  };
}

/* ── Bomb number ─────────────────────────────────────────────── */

function Bomb({ ctx, t, drawer, onDone }: MiniProps) {
  const n = ctx.players.length;
  const [state, setState] = useState(() => newBomb(ctx.rng));
  const [turn, setTurn] = useState(drawer);
  const [block, setBlock] = useState<number | null>(null);
  const [boom, setBoom] = useState<number | null>(null);
  const finish = useFinish(ctx, onDone);
  const player = ctx.players[turn]!;

  const blocks: [number, number][] = [];
  for (let a = state.low; a <= state.high; a += 10) blocks.push([a, Math.min(state.high, a + 9)]);
  // Few numbers left: skip the range step.
  const numbers =
    state.high - state.low < 10
      ? range(state.low, state.high)
      : block !== null
        ? range(block, Math.min(state.high, block + 9))
        : null;

  const guess = (g: number) => {
    if (boom !== null) return;
    const r = guessBomb(state, g);
    ctx.audio.play('tap');
    if (r.boom) {
      setBoom(g);
      return finish([turn], 1800);
    }
    setState(r.state);
    setBlock(null);
    setTurn((turn + 1) % n);
  };

  return (
    <div style={col}>
      {boom === null ? (
        <>
          <PlayerTag player={player} big />
          <Title size={20}>{t.bombRange(state.low, state.high)}</Title>
          <div style={{ color: SOFT }}>{numbers ? t.bombPickNumber : t.bombPickBlock}</div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: 8,
              width: 'min(94vw, 360px)',
            }}
          >
            {numbers
              ? numbers.map((x) => (
                  <button
                    key={x}
                    type="button"
                    style={{ ...btn(), padding: '10px 0', fontSize: 20 }}
                    onClick={() => guess(x)}
                  >
                    {x}
                  </button>
                ))
              : blocks.map(([a, b]) => (
                  <button
                    key={a}
                    type="button"
                    style={{ ...btn('#fff'), padding: '8px 0', fontSize: 15 }}
                    onClick={() => setBlock(a)}
                  >
                    {a}–{b}
                  </button>
                ))}
          </div>
          {block !== null && (
            <button
              type="button"
              style={{ ...btn('#eee'), fontSize: 15, padding: '6px 14px' }}
              onClick={() => setBlock(null)}
            >
              ↩
            </button>
          )}
        </>
      ) : (
        <>
          <div className="animate-pop-in" style={{ fontSize: 90 }}>
            💥
          </div>
          <Title size={34}>
            {t.boom} {boom}
          </Title>
          <PlayerTag player={player} big />
        </>
      )}
    </div>
  );
}

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

/* ── Arrow of doom ───────────────────────────────────────────── */

function Spin({ ctx, t, onDone }: MiniProps) {
  const n = ctx.players.length;
  const [angle, setAngle] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const finish = useFinish(ctx, onDone);
  const R = 120;

  const spin = () => {
    if (target !== null) return;
    const pick = ctx.rng.int(0, n - 1);
    setTarget(pick);
    setAngle(360 * ctx.rng.int(4, 6) + (360 / n) * pick);
    ctx.audio.play('tick');
    ctx.timer.after(2700, () => {
      setShown(true);
      finish([pick], 1500);
    });
  };

  return (
    <div style={col}>
      <div style={{ position: 'relative', width: R * 2 + 70, height: R * 2 + 70 }}>
        {ctx.players.map((p, i) => {
          const a = ((360 / n) * i - 90) * (Math.PI / 180);
          return (
            <div
              key={p.id}
              style={{
                position: 'absolute',
                left: R + 35 + R * Math.cos(a) - 24,
                top: R + 35 + R * Math.sin(a) - 24,
                transform: shown && i === target ? 'scale(1.35)' : undefined,
                transition: 'transform 300ms',
                textAlign: 'center',
                width: 48,
              }}
            >
              <Avatar id={p.avatarId} color={p.color.hex} size={48} />
              <div
                style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {p.name}
              </div>
            </div>
          );
        })}
        {/* The arrow pivots on the circle's centre and points up at seat 0 when angle = 0. */}
        <div
          style={{
            position: 'absolute',
            left: 35,
            top: 35,
            width: R * 2,
            height: R * 2,
            transform: `rotate(${angle}deg)`,
            transition: target === null ? undefined : 'transform 2.6s cubic-bezier(0.15, 0.8, 0.2, 1)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: R - 16,
              top: 34,
              borderLeft: '16px solid transparent',
              borderRight: '16px solid transparent',
              borderBottom: `34px solid ${PINK}`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: R - 5,
              top: 66,
              width: 10,
              height: R - 66,
              background: INK,
              borderRadius: 6,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: R - 14,
              top: R - 14,
              width: 28,
              height: 28,
              borderRadius: 14,
              background: INK,
            }}
          />
        </div>
      </div>
      {target === null ? (
        <button type="button" style={btn(PINK, '#fff')} onClick={spin}>
          🌀 {t.spin}
        </button>
      ) : (
        shown && <PlayerTag player={ctx.players[target]!} big />
      )}
    </div>
  );
}

/* ── Colour trap ─────────────────────────────────────────────── */

function Colors({ ctx, t, drawer, fast, onDone }: MiniProps) {
  const n = ctx.players.length;
  const [step, setStep] = useState(0);
  const [trap, setTrap] = useState<ColorTrap>(() => makeColorTrap(ctx.rng));
  const [loser, setLoser] = useState<{ seat: number; why: string } | null>(null);
  const finish = useFinish(ctx, onDone);
  const seat = (drawer + step) % n;
  const limit = colorTimeLimit(step, fast);
  const [startedAt, setStartedAt] = useState(() => ctx.timer.now());
  const [now, setNow] = useState(() => ctx.timer.now());

  useEffect(() => {
    if (loser) return;
    const stopFrame = ctx.onFrame(() => setNow(ctx.timer.now()));
    const cancel = ctx.timer.after(limit, () => {
      setLoser({ seat, why: t.tooSlow });
      finish([seat], 1800);
    });
    return () => {
      stopFrame();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer per turn
  }, [step, loser]);

  const tap = (id: string) => {
    if (loser) return;
    if (id !== trap.ink) {
      setLoser({ seat, why: t.wrong });
      return finish([seat], 1800);
    }
    ctx.audio.play('tap');
    setTrap(makeColorTrap(ctx.rng));
    setStartedAt(ctx.timer.now());
    setStep(step + 1);
  };

  const word = COLORS.find((c) => c.id === trap.word)!;
  const ink = COLORS.find((c) => c.id === trap.ink)!;
  const left = Math.max(0, 1 - (now - startedAt) / limit);

  if (loser)
    return (
      <div style={col}>
        <Title size={30}>{loser.why}</Title>
        <PlayerTag player={ctx.players[loser.seat]!} big />
      </div>
    );

  return (
    <div style={col}>
      <PlayerTag player={ctx.players[seat]!} big />
      <div style={{ color: SOFT }}>{t.colorsTurn(ctx.players[seat]!.name)}</div>
      <div
        style={{
          width: 'min(80vw, 300px)',
          height: 10,
          borderRadius: 6,
          background: '#eee',
          overflow: 'hidden',
        }}
      >
        <div style={{ width: `${left * 100}%`, height: '100%', background: left < 0.3 ? PINK : '#2ec27e' }} />
      </div>
      <div style={{ fontFamily: DISPLAY, fontSize: 56, color: ink.hex, lineHeight: 1.1 }}>
        {ctx.locale === 'th' ? word.th : word.en}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: 'min(86vw, 320px)' }}>
        {COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-label={ctx.locale === 'th' ? c.th : c.en}
            onClick={() => tap(c.id)}
            style={{ ...btn(c.hex), height: 74 }}
          />
        ))}
      </div>
    </div>
  );
}

/* ── Higher or lower ─────────────────────────────────────────── */

function HiLo({ ctx, t, drawer, onDone }: MiniProps) {
  const n = ctx.players.length;
  const [cards] = useState<Card[]>(() => buildDeck(ctx.rng, n + 1));
  const [i, setI] = useState(0);
  const [losers, setLosers] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const finish = useFinish(ctx, onDone);
  const seat = (drawer + i) % n;

  const guess = (g: 'higher' | 'lower') => {
    if (verdict !== null) return;
    const ok = hiloCorrect(cards[i]!, cards[i + 1]!, g);
    const nextLosers = ok ? losers : [...losers, seat];
    setVerdict(ok);
    setLosers(nextLosers);
    ctx.audio.play(ok ? 'score' : 'miss');
    ctx.timer.after(1300, () => {
      if (i + 1 >= n) return finish(nextLosers, 400);
      setVerdict(null);
      setI(i + 1);
    });
  };

  return (
    <div style={col}>
      <PlayerTag player={ctx.players[seat]!} big />
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <CardFace card={cards[i]!} size={110} />
        <span style={{ fontSize: 28 }}>➜</span>
        {verdict === null ? <CardFace size={110} /> : <CardFace card={cards[i + 1]!} size={110} />}
      </div>
      {verdict === null ? (
        <>
          <div style={{ color: SOFT }}>{t.hiloTurn(ctx.players[seat]!.name)}</div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button type="button" style={btn('#d8f5e5')} onClick={() => guess('higher')}>
              {t.higher}
            </button>
            <button type="button" style={btn('#ffe1e1')} onClick={() => guess('lower')}>
              {t.lower}
            </button>
          </div>
        </>
      ) : (
        <Title size={28}>{verdict ? t.hiloRight : t.hiloWrong}</Title>
      )}
    </div>
  );
}

/* ── Slap! ───────────────────────────────────────────────────── */

function Slap({ ctx, t, fast, onDone }: MiniProps) {
  const n = ctx.players.length;
  const [phase, setPhase] = useState<'wait' | 'go' | 'done'>('wait');
  const [losers, setLosers] = useState<number[]>([]);
  const taps = useRef(new Map<number, number>());
  const goAt = useRef(Number.POSITIVE_INFINITY);
  const [tapped, setTapped] = useState<number[]>([]);
  const finish = useFinish(ctx, onDone);

  const end = () => {
    const l = slapLosers(n, taps.current, goAt.current);
    setLosers(l);
    setPhase('done');
    finish(l, 1800);
  };

  useEffect(() => {
    const cancelGo = ctx.timer.after(ctx.rng.int(1500, 4000), () => {
      goAt.current = ctx.timer.now();
      setPhase('go');
      ctx.audio.play('go');
      ctx.haptics.vibrate('medium');
    });
    return cancelGo;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, []);

  useEffect(() => {
    if (phase !== 'go') return;
    return ctx.timer.after(fast ? 1500 : 2500, end);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deadline once GO shows
  }, [phase]);

  const tap = (seat: number) => {
    if (phase === 'done' || taps.current.has(seat)) return;
    taps.current.set(seat, ctx.timer.now());
    setTapped([...taps.current.keys()]);
    ctx.audio.play('tap');
    if (phase === 'wait') return end(); // tapped too early: round over
    if (taps.current.size === n) end();
  };

  return (
    <div style={{ ...col, width: '100%' }}>
      <div
        style={{
          fontFamily: DISPLAY,
          fontSize: 44,
          padding: '6px 24px',
          borderRadius: 18,
          background: phase === 'go' ? '#2ec27e' : phase === 'wait' ? '#eee' : '#fff',
          color: phase === 'go' ? '#fff' : INK,
        }}
      >
        {phase === 'wait' ? t.slapWait : phase === 'go' ? t.slapGo : losers.length ? t.hit : t.nobody}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: n > 4 ? '1fr 1fr' : '1fr',
          gap: 10,
          width: 'min(94vw, 380px)',
        }}
      >
        {ctx.players.map((p, seat) => {
          const lost = phase === 'done' && losers.includes(seat);
          return (
            <button
              key={p.id}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                tap(seat);
              }}
              style={{
                ...btn(lost ? PINK : tapped.includes(seat) ? '#d8f5e5' : p.color.hex, lost ? '#fff' : INK),
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                justifyContent: 'center',
                minHeight: n > 4 ? 64 : 74,
                touchAction: 'none',
              }}
            >
              <Avatar id={p.avatarId} color="#fff" size={30} />
              <span style={{ fontSize: 17 }}>{p.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
