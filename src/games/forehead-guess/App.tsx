import { useEffect, useRef, useState } from 'react';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
import { DISPLAY, GREEN, INK, PINK, SOFT, ScoreStrip, btn, center, shell } from '../_shared/ui';
import { WORDS } from '../word-scramble/content/words';
import { EXTRA } from './content/extra';
import {
  SKIP_LIMIT,
  buildResult,
  categories,
  displayWord,
  makeDeck,
  readTilt,
  totalTurns,
  uniqueWords,
  wordSize,
  type Card,
} from './logic';
import { CATEGORY_EMOJI, TEXT } from './text';

type Stage =
  | { kind: 'handoff'; turn: number }
  | { kind: 'pick'; turn: number }
  | { kind: 'ready'; turn: number; category: string | null; count: number }
  | { kind: 'play'; turn: number; category: string | null }
  | { kind: 'summary'; turn: number; results: Result[] };

interface Result {
  card: Card;
  ok: boolean;
}

const RECENT_KEY = 'forehead-guess';
const RECENT_CAP = 300;
const COUNTDOWN = 3;
const FLASH_MS = 700;
const ORANGE = '#ff9f43';

/**
 * Ask for the motion sensor. iPhone needs permission, asked from a tap (call this
 * straight from a click handler). Resolves false where there is no sensor API.
 */
function enableMotion(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return Promise.resolve(false);
  const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  if (typeof D.requestPermission !== 'function') return Promise.resolve(true);
  return D.requestPermission().then(
    (r) => r === 'granted',
    () => false,
  );
}

