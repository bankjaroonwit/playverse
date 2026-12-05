import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import {
  DISPLAY,
  GREEN,
  INK,
  PAPER,
  PINK,
  SOFT,
  SUN,
  ScoreStrip,
  Title,
  btn,
  center,
  shell,
} from '../_shared/ui';
import {
  CHAMBERS,
  DARE_POINTS,
  WIN_POINTS,
  aliveCount,
  buildResult,
  loadCylinder,
  nextAlive,
  odds,
  pull,
  spin,
  type Cylinder,
} from './logic';
import { DARES, TEXT } from './text';

/** One tap on the trigger cocks the hammer over this long, then it fires (ms). */
const HOLD_MS = 900;
const SPIN_MS = 1500;

type Phase = 'turn' | 'spinning' | 'firing' | 'safe' | 'bang' | 'reloading';

export function RevolverRoulette({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const rounds = Number(ctx.settings.rounds ?? '3');
  const bullets = Number(ctx.settings.bullets ?? '1');
  const mods = {
    blind: ctx.modifiers.includes('blind'),
    noSpin: ctx.modifiers.includes('noSpin'),
    dares: ctx.modifiers.includes('dares'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [round, setRound] = useState(1);
  const [starter, setStarter] = useState(0);
  const [shooter, setShooter] = useState(0);
  const [alive, setAlive] = useState<boolean[]>(() => ctx.players.map(() => true));
  const [cyl, setCyl] = useState<Cylinder>(() => loadCylinder(ctx.rng, bullets));
  const [spun, setSpun] = useState<boolean[]>(() => ctx.players.map(() => false));
  const [phase, setPhase] = useState<Phase>('reloading');
  /** Drum position in chambers (fractional while it turns). */
  const [drum, setDrum] = useState(0);
  const drumAnim = useRef({ from: 0, to: 0, at: 0, ms: 0 });
  const [hold, setHold] = useState(0);
  const [extra, setExtra] = useState(0);
  const [shot, setShot] = useState(0);
  const [victim, setVictim] = useState<number | null>(null);
  const [winner, setWinner] = useState<number | null>(null);
  const [dare, setDare] = useState<number | null>(null);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const pulls = useRef(0);
  const holdFrom = useRef<number | null>(null);

  const award = (index: number, pts: number) => {
    const id = ctx.players[index]!.id;
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + pts };
    totalsRef.current = next;
    setTotals(next);
    ctx.reportScore(id, pts);
  };

  /** Hand the turn to player `index` (keeps the platform's turn order in step). */
  const giveTurn = (index: number) => {
    setShooter(index);
    const id = ctx.players[index]!.id;
    for (let i = 0; i < n && ctx.turns.current !== id; i++) ctx.turns.next();
  };

  /** Turn the drum on screen: `turns` whole spins plus some chambers, over `ms`. */
  const turnDrum = (chambers: number, turns: number, ms: number) => {
    const a = drumAnim.current;
    a.from = a.to;
    a.to = a.from + turns * CHAMBERS + chambers;
    a.at = ctx.timer.now();
    a.ms = ms;
  };

  // The drum eases towards its target (fast start, slow finish, like a real spin).
  useEffect(
    () =>
      ctx.onFrame((_dt, now) => {
        const a = drumAnim.current;
        if (!a.ms) return;
        const k = Math.min(1, (now - a.at) / a.ms);
        setDrum(a.from + (a.to - a.from) * (1 - (1 - k) ** 3));
        if (k >= 1) a.ms = 0;
      }),
    [ctx],
  );

  /** Ratchet clicks that slow down, for spins and reloads. */
  const ratchet = (ms: number) => {
    let at = 0;
    let gap = 45;
    while (at < ms - 80) {
      ctx.timer.after(at, () => ctx.audio.play('tick'));
      at += gap;
      gap *= 1.16;
    }
  };

  // Reloading (game start, after a bang, new round): the drum spins, then play resumes.
  useEffect(() => {
    if (phase !== 'reloading' || !started) return;
    const spinNow = ctx.timer.after(40, () => {
      turnDrum(ctx.rng.int(0, CHAMBERS - 1), 3, SPIN_MS);
      ctx.audio.play('cock');
      ratchet(SPIN_MS);
    });
    const done = ctx.timer.after(SPIN_MS + 190, () => setPhase('turn'));
    return () => {
      spinNow();
      done();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one spin per reload
  }, [phase, started]);

  const fire = () => {
    if (phase !== 'turn') return;
    setPhase('firing');
    pulls.current += 1;
    const r = pull(cyl);
    setCyl(r.cyl);
    turnDrum(1, 0, 160);
    setShot((s) => s + 1);
    ctx.timer.after(170, () => {
      setHold(0);
      if (!r.fired) {
        ctx.audio.play('dryfire');
        ctx.haptics.vibrate('medium');
        if (extra > 0) award(shooter, DARE_POINTS);
        setPhase('safe');
        return;
      }
      ctx.audio.play('bang');
      ctx.haptics.vibrate('heavy');
      const left = alive.map((a, i) => a && i !== shooter);
      setAlive(left);
      setVictim(shooter);
      setDare(mods.dares ? ctx.rng.int(0, DARES.length - 1) : null);
      if (aliveCount(left) === 1) {
        const w = left.indexOf(true);
        setWinner(w);
        award(w, WIN_POINTS);
        ctx.timer.after(900, () => ctx.audio.play('win'));
      }
      setPhase('bang');
    });
  };

  const fireRef = useLatest(fire);

  // After the tap: the hammer comes back, the gun trembles; at full it fires.
  useEffect(() => {
    if (phase !== 'turn') return;
    return ctx.onFrame((_dt, now) => {
      if (holdFrom.current === null) return;
      const k = Math.min(1, (now - holdFrom.current) / HOLD_MS);
      setHold(k);
      if (k >= 1) {
        holdFrom.current = null;
        fireRef.current();
      }
    });
  }, [phase, ctx, fireRef]);

  const pressTrigger = () => {
    if (phase !== 'turn' || !running || holdFrom.current !== null) return;
    holdFrom.current = ctx.timer.now();
    ctx.audio.play('cock');
    ctx.haptics.vibrate('light');
  };

  const doSpin = () => {
    if (phase !== 'turn' || !running || mods.noSpin || spun[shooter]) return;
    setSpun((s) => s.map((v, i) => v || i === shooter));
    const next = spin(ctx.rng, cyl);
    setCyl(next);
    setPhase('spinning');
    turnDrum(ctx.rng.int(0, CHAMBERS - 1), 3, SPIN_MS);
    ratchet(SPIN_MS);
    ctx.timer.after(SPIN_MS + 100, () => setPhase('turn'));
  };

  const again = () => {
    if (phase !== 'safe' || !running) return;
    setExtra((e) => e + 1);
    setPhase('turn');
  };

  const passOn = () => {
    if (phase !== 'safe' || !running) return;
    setExtra(0);
    giveTurn(nextAlive(shooter, alive));
    ctx.audio.play('handoff');
    setPhase('turn');
  };

  const afterBang = () => {
    if (phase !== 'bang' || !running) return;
    setExtra(0);
    setVictim(null);
    setDare(null);
    setCyl(loadCylinder(ctx.rng, bullets));
    if (winner === null) {
      giveTurn(nextAlive(shooter, alive));
      setPhase('reloading');
      return;
    }
    if (round >= rounds) {
      ctx.finish(buildResult(totalsRef.current, pulls.current));
      return;
    }
    const s = (starter + 1) % n;
    setRound(round + 1);
    setStarter(s);
    giveTurn(s);
    setWinner(null);
    setAlive(ctx.players.map(() => true));
    setSpun(ctx.players.map(() => false));
    setPhase('reloading');
  };

  if (!started) {
    return (
      <div style={center} data-full-motion>
        <style>{CSS}</style>
        <div className="rr-idle" style={{ width: 220 }}>
          <Revolver hammer={0} drum={0} />
        </div>
        <Title size={22}>{t.howTo}</Title>
      </div>
    );
  }

  const me = ctx.players[shooter]!;
  const o = odds(cyl);
  const canSpin = !mods.noSpin && !spun[shooter];
  const nextUp = ctx.players[nextAlive(shooter, alive)]!;
  const bang = phase === 'bang';
  const danger = phase === 'turn' ? hold * (mods.blind ? 0.5 : o.chance) : 0;

  return (
    <div
      style={{ ...shell, background: bang ? '#ffe3e3' : PAPER, transition: 'background 300ms' }}
      data-full-motion
    >
      <style>{CSS}</style>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
          background: 'radial-gradient(circle, transparent 35%, rgba(200, 0, 40, 0.55))',
          opacity: danger,
        }}
      />
      {bang && <div key={`flash-${shot}`} className="rr-flash" />}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: SOFT }}>
        <span>{t.round(round, rounds)}</span>
        <span>{t.bullets(bullets)}</span>
      </div>

      {/* Everyone at the table; the shooter bounces, the ones who are out turn into ghosts. */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
        {ctx.players.map((p, i) => (
          <div
            key={p.id}
            className={i === victim ? 'rr-ko' : i === shooter && !bang ? 'rr-bob' : undefined}
            style={{
              position: 'relative',
              opacity: alive[i] || i === victim ? 1 : 0.35,
              filter: alive[i] || i === victim ? 'none' : 'grayscale(1)',
              outline: i === shooter && !bang ? `3px solid ${PINK}` : 'none',
              borderRadius: '50%',
            }}
          >
            <Avatar id={p.avatarId} color={p.color.hex} size={34} />
            {!alive[i] && i !== victim && (
              <span style={{ position: 'absolute', right: -6, top: -8 }}>👻</span>
            )}
          </div>
        ))}
      </div>

      {!bang && (
        <div key={`${round}-${shooter}`} className="rr-slide" style={banner}>
          <span style={{ color: SOFT, fontSize: 16 }}>{t.yourTurn}</span>
          <Avatar id={me.avatarId} color={me.color.hex} size={40} />
          <Title size={26}>{me.name}</Title>
        </div>
      )}

      {/* The revolver and its effects. */}
      <div
        key={bang ? `shake-${shot}` : 'still'}
        className={bang ? 'rr-shake' : undefined}
        style={{ flex: 1, minHeight: 0, position: 'relative', display: 'grid', placeItems: 'center' }}
      >
        <div
          key={`gun-${shot}-${phase === 'bang' ? 'b' : 'n'}`}
          className={bang ? 'rr-recoil' : phase === 'turn' && hold > 0 ? 'rr-tremble' : 'rr-idle'}
          style={
            {
              width: 'min(88%, 340px)',
              position: 'relative',
              ['--a' as string]: 1 + hold * 5,
            } as CSSProperties
          }
        >
          <Revolver hammer={phase === 'firing' ? 0 : hold} drum={drum} />
          {phase === 'safe' && (
            <>
              <div key={`puff-${shot}`} className="rr-puff" style={{ left: '94%', top: '24%' }} />
              <div key={`click-${shot}`} className="rr-pop" style={{ ...bubble, left: '62%', top: '-18%' }}>
                {t.click}
              </div>
            </>
          )}
          {bang && (
            <div key={`burst-${shot}`} className="rr-burst" style={{ left: '88%', top: '33%' }}>
              <Burst />
              <span style={burstText}>{t.bang}</span>
            </div>
          )}
        </div>
        {phase === 'reloading' && (
          <div style={{ position: 'absolute', bottom: 4, display: 'flex', gap: 6 }}>
            {Array.from({ length: bullets }, (_, i) => (
              <div key={i} className="rr-drop" style={{ animationDelay: `${i * 0.18}s` }}>
                <Bullet />
              </div>
            ))}
          </div>
        )}
      </div>

      {phase !== 'bang' && (
        <OddsMeter
          label={
            phase === 'reloading' || phase === 'spinning'
              ? t.spinning
              : mods.blind
                ? t.oddsHidden
                : o.chance >= 1
                  ? t.certain
                  : t.odds(o.bullets, o.chambers)
          }
          chance={mods.blind || phase === 'reloading' || phase === 'spinning' ? null : o.chance}
        />
      )}

      {(phase === 'turn' || phase === 'firing' || phase === 'spinning' || phase === 'reloading') && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          {!mods.noSpin && (
            <button
              type="button"
              onClick={doSpin}
              disabled={phase !== 'turn' || !canSpin}
              style={{
                ...btn(canSpin ? SUN : '#e9e4f2', canSpin ? INK : SOFT),
                flex: '0 0 34%',
                fontSize: 15,
                padding: '8px 6px',
                boxShadow: canSpin ? `0 4px 0 ${INK}` : 'none',
              }}
            >
              🔄 {t.spin}
              <div style={{ fontSize: 11, fontFamily: 'Kanit, sans-serif' }}>
                {canSpin ? t.spinLeft : t.spinUsed}
              </div>
            </button>
          )}
          <button
            type="button"
            disabled={phase !== 'turn'}
            onPointerDown={(e) => {
              e.preventDefault();
              pressTrigger();
            }}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              ...btn(phase === 'turn' ? PINK : '#e9e4f2', phase === 'turn' ? '#fff' : SOFT),
              flex: 1,
              position: 'relative',
              overflow: 'hidden',
              touchAction: 'none',
              fontSize: 22,
              padding: '16px 10px',
              WebkitUserSelect: 'none',
            }}
          >
            <span
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${hold * 100}%`,
                background: 'rgba(35, 25, 66, 0.35)',
              }}
            />
            <span style={{ position: 'relative' }}>
              {extra > 0 && phase === 'turn' ? `🔥 ×${extra + 1} · ` : ''}
              {hold > 0 ? t.holdMore : t.hold}
            </span>
          </button>
        </div>
      )}

      {phase === 'safe' && (
        <div className="rr-up" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ textAlign: 'center', fontFamily: DISPLAY, fontSize: 20, color: GREEN }}>
            😮‍💨 {t.safe(me.name)}
            {extra > 0 && <span style={{ color: PINK }}> +{DARE_POINTS}</span>}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={again}
              style={{ ...btn(SUN), flex: '0 0 40%', fontSize: 16, padding: '12px 6px' }}
            >
              🔥 {t.again}
            </button>
            <button
              type="button"
              onClick={passOn}
              style={{
                ...btn(GREEN, '#fff'),
                flex: 1,
                fontSize: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                whiteSpace: 'nowrap',
              }}
            >
              {t.passTo} <Avatar id={nextUp.avatarId} color={nextUp.color.hex} size={28} /> {nextUp.name}
            </button>
          </div>
        </div>
      )}

      {bang && victim !== null && (
        <div
          className="rr-up"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="rr-dizzy" style={{ position: 'relative' }}>
              <Avatar id={ctx.players[victim]!.avatarId} color={ctx.players[victim]!.color.hex} size={52} />
              <span className="rr-stars">💫</span>
            </div>
            <Title size={22}>{t.out(ctx.players[victim]!.name)}</Title>
          </div>
          {dare !== null && (
            <div
              style={{
                background: '#fff',
                border: `3px dashed ${PINK}`,
                borderRadius: 16,
                padding: '6px 14px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 12, color: PINK }}>{t.dare}</div>
              <div style={{ fontFamily: DISPLAY, fontSize: 17 }}>{DARES[dare]![ctx.locale]}</div>
            </div>
          )}
          {winner !== null ? (
            <div className="rr-pop" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 28 }}>🏆</span>
              <Avatar id={ctx.players[winner]!.avatarId} color={ctx.players[winner]!.color.hex} size={34} />
              <span style={{ fontFamily: DISPLAY, fontSize: 18 }}>
                {t.winner(ctx.players[winner]!.name)}{' '}
                <b style={{ color: GREEN, whiteSpace: 'nowrap' }}>{t.winPoints}</b>
              </span>
            </div>
          ) : (
            <div style={{ color: SOFT }}>{t.left(aliveCount(alive))}</div>
          )}
          <ScoreStrip players={ctx.players} totals={totals} />
          <button type="button" onClick={afterBang} style={{ ...btn(PINK, '#fff'), minWidth: 200 }}>
            {winner === null ? `🔫 ${t.reload}` : round >= rounds ? t.finish : t.nextRound}
          </button>
        </div>
      )}
    </div>
  );
}

function OddsMeter({ label, chance }: { label: string; chance: number | null }) {
  const k = chance ?? 0;
  const color = k >= 0.5 ? '#e5383b' : k >= 0.25 ? '#ff8c42' : GREEN;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ textAlign: 'center', fontFamily: DISPLAY, fontSize: 17 }}>🎯 {label}</div>
      <div
        style={{
          height: 14,
          borderRadius: 8,
          border: `2px solid ${INK}`,
          background: '#fff',
          overflow: 'hidden',
        }}
      >
        <div
          className={chance === null ? 'rr-unknown' : undefined}
          style={{
            height: '100%',
            width: chance === null ? '100%' : `${k * 100}%`,
            background: chance === null ? undefined : color,
            transition: 'width 400ms cubic-bezier(0.34, 1.56, 0.64, 1), background 300ms',
          }}
        />
      </div>
    </div>
  );
}

const S = {
  stroke: INK,
  strokeWidth: 3.5,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
};
const GRIP_PANEL = 'M86 84 Q74 108 68 134 Q66 146 76 150 L90 152 Q98 150 100 140 Q103 118 112 102 Z';
/** Distance between two cylinder flutes, i.e. one chamber of turn. */
const FLUTE = 18;

/**
 * A cartoon revolver, side on: wooden grip with checkering, steel frame, fluted
 * cylinder that rolls as it turns, hammer that cocks and a trigger that pulls back.
 */
function Revolver({ hammer, drum }: { hammer: number; drum: number }) {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const period = FLUTE * CHAMBERS;
  return (
    <svg
      viewBox="0 0 300 180"
      style={{ width: '100%', display: 'block', overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id('steel')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4e8f0" />
          <stop offset="0.45" stopColor="#b3bccb" />
          <stop offset="1" stopColor="#7d879b" />
        </linearGradient>
        <linearGradient id={id('dark')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a7b0c0" />
          <stop offset="1" stopColor="#5f687b" />
        </linearGradient>
        <linearGradient id={id('drum')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d97aa" />
          <stop offset="0.3" stopColor="#e9edf3" />
          <stop offset="0.6" stopColor="#b9c2d0" />
          <stop offset="1" stopColor="#6d7689" />
        </linearGradient>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d98a4a" />
          <stop offset="0.6" stopColor="#b8662c" />
          <stop offset="1" stopColor="#8e4a1d" />
        </linearGradient>
        <clipPath id={id('drumClip')}>
          <rect x="112" y="50" width="52" height="54" rx="9" />
        </clipPath>
        <clipPath id={id('panel')}>
          <path d={GRIP_PANEL} />
        </clipPath>
      </defs>
      <ellipse cx="160" cy="170" rx="110" ry="6" fill="rgba(35,25,66,0.12)" />
      <g {...S}>
        {/* Grip with a steel butt cap and a checkered panel */}
        <path
          d="M82 66 Q62 98 52 136 Q47 158 62 166 L94 170 Q110 170 112 154 Q115 128 126 106 L104 98 Z"
          fill={url('wood')}
        />
        <path
          d="M52 150 Q48 164 62 167 L94 171 Q108 171 111 160 Q96 162 52 150 Z"
          fill={url('dark')}
          strokeWidth={2.5}
        />
        <path d={GRIP_PANEL} fill="#a85a26" strokeWidth={2.5} />
        <g clipPath={`url(#${id('panel')})`} stroke="#7d3f15" strokeWidth={1.6} opacity={0.7}>
          {[64, 76, 88, 100, 112, 124].map((y) => (
            <path key={y} d={`M60 ${y} L120 ${y + 60} M120 ${y} L60 ${y + 60}`} />
          ))}
        </g>
        <circle cx="92" cy="120" r="3.5" fill="#e4e8f0" strokeWidth={2} />
        <path d="M62 140 Q62 124 70 106" fill="none" stroke="#f0b27a" strokeWidth={3} opacity={0.8} />
        {/* Trigger guard and trigger (pulls back while cocking) */}
        <path d="M122 106 Q116 142 142 142 Q162 142 162 106" fill="none" strokeWidth={8} />
        <path d="M122 106 Q116 142 142 142 Q162 142 162 106" fill="none" stroke="#a7b0c0" strokeWidth={3} />
        <path
          d="M140 106 Q132 118 138 130"
          fill="none"
          strokeWidth={5}
          style={{ transform: `translateX(${-hammer * 6}px)` }}
        />
        {/* Hammer: rotates back on its pin */}
        <g style={{ transformOrigin: '98px 62px', transform: `rotate(${-hammer * 38}deg)` }}>
          <path d="M90 64 L80 42 Q74 30 82 24 L96 22 Q106 24 102 32 L98 36 L104 60 Z" fill={url('dark')} />
          <path d="M82 28 L96 26 M81 32 L97 30 M82 36 L98 34" strokeWidth={1.6} />
        </g>
        {/* Frame */}
        <path d="M80 64 L102 46 L170 44 L172 104 L156 110 L118 110 Q104 110 98 100 Z" fill={url('steel')} />
        <path d="M104 52 L166 50" stroke="#fff" strokeWidth={2.5} opacity={0.8} />
        <circle cx="104" cy="88" r="3" fill="#e4e8f0" strokeWidth={2} />
        <circle cx="160" cy="96" r="2.6" fill="#e4e8f0" strokeWidth={2} />
        {/* Barrel: top rib, front sight, ejector housing, muzzle */}
        <rect x="168" y="44" width="112" height="9" rx="3" fill={url('dark')} />
        <path d="M266 44 L270 33 L278 33 L278 44 Z" fill={url('dark')} />
        <rect x="168" y="51" width="112" height="21" rx="3" fill={url('steel')} />
        <path d="M174 57 L274 57" stroke="#fff" strokeWidth={3} opacity={0.85} />
        <path d="M168 72 L240 72 Q246 72 246 78 L246 82 Q246 87 240 87 L168 87 Z" fill={url('dark')} />
        <rect x="276" y="47" width="10" height="28" rx="3" fill={url('steel')} />
        <circle cx="246" cy="79.5" r="4" fill={url('steel')} strokeWidth={2.5} />
        <rect x="163" y="54" width="7" height="46" rx="2" fill="#4b5263" strokeWidth={2} />
        {/* Cylinder: the flutes roll past as it turns */}
        <rect x="112" y="50" width="52" height="54" rx="9" fill={url('drum')} />
        <g clipPath={`url(#${id('drumClip')})`} strokeWidth={2.5}>
          {Array.from({ length: CHAMBERS }, (_, k) => {
            const y = 50 + (((((k + drum) * FLUTE) % period) + period) % period) - FLUTE;
            return <rect key={k} x="122" y={y} width="32" height="10" rx="5" fill="#5d6578" />;
          })}
        </g>
        <rect x="112" y="50" width="52" height="54" rx="9" fill="none" />
        <path d="M118 54 L118 100 M158 54 L158 100" strokeWidth={2} opacity={0.5} />
      </g>
    </svg>
  );
}

