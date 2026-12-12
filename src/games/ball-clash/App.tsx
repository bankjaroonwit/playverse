import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameAppProps } from '../_shared/react';
import { useLatest } from '../_shared/hooks';
import { BALLS, type BallId } from './balls';
import {
  CPU,
  SERIES_TO,
  bracketResult,
  draftOptions,
  newBracket,
  nextMatch,
  recordWin,
  type Bracket,
} from './bracket';
import { ArenaView, SIDE_COLORS, toArena } from './render';
import { ARENA, Battle, CHEER_COOLDOWN, SUDDEN_S, type BattleEvent } from './sim';

const T = {
  th: {
    round: (n: number) => `รอบที่ ${n}`,
    series: (a: number, b: number) => `ชนะก่อน ${SERIES_TO} · ${a} – ${b}`,
    pick: (name: string) => `${name} เลือกลูกบอล`,
    cpuPicking: 'คอมกำลังเลือก…',
    cpu: 'คอม',
    hp: 'HP',
    vs: 'VS',
    cheer: 'แตะฝั่งตัวเองเพื่อดันลูก',
    hotIn: (s: number) => `🔥 สนามร้อนใน ${s}`,
    hot: '🔥 สนามร้อน! เสียเลือดทุกวินาที',
    wins: (name: string) => `${name} ชนะ!`,
    next: 'ต่อไป',
    champion: (name: string) => `👑 ${name} แชมป์!`,
    results: 'ดูอันดับ',
    bye: (name: string) => `${name} ได้ผ่านรอบนี้ไปเลย (บาย)`,
    upNext: (a: string, b: string) => `คู่ต่อไป: ${a} ปะทะ ${b}`,
    callUp: (foe: string, bottom: boolean) => `ไฟต์ต่อไปเจอ ${foe} · คุณอยู่ฝั่ง${bottom ? 'ล่าง' : 'บน'}ของจอ`,
  },
  en: {
    round: (n: number) => `Round ${n}`,
    series: (a: number, b: number) => `First to ${SERIES_TO} · ${a} – ${b}`,
    pick: (name: string) => `${name}, pick your ball`,
    cpuPicking: 'Computer is picking…',
    cpu: 'CPU',
    hp: 'HP',
    vs: 'VS',
    cheer: 'Tap your half to push your ball',
    hotIn: (s: number) => `🔥 Arena heats up in ${s}`,
    hot: '🔥 Hot arena! Losing HP every second',
    wins: (name: string) => `${name} wins!`,
    next: 'Next',
    champion: (name: string) => `👑 ${name} is the champion!`,
    results: 'See rankings',
    bye: (name: string) => `${name} gets a bye this round`,
    upNext: (a: string, b: string) => `Up next: ${a} vs ${b}`,
    callUp: (foe: string, bottom: boolean) =>
      `Next fight: against ${foe} · you take the ${bottom ? 'bottom' : 'top'} half`,
  },
} as const;

const INK = '#1f1a3a';
const VS_MS = 1900;
const KO_DELAY_MS = 1400;
const CPU_PICK_MS = 900;

const CSS = `
@keyframes bc-pop { 0% { transform: scale(.6); opacity: 0 } 70% { transform: scale(1.07); opacity: 1 } 100% { transform: none } }
@keyframes bc-in-l { 0% { transform: translateX(-120%) rotate(-200deg) } 70% { transform: translateX(8%) rotate(10deg) } 100% { transform: none } }
@keyframes bc-in-r { 0% { transform: translateX(120%) rotate(200deg) } 70% { transform: translateX(-8%) rotate(-10deg) } 100% { transform: none } }
@keyframes bc-vs { 0%, 35% { transform: scale(0) rotate(-20deg) } 60% { transform: scale(1.4) rotate(6deg) } 100% { transform: scale(1) } }
@keyframes bc-float { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
@keyframes bc-glow { 0%, 100% { box-shadow: 0 0 0 0 #ffd23f00 } 50% { box-shadow: 0 0 22px 4px #ffd23f88 } }
.bc-card { transition: transform .12s ease; -webkit-tap-highlight-color: transparent; }
.bc-card:active { transform: scale(.96); }
`;