export function ForeheadGuess({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const total = totalTurns(n, Number(ctx.settings.rounds ?? '1'));
  const limitMs = Number(ctx.settings.time ?? '60') * 1000;
  const mime = ctx.modifiers.includes('mime');
  const fewSkips = ctx.modifiers.includes('fewSkips');
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const [bank] = useState<Card[]>(() =>
    uniqueWords(
      [...WORDS[ctx.locale], ...EXTRA[ctx.locale]].map((c) => ({ ...c, word: displayWord(c.word) })),
    ),
  );
  const [cats] = useState(() => categories(bank));
  const [stage, setStage] = useState<Stage>({ kind: 'handoff', turn: 0 });
  const [card, setCard] = useState<Card | null>(null);
  const [flash, setFlash] = useState<'correct' | 'skip' | null>(null);
  const [got, setGot] = useState(0);
  const [skipsLeft, setSkipsLeft] = useState(SKIP_LIMIT);
  /** null until we know: true once the sensor has sent a reading. */
  const [tiltOk, setTiltOk] = useState<boolean | null>(null);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );

  const totalsRef = useRef(totals);
  const allCorrect = useRef(0);
  const play = useRef({
    deck: [] as Card[],
    index: 0,
    results: [] as Result[],
    busy: false,
    armed: false,
    deadline: 0,
    skips: SKIP_LIMIT,
    over: true,
  });

  const guesser = ctx.players[stage.turn % n]!;

  // Pass the phone to the guesser.
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(guesser.id, { message: t.handoff }).then(() => {
      if (alive) setStage({ kind: 'pick', turn: stage.turn });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
  }, [stage, started]);

  // 3-2-1 while the guesser puts the phone up.
  useEffect(() => {
    if (stage.kind !== 'ready') return;
    return ctx.timer.after(1000, () => {
      if (stage.count > 1) {
        ctx.audio.play('countdown');
        setStage({ ...stage, count: stage.count - 1 });
        return;
      }
      const p = play.current;
      p.deck = makeDeck(ctx.rng, bank, stage.category, new Set(loadRecent(RECENT_KEY)));
      p.index = 0;
      p.results = [];
      p.busy = false;
      p.skips = SKIP_LIMIT;
      p.deadline = ctx.timer.now() + limitMs;
      p.over = false;
      setCard(p.deck[0] ?? null);
      setGot(0);
      setSkipsLeft(SKIP_LIMIT);
      setFlash(null);
      ctx.audio.play('go');
      setStage({ kind: 'play', turn: stage.turn, category: stage.category });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per count
  }, [stage]);

  const endTurn = () => {
    const p = play.current;
    if (p.over) return;
    p.over = true;
    ctx.hud.setTimer(null);
    const correct = p.results.filter((r) => r.ok).length;
    const id = guesser.id;
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + correct };
    totalsRef.current = next;
    setTotals(next);
    if (correct) ctx.reportScore(id, correct);
    allCorrect.current += correct;
    rememberRecent(
      RECENT_KEY,
      p.deck.slice(0, p.index + 1).map((c) => c.id),
      RECENT_CAP,
    );
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    setFlash(null);
    setStage({ kind: 'summary', turn: stage.turn, results: p.results });
  };

  const act = (kind: 'correct' | 'skip') => {
    const p = play.current;
    if (stage.kind !== 'play' || p.over || p.busy || !running) return;
    if (kind === 'skip' && fewSkips && p.skips <= 0) return;
    const current = p.deck[p.index];
    if (!current) return;
    p.busy = true;
    p.results = [...p.results, { card: current, ok: kind === 'correct' }];
    if (kind === 'correct') {
      setGot((g) => g + 1);
      ctx.audio.play('score');
      ctx.haptics.vibrate('light');
    } else {
      p.skips -= 1;
      setSkipsLeft(p.skips);
      ctx.audio.play('miss');
    }
    setFlash(kind);
    ctx.timer.after(FLASH_MS, () => {
      if (p.over) return;
      p.busy = false;
      p.index += 1;
      // A category ran out: carry on with words from the other categories.
      if (p.index >= p.deck.length) {
        const shown = new Set(p.deck.map((c) => c.id));
        const more = bank.filter((c) => !shown.has(c.id));
        p.deck = [...p.deck, ...ctx.rng.shuffle(more.length ? more : bank)];
      }
      setCard(p.deck[p.index] ?? null);
      setFlash(null);
    });
  };

  // The timer and the tilt sensor while guessing.
  const actRef = useLatest(act);
  const endRef = useLatest(endTurn);
  useEffect(() => {
    if (stage.kind !== 'play') return;
    const off = ctx.onFrame((_dt, now) => {
      const p = play.current;
      if (p.over) return;
      const left = p.deadline - now;
      ctx.hud.setTimer(Math.max(0, left));
      if (left <= 0) endRef.current();
    });
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null) return;
      setTiltOk(true);
      const p = play.current;
      // Ignore the sensor while "Got it!" is showing, so it isn't used up then.
      if (p.busy) return;
      const r = readTilt(p.armed, e.beta);
      p.armed = r.armed;
      if (r.action) actRef.current(r.action);
    };
    play.current.armed = false;
    window.addEventListener('deviceorientation', onTilt);
    return () => {
      off();
      window.removeEventListener('deviceorientation', onTilt);
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per turn
  }, [stage.kind, stage.turn]);

  const choose = (category: string | null) => {
    if (stage.kind !== 'pick') return;
    ctx.audio.play('tap');
    void enableMotion().then((ok) => {
      if (!ok) setTiltOk(false);
    });
    setStage({ kind: 'ready', turn: stage.turn, category, count: COUNTDOWN });
  };

  const nextTurn = () => {
    if (stage.kind !== 'summary') return;
    ctx.audio.play('tap');
    if (stage.turn + 1 < total) {
      ctx.turns.next();
      setStage({ kind: 'handoff', turn: stage.turn + 1 });
    } else {
      ctx.finish(buildResult(totalsRef.current, allCorrect.current));
    }
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 64 }}>🙆</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 24, maxWidth: 360 }}>{t.howTo}</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 18, color: PINK }}>{t.howToTilt}</div>
        {mime && <div style={{ color: SOFT }}>🤐 {t.mime}</div>}
      </div>
    );
  }

  if (stage.kind === 'handoff') return <div style={center} />;

  if (stage.kind === 'pick') {
    return (
      <div style={{ ...shell, alignItems: 'center', overflowY: 'auto', paddingTop: 44 }}>
        <div style={{ fontSize: 13, color: SOFT }}>
          {t.turn(stage.turn + 1, total)} · {guesser.name}
        </div>
        <div style={{ fontFamily: DISPLAY, fontSize: 26 }}>{t.pick}</div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8,
            width: 'min(100%, 380px)',
          }}
        >
          <button
            type="button"
            onClick={() => choose(null)}
            style={{ ...btn(PINK, '#fff'), gridColumn: '1 / -1', fontSize: 19, padding: '10px 12px' }}
          >
            {t.random}
          </button>
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => choose(c)}
              style={{ ...btn(), fontSize: 16, padding: '9px 8px', boxShadow: `0 3px 0 ${INK}` }}
            >
              {CATEGORY_EMOJI[c] ?? '🔤'} {c}
            </button>
          ))}
        </div>
        <div style={{ textAlign: 'center', fontSize: 14, color: SOFT, lineHeight: 1.5, flex: 'none' }}>
          📱 {t.hold}
          <br />
          <b style={{ color: INK }}>{t.howToTilt}</b>
          {mime && <div style={{ color: PINK }}>🤐 {t.mime}</div>}
        </div>
      </div>
    );
  }

  if (stage.kind === 'ready') {
    return (
      <div style={{ ...center, background: '#fff3b0' }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 30 }}>📱 {t.putUp}</div>
        <div className="animate-pop-in" key={stage.count} style={{ fontFamily: DISPLAY, fontSize: 120 }}>
          {stage.count}
        </div>
        <div style={{ fontSize: 16, color: SOFT }}>{t.howToTilt}</div>
      </div>
    );
  }

  if (stage.kind === 'summary') {
    const correct = stage.results.filter((r) => r.ok).length;
    const last = stage.turn + 1 >= total;
    const nextName = ctx.players[(stage.turn + 1) % n]!.name;
    return (
      <div style={{ ...shell, alignItems: 'center', paddingTop: 44 }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 30 }}>⏰ {t.timeUp}</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 22, color: GREEN }}>
          {guesser.name} · {t.got(correct)}
        </div>
        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            width: 'min(100%, 380px)',
            display: 'flex',
            flexWrap: 'wrap',
            alignContent: 'flex-start',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {stage.results.map((r, i) => (
            <span
              key={i}
              style={{
                fontFamily: DISPLAY,
                fontSize: 16,
                padding: '4px 12px',
                borderRadius: 999,
                border: `2px solid ${INK}`,
                background: r.ok ? '#c8f7dc' : '#eee',
                color: r.ok ? INK : SOFT,
                textDecoration: r.ok ? 'none' : 'line-through',
              }}
            >
              {r.ok ? '✓' : '✗'} {r.card.word}
            </span>
          ))}
        </div>
        <ScoreStrip players={ctx.players} totals={totals} highlight={guesser.id} />
        <button type="button" onClick={nextTurn} style={{ ...btn(PINK, '#fff'), flex: 'none' }}>
          {last ? t.finish : t.next(nextName)}
        </button>
      </div>
    );
  }

  // Guessing: one big word for the room to read.
  const bg = flash === 'correct' ? GREEN : flash === 'skip' ? ORANGE : '#fff';
  const word = card?.word ?? '';
  return (
    <div style={{ ...shell, background: bg, transition: 'background 150ms', paddingTop: 44 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 14,
          color: flash ? '#fff' : SOFT,
        }}
      >
        <span>
          {CATEGORY_EMOJI[card?.category ?? ''] ?? '🔤'} {card?.category}
        </span>
        <span style={{ fontFamily: DISPLAY }}>
          {t.score(got)}
          {fewSkips ? ` · ${t.skipsLeft(skipsLeft)}` : ''}
        </span>
      </div>
      <div
        style={{
          flex: 1,
          display: 'grid',
          placeItems: 'center',
          textAlign: 'center',
          fontFamily: DISPLAY,
          color: flash ? '#fff' : INK,
          lineHeight: 1.15,
          overflowWrap: 'anywhere',
        }}
      >
        {flash ? (
          <div className="animate-pop-in" style={{ fontSize: 64 }}>
            {flash === 'correct' ? `✓ ${t.correct}` : `⏭ ${t.skip}`}
          </div>
        ) : (
          <div style={{ fontSize: wordSize(word) }}>{word}</div>
        )}
      </div>
      {mime && !flash && <div style={{ textAlign: 'center', color: PINK }}>🤐 {t.mime}</div>}
      {tiltOk === false && <div style={{ textAlign: 'center', fontSize: 13, color: SOFT }}>{t.noTilt}</div>}
      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          onClick={() => act('skip')}
          disabled={fewSkips && skipsLeft <= 0}
          style={{
            ...btn(ORANGE, '#fff'),
            flex: 1,
            fontSize: 18,
            opacity: fewSkips && skipsLeft <= 0 ? 0.4 : 1,
          }}
        >
          {t.skipBtn}
        </button>
        <button
          type="button"
          onClick={() => act('correct')}
          style={{ ...btn(GREEN, '#fff'), flex: 1, fontSize: 18 }}
        >
          {t.correctBtn}
        </button>
      </div>
    </div>
  );
}