function Burst() {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const r = i % 2 ? 26 : 50;
    const a = (i * Math.PI) / 12;
    return `${60 + Math.cos(a) * r},${60 + Math.sin(a) * r}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 120 120" width="128" height="128" aria-hidden="true">
      <polygon points={pts} fill={SUN} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <circle cx="60" cy="60" r="20" fill="#ff8c42" />
    </svg>
  );
}

function Bullet() {
  return (
    <svg viewBox="0 0 16 34" width="16" height="34" aria-hidden="true">
      <path d="M3 14 Q8 0 13 14 Z" fill="#c9a227" stroke={INK} strokeWidth={2} />
      <rect x="3" y="14" width="10" height="17" rx="1.5" fill="#e0b23a" stroke={INK} strokeWidth={2} />
    </svg>
  );
}

const banner: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
};

const bubble: CSSProperties = {
  position: 'absolute',
  background: '#fff',
  border: `3px solid ${INK}`,
  borderRadius: 16,
  padding: '4px 14px',
  fontFamily: DISPLAY,
  fontSize: 26,
  boxShadow: `0 3px 0 ${INK}`,
  whiteSpace: 'nowrap',
};

const burstText: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  fontFamily: DISPLAY,
  fontSize: 30,
  fontWeight: 700,
  color: PINK,
  WebkitTextStroke: `1.5px ${INK}`,
  transform: 'rotate(-10deg)',
};

/**
 * Animations are part of the game (they show what happened), so this game's root is
 * marked data-full-motion and kept out of the global reduced-motion rule.
 */
const CSS = `
.rr-idle { animation: rr-idle 2.6s ease-in-out infinite; }
@keyframes rr-idle { 0%,100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-6px) rotate(1deg); } }
.rr-tremble { animation: rr-tremble 90ms linear infinite; }
@keyframes rr-tremble {
  0% { transform: translate(0, 0) rotate(0); }
  25% { transform: translate(calc(var(--a) * 1px), calc(var(--a) * -0.6px)) rotate(calc(var(--a) * 0.25deg)); }
  50% { transform: translate(calc(var(--a) * -0.8px), calc(var(--a) * 0.5px)) rotate(0); }
  75% { transform: translate(calc(var(--a) * 0.6px), calc(var(--a) * 0.8px)) rotate(calc(var(--a) * -0.25deg)); }
  100% { transform: translate(0, 0) rotate(0); }
}
.rr-recoil { animation: rr-recoil 700ms cubic-bezier(0.2, 0.9, 0.3, 1) both; transform-origin: 30% 80%; }
@keyframes rr-recoil {
  0% { transform: rotate(0) translateX(0); }
  12% { transform: rotate(-24deg) translateX(-22px); }
  45% { transform: rotate(4deg) translateX(4px); }
  100% { transform: rotate(0) translateX(0); }
}
.rr-shake { animation: rr-shake 500ms ease-out both; }
@keyframes rr-shake {
  0%,100% { transform: translate(0, 0); }
  10% { transform: translate(-12px, 6px); } 20% { transform: translate(10px, -8px); }
  30% { transform: translate(-8px, -4px); } 45% { transform: translate(6px, 5px); }
  60% { transform: translate(-4px, 2px); } 80% { transform: translate(2px, -1px); }
}
.rr-flash { position: absolute; inset: 0; z-index: 5; background: #fff; pointer-events: none; animation: rr-flash 450ms ease-out both; }
@keyframes rr-flash { 0% { opacity: 1; } 100% { opacity: 0; } }
.rr-burst { position: absolute; transform: translate(-50%, -50%); animation: rr-burst 600ms cubic-bezier(0.34, 1.56, 0.64, 1) both; pointer-events: none; }
@keyframes rr-burst { 0% { transform: translate(-50%, -50%) scale(0) rotate(-40deg); } 100% { transform: translate(-50%, -50%) scale(1) rotate(0); } }
.rr-pop { animation: rr-pop 380ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
@keyframes rr-pop { 0% { opacity: 0; transform: scale(0.3) rotate(-12deg); } 100% { opacity: 1; transform: scale(1) rotate(0); } }
.rr-puff { position: absolute; width: 22px; height: 22px; border-radius: 50%; background: #d9d4e4;
  box-shadow: 14px -6px 0 -2px #e6e1ef, 6px -18px 0 -4px #eeeaf5; animation: rr-puff 900ms ease-out both; }
@keyframes rr-puff { 0% { opacity: 0.9; transform: scale(0.4); } 100% { opacity: 0; transform: translate(14px, -30px) scale(1.6); } }
.rr-up { animation: rr-up 320ms ease-out both; }
@keyframes rr-up { 0% { opacity: 0; transform: translateY(16px); } 100% { opacity: 1; transform: none; } }
.rr-slide { animation: rr-slide 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
@keyframes rr-slide { 0% { opacity: 0; transform: translateX(60px); } 100% { opacity: 1; transform: none; } }
.rr-bob { animation: rr-bob 1s ease-in-out infinite; }
@keyframes rr-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
.rr-ko { animation: rr-ko 900ms ease-in both; }
@keyframes rr-ko { 0% { transform: none; } 30% { transform: translateY(-14px) rotate(-30deg); } 100% { transform: translateY(4px) rotate(200deg) scale(0.8); filter: grayscale(1); opacity: 0.5; } }
.rr-dizzy { animation: rr-dizzy 1.2s ease-in-out infinite; }
@keyframes rr-dizzy { 0%,100% { transform: rotate(-12deg); } 50% { transform: rotate(12deg); } }
.rr-stars { position: absolute; left: 50%; top: -14px; font-size: 22px; animation: rr-orbit 1s linear infinite; }
@keyframes rr-orbit { 0% { transform: translateX(-50%) rotate(0); } 100% { transform: translateX(-50%) rotate(360deg); } }
.rr-drop { animation: rr-drop 700ms cubic-bezier(0.5, 0, 0.75, 0) both; }
@keyframes rr-drop { 0% { opacity: 0; transform: translateY(-120px) rotate(-90deg); } 70% { opacity: 1; } 100% { opacity: 0; transform: translateY(-40px) rotate(0); } }
.rr-unknown { background: repeating-linear-gradient(45deg, #e9e4f2 0 8px, #d6cfe6 8px 16px); animation: rr-stripes 800ms linear infinite; background-size: 22.6px 22.6px; }
@keyframes rr-stripes { 0% { background-position: 0 0; } 100% { background-position: 22.6px 0; } }
`;
