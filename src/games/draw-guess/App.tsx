import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
import { WORDS, type Word } from './content/words';
import { buildResult, guessPoints, totalTurns, wordChoices } from './logic';
import { DrawPad, ERASER } from './pad';
import { COLORS, TEXT } from './text';

type Stage =
  | { kind: 'handoff'; turn: number }
  | { kind: 'choose'; turn: number; options: [Word, Word] }
  | { kind: 'ready'; turn: number; word: Word }
  | { kind: 'draw'; turn: number; word: Word }
  | {
      kind: 'reveal';
      turn: number;
      word: Word;
      guesser: string | null;
      points: { guesser: number; drawer: number } | null;
    };

const REVEAL_MS = 3400;
const RECENT_KEY = 'draw-guess';
/** About 70% of the pack: enough to avoid repeats without ever running dry. */
const RECENT_CAP = 180;
const FADE_MS = 4000;
/** Brush widths as a fraction of the canvas width. */
const SIZES = [0.008, 0.016, 0.032, 0.06] as const;
const TINY = 0.006;
const INK = '#231942';

const btn: React.CSSProperties = {
  fontFamily: 'Mitr, Kanit, sans-serif',
  border: `3px solid ${INK}`,
  borderRadius: 18,
  background: '#fff',
  color: INK,
  padding: '10px 16px',
  fontSize: 18,
  boxShadow: `0 3px 0 ${INK}`,
  touchAction: 'manipulation',
};

const tool: React.CSSProperties = {
  ...btn,
  width: 36,
  height: 38,
  padding: 0,
  fontSize: 17,
  flexShrink: 0,
  display: 'grid',
  placeItems: 'center',
  borderRadius: 12,
  boxShadow: `0 2px 0 ${INK}`,
};

