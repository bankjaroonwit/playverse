import { useEffect, useState, type ReactNode } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PINK } from '../_shared/ui';
import {
  LIVES,
  digitsFor,
  digitsRight,
  flashMsFor,
  makeNumber,
  noiseMask,
  pointsFor,
  type Speed,
} from './logic';

const T = {
  th: {
    level: (n: number) => `ด่าน ${n}`,
    digits: (n: number) => `${n} หลัก`,
    watch: 'จ้องตรงกลาง',
    type: 'เมื่อกี้เลขอะไร?',
    right: 'ตาไวมาก!',
    wrong: 'เลขจริงคือ',
    timeUp: 'หมดเวลาตอบ',
    got: (n: number, of: number) => `ถูก ${n} จาก ${of} หลัก`,
    flashFor: (ms: number) => `${(ms / 1000).toFixed(2)} วิ`,
    streak: (n: number) => `🔥 ติดกัน ${n}`,
    clear: 'ล้าง',
    lastLife: 'ชีวิตสุดท้าย!',
  },
  en: {
    level: (n: number) => `Level ${n}`,
    digits: (n: number) => `${n} digits`,
    watch: 'Eyes on the centre',
    type: 'What was the number?',
    right: 'Sharp eyes!',
    wrong: 'It was',
    timeUp: "Time's up",
    got: (n: number, of: number) => `${n} of ${of} digits right`,
    flashFor: (ms: number) => `${(ms / 1000).toFixed(2)} s`,
    streak: (n: number) => `🔥 ${n} in a row`,
    clear: 'Clear',
    lastLife: 'Last life!',
  },
} as const;

/** A short "+" before the flash so eyes are on the spot. */
const READY_MS = 800;
/** The cover that wipes the picture from the eye after the flash. */
const MASK_MS = 350;
const ANSWER_MS = 12000;
const RESULT_MS = 1300;

type Phase = 'ready' | 'flash' | 'mask' | 'input' | 'result';

interface Round {
  id: number;
  number: string;
  mask: string;
  flashMs: number;
  /** "Jumpy" modifier: where and how big the number shows (percent offsets, size factor). */
  dx: number;
  dy: number;
  scale: number;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'] as const;
type Key = (typeof KEYS)[number];
/** A beat after the last digit so you see it land before the answer is checked. */
const SUBMIT_DELAY_MS = 220;

const NIGHT = '#1d1838';
const MINT = '#7ef0b3';
const ROSE = '#ff7aa2';

/** Keyframes for the card and keys (inline styles cannot hold them). */
const CSS = `
.fn-pulse { animation: fn-pulse 0.8s ease-in-out infinite; }
@keyframes fn-pulse { 0%,100% { transform: scale(0.8); opacity: .55 } 50% { transform: scale(1.15); opacity: 1 } }
.fn-shake { animation: fn-shake 0.42s ease-in-out; }
@keyframes fn-shake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-9px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(4px) } }
.fn-glow { animation: fn-glow 0.6s ease-out; }
@keyframes fn-glow { 0% { box-shadow: 0 0 0 0 rgba(126,240,179,.9), 0 6px 0 #231942 } 100% { box-shadow: 0 0 0 18px rgba(126,240,179,0), 0 6px 0 #231942 } }
.fn-float { animation: fn-float 1.1s ease-out forwards; }
@keyframes fn-float { 0% { transform: translateY(8px) scale(.7); opacity: 0 } 25% { transform: translateY(0) scale(1.1); opacity: 1 } 100% { transform: translateY(-14px) scale(1); opacity: 1 } }
.fn-caret { animation: fn-caret 1s steps(1) infinite; }
@keyframes fn-caret { 50% { border-color: transparent } }
.fn-key { transition: transform .06s, box-shadow .06s; }
.fn-key:active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 #231942 !important; }
`;

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const t = T[ctx.locale];
  const speed = (ctx.settings.speed ?? 'normal') as Speed;
  const noise = ctx.modifiers.includes('noise');
  const jumpy = ctx.modifiers.includes('jumpy');

  const buildRound = (lvl: number, id: number): Round => {
    const digits = digitsFor(lvl);
    return {
      id,
      number: makeNumber(ctx.rng, digits),
      mask: noise ? noiseMask(ctx.rng, digits) : '#'.repeat(digits),
      flashMs: flashMsFor(lvl, speed),
      dx: jumpy ? ctx.rng.range(-28, 28) : 0,
      dy: jumpy ? ctx.rng.range(-30, 30) : 0,
      scale: jumpy ? ctx.rng.range(0.55, 1) : 1,
    };
  };