type Stage =
  | { kind: 'callup'; match: [string, string]; prev: string[] }
  | {
      kind: 'draft';
      match: [string, string];
      options: [BallId[], BallId[]];
      picks: [BallId | null, BallId | null];
    }
  | { kind: 'vs'; match: [string, string]; picks: [BallId, BallId] }
  | { kind: 'fight'; match: [string, string]; picks: [BallId, BallId] }
  | { kind: 'ko'; match: [string, string]; picks: [BallId, BallId]; winner: 0 | 1 }
  | { kind: 'done'; champion: string };

export function BallClash({ ctx, life }: GameAppProps) {
  const t = T[ctx.locale];
  const running = life.phase === 'running';

  const [bracket, setBracket] = useState<Bracket>(() =>
    newBracket(
      ctx.rng,
      ctx.players.map((p) => p.id),
    ),
  );
  const [stage, setStage] = useState<Stage>(() => openMatch(nextMatch(bracket)!, bracket));
  const [fights, setFights] = useState(0);
  const [, setTick] = useState(0);
  const battle = useRef<Battle | null>(null);
  const view = useRef<ArenaView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const koScheduled = useRef(false);
  const lastSound = useRef(0);

  /** Knockouts call the next pair to the screen first; series go straight to the draft. */
  function openMatch(match: [string, string], b: Bracket, prev: string[] = []): Stage {
    return b.kind === 'knockout' ? { kind: 'callup', match, prev } : draftFor(match);
  }

  function draftFor(match: [string, string]): Stage {
    const a = draftOptions(ctx.rng);
    return { kind: 'draft', match, options: [a, draftOptions(ctx.rng)], picks: [null, null] };
  }

  const nameOf = (id: string) => (id === CPU ? t.cpu : (ctx.players.find((p) => p.id === id)?.name ?? '?'));
  const colorOf = (id: string, side: 0 | 1) =>
    id === CPU ? '#8a8fa8' : (ctx.players.find((p) => p.id === id)?.color.hex ?? SIDE_COLORS[side]);

  // --- call the next pair to the screen (knockout) ---
  const started = life.phase !== 'ready';
  useEffect(() => {
    if (stage.kind !== 'callup' || !started) return;
    let alive = true;
    // Call whoever is joining (both at the very first fight), telling each which half is theirs.
    const joining = ([0, 1] as const).filter((side) => !stage.prev.includes(stage.match[side]));
    const calls = joining.length ? joining : ([0] as const);
    void (async () => {
      for (const side of calls) {
        const foe = stage.match[side === 0 ? 1 : 0];
        await ctx.turns.handoff(stage.match[side], { message: t.callUp(nameOf(foe), side === 0) });
        if (!alive) return;
      }
      setStage(draftFor(stage.match));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per call-up
  }, [stage, started]);

  // --- draft ---
  const pick = (side: 0 | 1, ball: BallId) => {
    if (stage.kind !== 'draft' || stage.picks[side] || !running) return;
    const picks: [BallId | null, BallId | null] = [...stage.picks];
    picks[side] = ball;
    ctx.audio.play('click');
    ctx.haptics.vibrate('light');
    if (picks[0] && picks[1]) {
      setStage({ kind: 'vs', match: stage.match, picks: [picks[0], picks[1]] });
    } else setStage({ ...stage, picks });
  };
  const pickRef = useLatest(pick);
  const draftSide: 0 | 1 | null = stage.kind === 'draft' ? (stage.picks[0] ? 1 : 0) : null;

  // The computer picks on its own after a short "thinking" pause.
  useEffect(() => {
    if (!running || stage.kind !== 'draft' || draftSide === null) return;
    if (stage.match[draftSide] !== CPU) return;
    return ctx.timer.after(CPU_PICK_MS, () =>
      pickRef.current(draftSide, ctx.rng.pick(stage.options[draftSide])),
    );
  }, [running, stage, draftSide, ctx, pickRef]);

  // --- vs intro → fight ---
  useEffect(() => {
    if (!running || stage.kind !== 'vs') return;
    return ctx.timer.after(VS_MS, () => {
      battle.current = new Battle(stage.picks[0], stage.picks[1], ctx.rng);
      view.current = new ArenaView();
      koScheduled.current = false;
      ctx.audio.play('go');
      setStage({ kind: 'fight', match: stage.match, picks: stage.picks });
    });
  }, [running, stage, ctx]);

  const sounds = (events: readonly BattleEvent[]) => {
    const now = ctx.timer.now();
    for (const e of events) {
      if (e.kind === 'explode' || e.kind === 'shockwave' || e.kind === 'crit' || e.kind === 'shell-break') {
        ctx.audio.play('bang');
        ctx.haptics.vibrate('medium');
      } else if (e.kind === 'ko') ctx.audio.play('win');
      else if (e.kind === 'sudden') ctx.audio.play('countdown');
      else if (
        (e.kind === 'bump' || e.kind === 'yank' || e.kind === 'freeze') &&
        now - lastSound.current > 90
      ) {
        lastSound.current = now;
        ctx.audio.play(e.kind === 'bump' ? 'tap' : 'click');
      }
    }
  };
  const soundsRef = useLatest(sounds);

  // --- the fight: physics, effects and drawing every frame ---
  useEffect(() => {
    if (!running || stage.kind !== 'fight') return;
    const solo = stage.match.includes(CPU);
    let cpuCheerIn = 1.5;
    return ctx.onFrame((dt) => {
      const b = battle.current;
      const v = view.current;
      if (!b || !v) return;
      if (solo && !b.over) {
        cpuCheerIn -= dt / 1000;
        if (cpuCheerIn <= 0) {
          const cpuSide = stage.match[0] === CPU ? 0 : 1;
          const foe = b.f[cpuSide === 0 ? 1 : 0];
          b.cheer(cpuSide, foe.x + ctx.rng.range(-15, 15), foe.y + ctx.rng.range(-15, 15));
          cpuCheerIn = ctx.rng.range(1.4, 3);
        }
      }
      b.update(dt);
      const events = b.drain();
      v.feed(events, b);
      soundsRef.current(events);
      v.update(dt, b);
      const canvas = canvasRef.current;
      const g = canvas?.getContext('2d');
      if (canvas && g) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
        if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        v.draw(g, w, h, b);
      }
      setTick((n) => n + 1);
      if (b.over && !koScheduled.current) {
        koScheduled.current = true;
        const winner = b.winner!;
        ctx.timer.after(KO_DELAY_MS, () =>
          setStage({ kind: 'ko', match: stage.match, picks: stage.picks, winner }),
        );
      }
    });
  }, [running, stage, ctx, soundsRef]);

  const onArenaDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = battle.current;
    if (!running || stage.kind !== 'fight' || !b) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const p = toArena(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    const side: 0 | 1 = p.y > ARENA.H / 2 ? 0 : 1;
    if (stage.match[side] === CPU) return;
    if (b.cheer(side, p.x, p.y)) ctx.haptics.vibrate('light');
  };

  const advance = () => {
    if (stage.kind !== 'ko') return;
    const winnerId = stage.match[stage.winner];
    const loserId = stage.match[stage.winner === 0 ? 1 : 0];
    const next = recordWin(ctx.rng, bracket, winnerId, loserId);
    setBracket(next);
    setFights(fights + 1);
    const m = nextMatch(next);
    ctx.audio.play('click');
    setStage(m ? openMatch(m, next, stage.match) : { kind: 'done', champion: next.champion! });
  };

  const finish = () => ctx.finish(bracketResult(bracket, { fights }));

  // ---------- rendering ----------
  const header =
    bracket.kind === 'series'
      ? t.series(bracket.wins[bracket.alive[0]!] ?? 0, bracket.wins[bracket.alive[1]!] ?? 0)
      : t.round(bracket.round);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        padding: '48px 10px 10px',
        boxSizing: 'border-box',
        background: 'radial-gradient(120% 70% at 50% 0%, #2b2f6b 0%, #14163a 70%)',
        color: '#fff',
        fontFamily: 'Kanit, sans-serif',
        overflow: 'hidden',
      }}
    >
      <style>{CSS}</style>

      {stage.kind === 'callup' && (
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div style={{ opacity: 0.7, fontSize: 14 }}>{header}</div>
            <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 24 }}>
              {t.upNext(nameOf(stage.match[0]), nameOf(stage.match[1]))}
            </div>
          </div>
        </div>
      )}

      {stage.kind === 'draft' && draftSide !== null && (
        <Draft
          header={header}
          title={stage.match[draftSide] === CPU ? t.cpuPicking : t.pick(nameOf(stage.match[draftSide]))}
          color={colorOf(stage.match[draftSide], draftSide)}
          options={stage.options[draftSide]}
          locale={ctx.locale}
          disabled={stage.match[draftSide] === CPU}
          onPick={(b) => pick(draftSide, b)}
          bye={bracket.kind === 'knockout' && bracket.bye ? t.bye(nameOf(bracket.bye)) : null}
          already={
            stage.picks[0] ? (
              <span>
                {nameOf(stage.match[0])}: {BALLS[stage.picks[0]].emoji}{' '}
                {BALLS[stage.picks[0]].name[ctx.locale]}
              </span>
            ) : null
          }
        />
      )}

      {stage.kind === 'vs' && (
        <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
          <div style={{ display: 'grid', gap: 14, justifyItems: 'center', width: '100%' }}>
            <div style={{ opacity: 0.7, fontSize: 14 }}>{header}</div>
            <VsBall
              id={stage.picks[1]}
              name={nameOf(stage.match[1])}
              color={colorOf(stage.match[1], 1)}
              locale={ctx.locale}
              anim="bc-in-r"
            />
            <div
              style={{
                fontFamily: 'Mitr, Kanit, sans-serif',
                fontSize: 54,
                color: '#ffd23f',
                textShadow: `0 4px 0 ${INK}, 0 0 24px #ffd23f99`,
                animation: 'bc-vs .9s ease-out both',
              }}
            >
              {t.vs}
            </div>
            <VsBall
              id={stage.picks[0]}
              name={nameOf(stage.match[0])}
              color={colorOf(stage.match[0], 0)}
              locale={ctx.locale}
              anim="bc-in-l"
            />
          </div>
        </div>
      )}

      {(stage.kind === 'fight' || stage.kind === 'ko') && battle.current && (
        <>
          <FighterBar
            name={nameOf(stage.match[1])}
            color={colorOf(stage.match[1], 1)}
            ball={stage.picks[1]}
            hp={battle.current.f[1].hp}
            ready={battle.current.t >= battle.current.f[1].cheerReadyAt}
            cpu={stage.match[1] === CPU}
          />
          <div style={{ flex: 1, minHeight: 0, position: 'relative', margin: '6px 0' }}>
            <canvas
              ref={canvasRef}
              onPointerDown={onArenaDown}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
            />
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                transform: 'translateY(-50%)',
                textAlign: 'center',
                pointerEvents: 'none',
                fontSize: 12,
                opacity: 0.85,
                textShadow: '0 1px 3px #000',
              }}
            >
              {battle.current.t >= SUDDEN_S
                ? t.hot
                : SUDDEN_S - battle.current.t < 10
                  ? t.hotIn(Math.ceil(SUDDEN_S - battle.current.t))
                  : battle.current.t < 4
                    ? t.cheer
                    : ''}
            </div>
            {stage.kind === 'ko' && (
              <div
                onClick={advance}
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(10,8,30,0.55)',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    background: '#fff',
                    color: INK,
                    borderRadius: 24,
                    border: `3px solid ${INK}`,
                    boxShadow: `0 6px 0 ${INK}`,
                    padding: '16px 26px',
                    textAlign: 'center',
                    animation: 'bc-pop .45s cubic-bezier(.3,1.5,.5,1) both',
                    minWidth: 220,
                  }}
                >
                  <div
                    style={{ fontSize: 56, lineHeight: 1, animation: 'bc-float 1.2s ease-in-out infinite' }}
                  >
                    {BALLS[stage.picks[stage.winner]].emoji}
                  </div>
                  <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 26, marginTop: 6 }}>
                    {t.wins(nameOf(stage.match[stage.winner]))}
                  </div>
                  <div style={{ fontSize: 14, opacity: 0.7 }}>
                    {BALLS[stage.picks[stage.winner]].name[ctx.locale]} ·{' '}
                    {Math.ceil(battle.current.f[stage.winner].hp)} {t.hp}
                  </div>
                  <button
                    className="bc-card"
                    style={{
                      marginTop: 12,
                      padding: '10px 28px',
                      borderRadius: 16,
                      border: `2.5px solid ${INK}`,
                      background: 'linear-gradient(135deg, #ff6fa5, #7c5cff)',
                      color: '#fff',
                      fontFamily: 'Mitr, Kanit, sans-serif',
                      fontSize: 18,
                      boxShadow: `0 4px 0 ${INK}`,
                      cursor: 'pointer',
                    }}
                  >
                    {t.next} ›
                  </button>
                </div>
              </div>
            )}
          </div>
          <FighterBar
            name={nameOf(stage.match[0])}
            color={colorOf(stage.match[0], 0)}
            ball={stage.picks[0]}
            hp={battle.current.f[0].hp}
            ready={battle.current.t >= battle.current.f[0].cheerReadyAt}
            cpu={stage.match[0] === CPU}
          />
        </>
      )}

      {stage.kind === 'done' && (
        <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
          <div
            style={{
              background: '#fff',
              color: INK,
              borderRadius: 26,
              border: `3px solid ${INK}`,
              boxShadow: `0 6px 0 ${INK}`,
              padding: '22px 28px',
              textAlign: 'center',
              animation: 'bc-pop .5s cubic-bezier(.3,1.5,.5,1) both, bc-glow 1.6s ease-in-out infinite .5s',
            }}
          >
            <div style={{ fontSize: 60, lineHeight: 1 }}>🏆</div>
            <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 26, marginTop: 8 }}>
              {t.champion(nameOf(stage.champion))}
            </div>
            <button
              className="bc-card"
              onClick={finish}
              style={{
                marginTop: 14,
                padding: '10px 28px',
                borderRadius: 16,
                border: `2.5px solid ${INK}`,
                background: 'linear-gradient(135deg, #ffd23f, #ff9a5c)',
                color: INK,
                fontFamily: 'Mitr, Kanit, sans-serif',
                fontSize: 18,
                boxShadow: `0 4px 0 ${INK}`,
                cursor: 'pointer',
              }}
            >
              {t.results} ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Draft({
  header,
  title,
  color,
  options,
  locale,
  disabled,
  onPick,
  bye,
  already,
}: {
  header: string;
  title: string;
  color: string;
  options: BallId[];
  locale: 'th' | 'en';
  disabled: boolean;
  onPick(b: BallId): void;
  bye: string | null;
  already: ReactNode;
}) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 13, opacity: 0.7 }}>{header}</div>
        <div
          key={title}
          style={{
            fontFamily: 'Mitr, Kanit, sans-serif',
            fontSize: 'clamp(20px, 6vw, 26px)',
            color,
            textShadow: '0 2px 0 #0008',
            animation: 'bc-pop .4s ease-out both',
          }}
        >
          {title}
        </div>
        {already && <div style={{ fontSize: 13, opacity: 0.75 }}>{already}</div>}
        {bye && <div style={{ fontSize: 12, opacity: 0.6 }}>{bye}</div>}
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateRows: 'repeat(3, 1fr)',
          gap: 10,
          maxWidth: 460,
          width: '100%',
          margin: '0 auto',
        }}
      >
        {options.map((id, i) => {
          const b = BALLS[id];
          return (
            <button
              key={`${title}-${id}`}
              className="bc-card"
              disabled={disabled}
              onClick={() => onPick(id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                borderRadius: 20,
                border: `3px solid ${INK}`,
                background: `linear-gradient(135deg, #ffffff 0%, #f3efff 60%, ${b.color}33 100%)`,
                boxShadow: `0 5px 0 ${INK}`,
                color: INK,
                textAlign: 'left',
                fontFamily: 'Kanit, sans-serif',
                cursor: disabled ? 'default' : 'pointer',
                animation: `bc-pop .4s cubic-bezier(.3,1.5,.5,1) ${i * 90}ms both`,
                minHeight: 0,
              }}
            >
              <span
                style={{
                  flexShrink: 0,
                  width: 'clamp(54px, 16vw, 72px)',
                  aspectRatio: '1',
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 'clamp(28px, 8vw, 38px)',
                  background: `radial-gradient(circle at 35% 30%, #fff8 0 15%, transparent 16%), ${b.color}`,
                  border: `3px solid ${INK}`,
                }}
              >
                {b.emoji}
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 19 }}>
                  {b.name[locale]}
                </span>
                <span style={{ display: 'block', fontSize: 13, lineHeight: 1.35, opacity: 0.8 }}>
                  {b.ability[locale]}
                </span>
                <span style={{ display: 'block', fontSize: 12, opacity: 0.6, marginTop: 2 }}>
                  ❤️ {b.hp} · ⚡ {Math.round(b.speed)} ·{' '}
                  {b.radius >= 10 ? '🐘' : b.radius <= 8.5 ? '🐁' : '⚖️'}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VsBall({
  id,
  name,
  color,
  locale,
  anim,
}: {
  id: BallId;
  name: string;
  color: string;
  locale: 'th' | 'en';
  anim: string;
}) {
  const b = BALLS[id];
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 4, animation: `${anim} .7s ease-out both` }}>
      <span
        style={{
          width: 96,
          height: 96,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 50,
          background: `radial-gradient(circle at 35% 30%, #fff8 0 15%, transparent 16%), ${b.color}`,
          border: `4px solid ${color}`,
          boxShadow: `0 0 24px ${color}88`,
        }}
      >
        {b.emoji}
      </span>
      <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 20, color }}>{name}</div>
      <div style={{ fontSize: 13, opacity: 0.75 }}>{b.name[locale]}</div>
    </div>
  );
}