export function DrawGuess({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const rounds = Number(ctx.settings.rounds ?? '1');
  const limitMs = Number(ctx.settings.time ?? '60') * 1000;
  const total = totalTurns(n, rounds);
  const mods = {
    fading: ctx.modifiers.includes('fading'),
    tiny: ctx.modifiers.includes('tiny'),
    mono: ctx.modifiers.includes('mono'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [pad] = useState(() => new DrawPad(() => ctx.timer.now(), mods.fading ? FADE_MS : null));
  // Stable callback ref: an inline one would detach/re-attach the canvas on every render.
  const attachCanvas = useCallback((el: HTMLCanvasElement | null) => pad.attach(el), [pad]);
  const [stage, setStage] = useState<Stage>({ kind: 'handoff', turn: 0 });
  const [color, setColor] = useState(COLORS[0]!);
  const [size, setSize] = useState(1);
  const [picking, setPicking] = useState(false);
  const [peek, setPeek] = useState(false);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  // Words offered in recent games are skipped too (they come back once the pack runs low).
  const [used] = useState(() => new Set(loadRecent(RECENT_KEY)));
  const guessedCount = useRef(0);
  const drawStart = useRef(0);
  const revealedTurn = useRef(-1);

  const drawer = ctx.players[stage.turn % n]!;

  const reveal = (turn: number, word: Word, guesserId: string | null) => {
    if (revealedTurn.current === turn) return;
    revealedTurn.current = turn;
    setPicking(false);
    ctx.hud.setTimer(null);
    let points: { guesser: number; drawer: number } | null = null;
    if (guesserId) {
      const remaining = limitMs - (ctx.timer.now() - drawStart.current);
      points = guessPoints(remaining, limitMs, word.level === 2);
      const d = ctx.players[turn % n]!.id;
      const next = { ...totalsRef.current };
      next[guesserId] = (next[guesserId] ?? 0) + points.guesser;
      next[d] = (next[d] ?? 0) + points.drawer;
      totalsRef.current = next;
      setTotals(next);
      ctx.reportScore(guesserId, points.guesser);
      ctx.reportScore(d, points.drawer);
      guessedCount.current += 1;
      ctx.audio.play('score');
      ctx.haptics.vibrate('success');
    } else {
      ctx.audio.play('miss');
    }
    setStage({ kind: 'reveal', turn, word, guesser: guesserId, points });
  };

  // Pass the phone to the artist, then show them two secret words.
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(drawer.id, { message: t.secret }).then(() => {
      if (!alive) return;
      setStage({ kind: 'choose', turn: stage.turn, options: wordChoices(ctx.rng, WORDS, used) });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
  }, [stage, started]);

  // Drawing: HUD countdown, fading ink, time limit.
  useEffect(() => {
    if (stage.kind !== 'draw') return;
    drawStart.current = ctx.timer.now();
    const off = ctx.onFrame((_dt, now) => {
      ctx.hud.setTimer(Math.max(0, limitMs - (now - drawStart.current)));
      if (mods.fading) pad.redraw();
    });
    const cancel = ctx.timer.after(limitMs, () => reveal(stage.turn, stage.word, null));
    return () => {
      off();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per drawing turn
  }, [stage]);

  // Show the answer, then the next artist or the end.
  useEffect(() => {
    if (stage.kind !== 'reveal') return;
    return ctx.timer.after(REVEAL_MS, () => {
      if (stage.turn + 1 < total) {
        ctx.turns.next();
        setStage({ kind: 'handoff', turn: stage.turn + 1 });
      } else {
        ctx.finish(buildResult(totalsRef.current, guessedCount.current));
      }
    });
  }, [stage, ctx, total]);

  const choose = (word: Word) => {
    if (stage.kind !== 'choose') return;
    used.add(stage.options[0].id);
    used.add(stage.options[1].id);
    rememberRecent(
      RECENT_KEY,
      stage.options.map((w) => w.id),
      RECENT_CAP,
    );
    ctx.audio.play('tap');
    setStage({ kind: 'ready', turn: stage.turn, word });
  };

  const startDrawing = () => {
    if (stage.kind !== 'ready') return;
    pad.clear();
    setColor(COLORS[0]!);
    setSize(1);
    ctx.audio.play('go');
    setStage({ kind: 'draw', turn: stage.turn, word: stage.word });
  };

  const canDraw = stage.kind === 'draw' && !picking && running;
  const strokeSize = mods.tiny ? TINY : color === ERASER ? SIZES[size]! * 1.6 : SIZES[size]!;
  const word = stage.kind === 'ready' || stage.kind === 'draw' || stage.kind === 'reveal' ? stage.word : null;
  const wordText = word ? word[ctx.locale] : '';

  const shell: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    padding: 12,
    boxSizing: 'border-box',
    fontFamily: 'Kanit, sans-serif',
    color: INK,
    userSelect: 'none',
  };
  const center: React.CSSProperties = {
    ...shell,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 64 }}>🎨</div>
        <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 24, maxWidth: 360 }}>{t.howTo}</div>
        <div style={{ color: '#5b4f7a' }}>{t.noLetters}</div>
      </div>
    );
  }

  if (stage.kind === 'handoff') return <div style={center} />;

  if (stage.kind === 'choose') {
    return (
      <div style={center}>
        <div style={{ fontSize: 15, color: '#c2185b' }}>🤫 {t.secret}</div>
        <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 26 }}>{t.choose}</div>
        {stage.options.map((w, i) => (
          <button
            key={w.id}
            type="button"
            onClick={() => choose(w)}
            style={{
              ...btn,
              width: 'min(80vw, 320px)',
              padding: '18px 16px',
              background: i === 0 ? '#c8f7dc' : '#ffd6e5',
              fontSize: 30,
            }}
          >
            <div style={{ fontSize: 14, color: '#5b4f7a' }}>{i === 0 ? t.easy : t.hard}</div>
            {w[ctx.locale]}
          </button>
        ))}
      </div>
    );
  }

  if (stage.kind === 'ready') {
    return (
      <div style={center}>
        <div style={{ fontSize: 16, color: '#5b4f7a' }}>{t.yourWord}</div>
        <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 44 }}>{wordText}</div>
        <div style={{ fontSize: 18, maxWidth: 320 }}>{t.turnTo}</div>
        <div style={{ fontSize: 14, color: '#c2185b' }}>{t.noLetters}</div>
        <button
          type="button"
          onClick={startDrawing}
          style={{ ...btn, background: '#ff4d8d', color: '#fff', fontSize: 22, padding: '14px 28px' }}
        >
          ✏️ {t.startDrawing}
        </button>
      </div>
    );
  }

  // draw + reveal share the canvas
  const others = ctx.players.filter((p) => p.id !== drawer.id);
  return (
    <div style={shell}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
        <Avatar id={drawer.avatarId} color={drawer.color.hex} size={30} />
        <span style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 16 }}>{drawer.name}</span>
        <span style={{ color: '#5b4f7a' }}>{t.turn(stage.turn + 1, total)}</span>
        <span style={{ flex: 1 }} />
        {stage.kind === 'draw' && (
          <button
            type="button"
            onPointerDown={() => setPeek(true)}
            onPointerUp={() => setPeek(false)}
            onPointerLeave={() => setPeek(false)}
            onPointerCancel={() => setPeek(false)}
            style={{ ...btn, fontSize: 14, padding: '6px 10px', minWidth: 110 }}
          >
            {peek ? wordText : `👁 ${t.peek}`}
          </button>
        )}
      </div>

      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <canvas
          ref={attachCanvas}
          onPointerDown={(e) => canDraw && pad.down(e.nativeEvent, color, strokeSize)}
          onPointerMove={(e) => canDraw && pad.move(e.nativeEvent)}
          onPointerUp={(e) => pad.up(e.nativeEvent)}
          onPointerCancel={(e) => pad.up(e.nativeEvent)}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            borderRadius: 20,
            border: `3px solid ${INK}`,
            boxSizing: 'border-box',
            touchAction: 'none',
            background: '#fff',
          }}
        />
        {stage.kind === 'reveal' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(255,246,233,0.82)',
              borderRadius: 20,
              textAlign: 'center',
              padding: 16,
            }}
          >
            <div>
              <div style={{ fontFamily: 'Mitr, Kanit, sans-serif', fontSize: 32 }}>{t.answer(wordText)}</div>
              <div style={{ fontSize: 18, marginTop: 8 }}>
                {stage.guesser && stage.points
                  ? t.gotIt(
                      ctx.players.find((p) => p.id === stage.guesser)!.name,
                      stage.points.guesser,
                      drawer.name,
                      stage.points.drawer,
                    )
                  : t.nobody}
              </div>
            </div>
          </div>
        )}
        {picking && stage.kind === 'draw' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(35,25,66,0.55)',
              borderRadius: 20,
              display: 'grid',
              placeItems: 'center',
              padding: 12,
            }}
          >
            <div
              style={{
                background: '#fff',
                borderRadius: 22,
                border: `3px solid ${INK}`,
                padding: 16,
                width: 'min(92%, 360px)',
              }}
            >
              <div
                style={{
                  fontFamily: 'Mitr, Kanit, sans-serif',
                  fontSize: 22,
                  textAlign: 'center',
                  marginBottom: 10,
                }}
              >
                {t.whoGuessed}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
                  gap: 8,
                }}
              >
                {others.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => reveal(stage.turn, stage.word, p.id)}
                    style={{
                      ...btn,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      padding: 8,
                      fontSize: 15,
                    }}
                  >
                    <Avatar id={p.avatarId} color={p.color.hex} size={44} />
                    <span
                      style={{
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.name}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPicking(false)}
                style={{ ...btn, width: '100%', marginTop: 10, boxShadow: 'none' }}
              >
                {t.cancel}
              </button>
            </div>
          </div>
        )}
      </div>

      {stage.kind === 'draw' && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${mods.mono ? 2 : 8}, minmax(0, 1fr))`,
              gap: 6,
              maxWidth: mods.mono ? 90 : 420,
            }}
          >
            {(mods.mono ? [COLORS[0]!, '#ffffff'] : COLORS).map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                style={{
                  aspectRatio: '1',
                  maxHeight: 34,
                  borderRadius: '50%',
                  background: c,
                  border: color === c ? `4px solid ${INK}` : '2px solid #fff',
                  boxShadow: color === c ? `0 0 0 2px #fff, 0 0 0 4px ${INK}` : `0 0 0 2px ${INK}`,
                  transform: color === c ? 'scale(1.08)' : undefined,
                  touchAction: 'manipulation',
                  padding: 0,
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {!mods.tiny &&
              SIZES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`${t.size} ${i + 1}`}
                  aria-pressed={size === i}
                  onClick={() => setSize(i)}
                  style={{ ...tool, background: size === i ? '#ffe9a8' : '#fff' }}
                >
                  <span
                    style={{
                      width: 5 + i * 5,
                      height: 5 + i * 5,
                      borderRadius: '50%',
                      background: color === ERASER ? '#bbb' : color,
                      border: color === '#ffffff' ? `1px solid ${INK}` : undefined,
                      display: 'block',
                    }}
                  />
                </button>
              ))}
            <button
              type="button"
              aria-label={t.eraser}
              aria-pressed={color === ERASER}
              onClick={() => setColor(ERASER)}
              style={{ ...tool, background: color === ERASER ? '#ffe9a8' : '#fff' }}
            >
              🧽
            </button>
            <button
              type="button"
              aria-label={t.fill}
              disabled={color === ERASER}
              onClick={() => pad.fillBackground(color)}
              style={{ ...tool, opacity: color === ERASER ? 0.4 : 1 }}
            >
              🪣
            </button>
            <span style={{ flex: 1 }} />
            <button type="button" aria-label={t.undo} onClick={() => pad.undo()} style={tool}>
              ↶
            </button>
            <button type="button" aria-label={t.clear} onClick={() => pad.clear()} style={tool}>
              🗑
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => running && setPicking(true)}
              style={{
                ...btn,
                flex: 1,
                background: '#2ec27e',
                color: '#fff',
                fontSize: 22,
                padding: '14px 12px',
              }}
            >
              🎉 {t.guessed}
            </button>
            <button
              type="button"
              onClick={() => running && reveal(stage.turn, stage.word, null)}
              style={{ ...btn, fontSize: 16 }}
            >
              {t.giveUp}
            </button>
          </div>
        </>
      )}
      <div
        style={{
          display: 'flex',
          gap: 10,
          fontSize: 13,
          color: '#5b4f7a',
          justifyContent: 'center',
          flexWrap: 'wrap',
          minHeight: 18,
        }}
      >
        {stage.kind === 'reveal' &&
          ctx.players.map((p) => (
            <span key={p.id}>
              {p.name} {totals[p.id] ?? 0}
            </span>
          ))}
      </div>
    </div>
  );
}