  const [level, setLevel] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  // The first round waits in "ready" until the run is live (the phase clock needs `running`).
  const [phase, setPhase] = useState<Phase>('ready');
  const [round, setRound] = useState<Round>(() => buildRound(0, 1));
  const [guess, setGuess] = useState('');
  const [verdict, setVerdict] = useState<{ ok: boolean; timeUp: boolean; points: number } | null>(null);
  const [answerStart, setAnswerStart] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [, setTick] = useState(0);

  const newRound = (lvl: number, prevId: number) => {
    setRound(buildRound(lvl, prevId + 1));
    setGuess('');
    setVerdict(null);
    setPhase('ready');
  };

  const finishAnswer = (g: string, timeUp: boolean) => {
    if (phase !== 'input') return;
    const ok = !timeUp && g === round.number;
    const points = ok ? pointsFor(round.number.length) : 0;
    if (ok) {
      setScore(score + points);
      onScore(score + points);
      setLevel((l) => l + 1);
      setStreak(streak + 1);
      setBestStreak(Math.max(bestStreak, streak + 1));
      ctx.audio.play('score');
      ctx.haptics.vibrate('light');
    } else {
      setLives((l) => l - 1);
      setStreak(0);
      ctx.audio.play('miss');
      ctx.haptics.vibrate('medium');
    }
    setVerdict({ ok, timeUp, points });
    setPhase('result');
  };
  const finishRef = useLatest(finishAnswer);