function FighterBar({
  name,
  color,
  ball,
  hp,
  ready,
  cpu,
}: {
  name: string;
  color: string;
  ball: BallId;
  hp: number;
  ready: boolean;
  cpu: boolean;
}) {
  const b = BALLS[ball];
  const pct = Math.max(0, Math.min(1, hp / b.hp));
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 10px',
        borderRadius: 16,
        background: '#ffffff14',
        border: `2px solid ${color}`,
      }}
    >
      <span style={{ fontSize: 22 }}>{b.emoji}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <span
            style={{ fontFamily: 'Mitr, Kanit, sans-serif', color, whiteSpace: 'nowrap', overflow: 'hidden' }}
          >
            {name}
          </span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.max(0, Math.ceil(hp))}</span>
        </div>
        <div style={{ height: 8, borderRadius: 4, background: '#ffffff22', overflow: 'hidden' }}>
          <div
            style={{
              width: `${pct * 100}%`,
              height: '100%',
              borderRadius: 4,
              background: pct > 0.5 ? '#3ddc97' : pct > 0.25 ? '#ffd23f' : '#ff5470',
              transition: 'width .15s',
            }}
          />
        </div>
      </div>
      {!cpu && (
        <span
          title="cheer"
          style={{
            width: 22,
            height: 22,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            fontSize: 12,
            background: ready ? color : '#ffffff22',
            transition: `background ${CHEER_COOLDOWN / 3}s`,
          }}
        >
          👆
        </span>
      )}
    </div>
  );
}
