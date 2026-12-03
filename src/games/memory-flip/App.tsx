import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import { useGameOrientation } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PINK, ScoreStrip, SOFT, Title, center, shell } from '../_shared/ui';
import {
  BOARD,
  BOMB,
  MISS_PENALTY_SOLO,
  THEMES,
  allMatched,
  buildResult,
  dealBoard,
  matchPoints,
  shuffleUnmatched,
  type BoardSize,
  type Card,
} from './logic';
import { TEXT } from './text';

const PEEK_MS = 2500;
const MISS_SHOW_MS = 900;
const SHUFFLE_EVERY = 4;

export function MemoryFlip({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const size = (ctx.settings.size ?? 'medium') as BoardSize;
  const mods = {
    peek: ctx.modifiers.includes('peek'),
    shuffle: ctx.modifiers.includes('shuffle'),
    bomb: ctx.modifiers.includes('bomb'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';
  const orientation = useGameOrientation(ctx);

  const [cards, setCards] = useState<Card[]>(() => {
    const setting = ctx.settings.theme ?? 'mix';
    const theme = setting === 'mix' ? ctx.rng.pick(Object.keys(THEMES)) : setting;
    return dealBoard(ctx.rng, size, theme, mods.bomb);
  });
  const [open, setOpen] = useState<number[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [cur, setCur] = useState(0);
  const [streak, setStreak] = useState(0);
  const [banner, setBanner] = useState('');
  const [missCount, setMissCount] = useState(0);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const busy = useRef(false);
  const bestStreak = useRef(0);
  const ended = useRef(false);

  const [rows, cols] = orientation === 'landscape' ? [BOARD[size][1], BOARD[size][0]] : BOARD[size];
  const realPairs = cards.filter((c) => c.face !== BOMB).length / 2;
  const found = cards.filter((c) => c.matched && c.face !== BOMB).length / 2;
  const player = ctx.players[cur]!;

  const say = (text: string, ms = 1300) => {
    setBanner(text);
    ctx.timer.after(ms, () => setBanner((b) => (b === text ? '' : b)));
  };

  // Optional peek at the start.
  useEffect(() => {
    if (!started || !mods.peek) return;
    queueMicrotask(() => {
      setPeeking(true);
      say(t.peek, PEEK_MS);
    });
    return ctx.timer.after(PEEK_MS, () => setPeeking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once at start
  }, [started]);

  const addPoints = (id: string, pts: number) => {
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + pts };
    totalsRef.current = next;
    setTotals(next);
    ctx.reportScore(id, pts);
  };

  const finishIfDone = (board: Card[]) => {
    if (ended.current || !allMatched(board)) return;
    ended.current = true;
    ctx.timer.after(900, () =>
      ctx.finish(buildResult(totalsRef.current, { bestStreak: bestStreak.current, misses: missCount })),
    );
  };

  const flip = (card: Card) => {
    if (!running || peeking || busy.current || card.matched || open.includes(card.id) || ended.current)
      return;
    ctx.audio.play('tap');
    const now = [...open, card.id];
    setOpen(now);
    if (now.length < 2) return;

    const [a, b] = now.map((id) => cards.find((c) => c.id === id)!);
    busy.current = true;
    if (a!.face === b!.face) {
      // Match: score, keep the turn (bombs cost points and pass the turn).
      const s = a!.face === BOMB ? 0 : streak + 1;
      const pts = matchPoints(a!.face, s);
      addPoints(player.id, pts);
      const board = cards.map((c) => (c.id === a!.id || c.id === b!.id ? { ...c, matched: true } : c));
      ctx.timer.after(350, () => {
        setCards(board);
        setOpen([]);
        busy.current = false;
        if (a!.face === BOMB) {
          ctx.audio.play('miss');
          ctx.haptics.vibrate('heavy');
          say(t.bomb);
          passTurn();
        } else {
          ctx.audio.play('score');
          ctx.haptics.vibrate('success');
          setStreak(s);
          bestStreak.current = Math.max(bestStreak.current, s);
          if (s >= 2) say(t.streak(s));
        }
        finishIfDone(board);
      });
    } else {
      ctx.timer.after(MISS_SHOW_MS, () => {
        setOpen([]);
        busy.current = false;
        ctx.audio.play('miss');
        if (solo) addPoints(player.id, MISS_PENALTY_SOLO);
        const misses = missCount + 1;
        setMissCount(misses);
        if (mods.shuffle && misses % SHUFFLE_EVERY === 0) {
          setCards((cs) => shuffleUnmatched(ctx.rng, cs));
          say(t.shuffled);
        }
        passTurn();
      });
    }
  };

  const passTurn = () => {
    setStreak(0);
    if (solo) return;
    ctx.turns.next();
    setCur((c) => (c + 1) % ctx.players.length);
    ctx.haptics.vibrate('light');
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🃏</div>
        <Title size={24}>{solo ? t.soloHowTo : t.howTo}</Title>
      </div>
    );
  }

  return (
    <div style={{ ...shell, gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 34 }}>
        {!solo && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '2px 12px 2px 2px',
              borderRadius: 999,
              background: player.color.hex,
              color: player.color.onHex,
              fontFamily: DISPLAY,
              transition: 'background 200ms',
            }}
          >
            <Avatar id={player.avatarId} color={player.color.hex} size={30} />
            {t.turnOf(player.name)}
          </span>
        )}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 14, color: SOFT }}>
          {t.pairs(found, realPairs)}
          {solo ? ` · ${t.misses(missCount)}` : ''}
        </span>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows: `repeat(${rows}, 1fr)`,
          gap: 'min(1.6vmin, 8px)',
          position: 'relative',
        }}
      >
        {cards.map((card) => {
          const up = card.matched || peeking || open.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              aria-label={up ? card.face : '?'}
              onPointerDown={(e) => {
                e.preventDefault();
                flip(card);
              }}
              style={{
                position: 'relative',
                border: 'none',
                padding: 0,
                background: 'none',
                perspective: 600,
                minHeight: 0,
                touchAction: 'manipulation',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformStyle: 'preserve-3d',
                  transition: 'transform 280ms',
                  transform: up ? 'rotateY(180deg)' : 'none',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backfaceVisibility: 'hidden',
                    borderRadius: 12,
                    border: `3px solid ${INK}`,
                    background: `repeating-linear-gradient(45deg, #7b4fd6 0 8px, #9a74ea 8px 16px)`,
                    boxShadow: `0 3px 0 ${INK}`,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#fff',
                    fontFamily: DISPLAY,
                    fontSize: 'min(6vmin, 28px)',
                  }}
                >
                  ?
                </div>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    borderRadius: 12,
                    border: `3px solid ${card.matched ? (card.face === BOMB ? PINK : '#2ec27e') : INK}`,
                    background: card.matched ? (card.face === BOMB ? '#ffe1e1' : '#e3fbe9') : '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: `min(${48 / Math.max(rows, cols)}vmin, 44px)`,
                    opacity: card.matched ? 0.75 : 1,
                  }}
                >
                  {card.face}
                </div>
              </div>
            </button>
          );
        })}
        {banner && (
          <div
            className="animate-pop-in"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'rgba(35,25,66,0.85)',
              color: '#fff',
              padding: '10px 18px',
              borderRadius: 18,
              fontFamily: DISPLAY,
              fontSize: 22,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {banner}
          </div>
        )}
      </div>

      {!solo && <ScoreStrip players={ctx.players} totals={totals} highlight={player.id} />}
      {solo && (
        <div style={{ textAlign: 'center', fontFamily: DISPLAY, fontSize: 20, color: PINK }}>
          {totals[player.id] ?? 0}
        </div>
      )}
    </div>
  );
}