  // Phase clock: ready → flash → mask → input (with a time limit) → result → next round.
  useEffect(() => {
    if (!running) return;
    if (phase === 'ready') return ctx.timer.after(READY_MS, () => setPhase('flash'));
    if (phase === 'flash') return ctx.timer.after(round.flashMs, () => setPhase('mask'));
    if (phase === 'mask')
      return ctx.timer.after(MASK_MS, () => {
        setAnswerStart(ctx.timer.now());
        setPhase('input');
      });
    if (phase === 'input') {
      const off = ctx.onFrame(() => setTick((n) => n + 1));
      const cancel = ctx.timer.after(ANSWER_MS, () => finishRef.current('', true));
      return () => {
        off();
        cancel();
      };
    }
    // result
    return ctx.timer.after(RESULT_MS, () => {
      if (lives <= 0) onEnd(score, { level, longest: level ? digitsFor(level - 1) : 0, streak: bestStreak });
      else newRound(level, round.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one step per phase
  }, [phase, round.id, running]);

  const press = (k: Key | 'enter') => {
    if (!running || phase !== 'input') return;
    if (k === '⌫') return setGuess((g) => g.slice(0, -1));
    if (k === 'C') return setGuess('');
    if (k === 'enter') return guess.length === round.number.length && finishAnswer(guess, false);
    if (guess.length >= round.number.length) return;
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
    setGuess(guess + k);
  };

  // The answer is checked by itself once every digit is in.
  useEffect(() => {
    if (phase !== 'input' || guess.length !== round.number.length) return;
    return ctx.timer.after(SUBMIT_DELAY_MS, () => finishRef.current(guess, false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-armed per keystroke
  }, [guess, phase]);
  const pressRef = useLatest(press);

  // Keyboard on computers: digits, Backspace, Enter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pressRef.current(e.key as Key);
      else if (e.key === 'Backspace') pressRef.current('⌫');
      else if (e.key === 'Escape') pressRef.current('C');
      else if (e.key === 'Enter') pressRef.current('enter');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pressRef]);

  const digits = round.number.length;
  const leftMs = phase === 'input' ? Math.max(0, ANSWER_MS - (ctx.timer.now() - answerStart)) : ANSWER_MS;
  const numberSize = `clamp(30px, ${Math.min(19, 118 / digits)}cqw, 92px)`;
  const slotW = `min(${Math.floor(86 / digits)}cqw, 54px)`;
  const flash = phase === 'flash';
  const ok = phase === 'result' && verdict?.ok;
  const miss = phase === 'result' && verdict && !verdict.ok;

  /** Corner brackets like a camera viewfinder: "look here". */
  const corner = (top: boolean, left: boolean) => (
    <span
      key={`${top}${left}`}
      style={{
        position: 'absolute',
        [top ? 'top' : 'bottom']: 12,
        [left ? 'left' : 'right']: 12,
        width: 22,
        height: 22,
        borderColor: flash ? '#d9cfe8' : 'rgba(255,255,255,.28)',
        borderStyle: 'solid',
        borderWidth: `${top ? 3 : 0}px ${left ? 0 : 3}px ${top ? 0 : 3}px ${left ? 3 : 0}px`,
        borderRadius: 4,
      }}
    />
  );

  let card: ReactNode = null;
  if (phase === 'ready')
    card = (
      <div style={{ display: 'grid', placeItems: 'center', gap: 14 }}>
        <span
          className="fn-pulse"
          style={{
            width: 18,
            height: 18,
            borderRadius: '50%',
            background: PINK,
            boxShadow: `0 0 18px ${PINK}`,
          }}
        />
        <span style={{ fontSize: 14, color: '#bdb3d9' }}>
          {t.watch} · {t.digits(digits)}
        </span>
      </div>
    );
  if (flash)
    card = (
      <div
        style={{
          fontSize: numberSize,
          letterSpacing: '0.08em',
          fontVariantNumeric: 'tabular-nums',
          transform: `translate(${round.dx}%, ${round.dy}%) scale(${round.scale})`,
        }}
      >
        {round.number}
      </div>
    );
  if (phase === 'mask')
    card = (
      <div
        style={{
          fontSize: numberSize,
          letterSpacing: '0.08em',
          color: '#8f84b8',
          transform: `translate(${round.dx}%, ${round.dy}%) scale(${round.scale})`,
        }}
      >
        {round.mask}
      </div>
    );
  if (phase === 'input' || phase === 'result')
    card = (
      <div style={{ display: 'grid', placeItems: 'center', gap: 10, width: '100%' }}>
        <div style={{ fontSize: 15, color: ok ? INK : miss ? '#ffd0dd' : '#bdb3d9', minHeight: 20 }}>
          {phase === 'input' ? t.type : ok ? `✨ ${t.right}` : verdict?.timeUp ? `⏰ ${t.timeUp}` : t.wrong}
        </div>
        <div style={{ display: 'flex', gap: 'min(1.6cqw, 8px)', justifyContent: 'center' }}>
          {Array.from({ length: digits }, (_, i) => {
            const shown = miss ? round.number[i] : guess[i];
            const hit = miss && guess[i] === round.number[i];
            const caret = phase === 'input' && i === guess.length;
            return (
              <span
                key={i}
                className={caret ? 'fn-caret' : undefined}
                style={{
                  width: slotW,
                  aspectRatio: '0.72',
                  borderRadius: 12,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: `min(${Math.floor(60 / digits)}cqw, 38px)`,
                  fontVariantNumeric: 'tabular-nums',
                  background: ok
                    ? '#fff'
                    : miss
                      ? hit
                        ? MINT
                        : 'rgba(255,255,255,.1)'
                      : 'rgba(255,255,255,.1)',
                  color: ok ? INK : miss ? (hit ? INK : '#fff') : '#fff',
                  border: `3px solid ${caret ? PINK : ok ? INK : 'rgba(255,255,255,.18)'}`,
                }}
              >
                {shown ?? ''}
              </span>
            );
          })}
        </div>
        <div style={{ minHeight: 22, fontSize: 15 }}>
          {ok && verdict && (
            <span className="fn-float" style={{ display: 'inline-block', color: INK, fontSize: 22 }}>
              +{verdict.points}
            </span>
          )}
          {miss && !verdict?.timeUp && (
            <span style={{ color: '#ffd0dd' }}>{t.got(digitsRight(round.number, guess), digits)}</span>
          )}
          {miss && lives === 1 && <span style={{ color: ROSE }}> · {t.lastLife}</span>}
        </div>
      </div>
    );

  const chip = (children: ReactNode, tone = '#fff') => (
    <span
      style={{
        padding: '2px 8px',
        borderRadius: 999,
        background: tone,
        border: `2px solid ${INK}`,
        fontSize: 12,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        padding: '10px 14px 16px',
        boxSizing: 'border-box',
        fontFamily: DISPLAY,
        color: INK,
        userSelect: 'none',
        background: 'radial-gradient(120% 70% at 50% 0%, #fff6e9 0%, #f3ecff 100%)',
      }}
    >
      <style>{CSS}</style>

      {/* Level, flash time and lives; the runner shows the live score top-left, so leave it room. */}
      <div
        style={{
          display: 'flex',
          width: '100%',
          maxWidth: 460,
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 5,
          paddingLeft: 70,
          boxSizing: 'border-box',
          minHeight: 30,
          flexWrap: 'nowrap',
        }}
      >
        {chip(t.level(level + 1))}
        {chip(`⚡ ${t.flashFor(round.flashMs)}`, '#ffe9a8')}
        <span aria-label={`${lives} lives`} style={{ fontSize: 14, whiteSpace: 'nowrap' }}>
          {Array.from({ length: LIVES }, (_, i) => (
            <span
              key={i}
              style={{ opacity: i < lives ? 1 : 0.18, filter: i < lives ? 'none' : 'grayscale(1)' }}
            >
              ❤️
            </span>
          ))}
        </span>
      </div>

      <div style={{ height: 22, fontSize: 15, color: '#e85d04' }}>
        {streak >= 2 && (
          <span className="animate-pop-in" style={{ display: 'inline-block' }}>
            {t.streak(streak)}
          </span>
        )}
      </div>

      {/* The flash card. Fixed size so nothing jumps between phases. */}
      <div
        key={phase === 'result' ? `r${round.id}` : 'card'}
        className={ok ? 'fn-glow' : miss ? 'fn-shake' : undefined}
        style={{
          containerType: 'inline-size',
          width: '100%',
          maxWidth: 460,
          flex: '1 1 0',
          minHeight: 170,
          maxHeight: 280,
          borderRadius: 28,
          border: `4px solid ${INK}`,
          boxShadow: `0 6px 0 ${INK}`,
          background: flash
            ? '#fffdf5'
            : ok
              ? `linear-gradient(160deg, ${MINT}, #c8f7dc)`
              : miss
                ? 'linear-gradient(160deg, #4a1f3d, #2a1530)'
                : `radial-gradient(90% 80% at 50% 40%, #2f2860 0%, ${NIGHT} 70%)`,
          color: flash || ok ? INK : '#fff',
          position: 'relative',
          overflow: 'hidden',
          display: 'grid',
          placeItems: 'center',
          padding: 12,
          boxSizing: 'border-box',
        }}
      >
        {phase !== 'result' && [
          corner(true, true),
          corner(true, false),
          corner(false, true),
          corner(false, false),
        ]}
        {card}
        {phase === 'input' && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 7,
              background: 'rgba(255,255,255,.12)',
            }}
          >
            <div
              style={{
                width: `${(leftMs / ANSWER_MS) * 100}%`,
                height: '100%',
                background: leftMs < 3000 ? ROSE : MINT,
              }}
            />
          </div>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 10,
          width: '100%',
          maxWidth: 360,
          opacity: phase === 'input' ? 1 : 0.5,
          transition: 'opacity .15s',
        }}
      >
        {KEYS.map((k) => {
          const util = k === 'C' || k === '⌫';
          return (
            <button
              key={k}
              type="button"
              className="fn-key"
              aria-label={k === 'C' ? t.clear : k === '⌫' ? 'Backspace' : k}
              onPointerDown={(e) => {
                e.preventDefault();
                press(k);
              }}
              disabled={phase !== 'input'}
              style={{
                height: 'clamp(46px, 7.4vh, 62px)',
                borderRadius: 18,
                border: `3px solid ${INK}`,
                background: util ? '#ffe0ea' : 'linear-gradient(180deg, #ffffff 0%, #f4efff 100%)',
                color: INK,
                fontFamily: DISPLAY,
                fontSize: util ? 17 : 26,
                boxShadow: `0 4px 0 ${INK}`,
                touchAction: 'manipulation',
                cursor: 'pointer',
              }}
            >
              {k === 'C' ? t.clear : k}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '⚡',
  howTo: {
    th: 'จ้องจอไว้ เลขจะโผล่มาแวบเดียวแล้วถูกบัง พิมพ์เลขที่เห็นให้ครบทุกหลัก (ครบแล้วตรวจให้เอง) ถูกแล้วจะเร็วขึ้นและยาวขึ้นเรื่อย ๆ ผิด 3 ครั้งจบ',
    en: 'Keep your eyes on the card. A number flashes for a split second, then gets covered — type it back (it checks itself once every digit is in). Each hit is faster and longer. Three misses and you are out.',
  },
  unit: 'points',
  Play,
});

export function FlashNumber(props: GameAppProps) {
  return <Runner {...props} />;
}
