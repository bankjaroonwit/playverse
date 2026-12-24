import { useRef, useState, type PointerEvent } from 'react';
import type { GameContext, SessionPlayer } from '@/core/game/contract';
import { PuzzleHead, useRoundClock } from '../_shared/puzzleRounds';
import { Gem } from './Gem';
import {
  ALARM_MS,
  INK_ROWS,
  SHIFT_AFTER,
  TRIES,
  allCodes,
  answer,
  isOpen,
  narrow,
  pointsFor,
  rankOf,
  type Clue,
  type Code,
  type Safe,
} from './logic';
import type { Text } from './text';

export interface Row {
  guess: Code;
  clue: Clue;
}
export interface SafeEnd {
  opened: boolean;
  timeUp: boolean;
  rows: readonly Row[];
  pts: number;
}

/** The dial spins before the safe answers. */
const SPIN_MS = 650;
const SHOW_MS = 3200;

export function Pegs({ clue, slots, animate = false }: { clue: Clue; slots: number; animate?: boolean }) {
  return (
    <span className="sc-pegs" aria-label={`${clue.exact}/${clue.near}`}>
      {Array.from({ length: slots }, (_, i) => (
        <i
          key={i}
          className={`${i < clue.exact ? 'exact' : i < clue.exact + clue.near ? 'near' : ''}${animate ? ' pop' : ''}`}
          style={animate ? { animationDelay: `${i * 110}ms` } : undefined}
        />
      ))}
    </span>
  );
}

/** One player at one safe. */
export function SafeView({
  ctx,
  t,
  player,
  safe,
  n,
  of,
  base,
  limitMs,
  fade,
  alarm,
  showLeft,
  secret,
  onEnd,
}: {
  ctx: GameContext;
  t: Text;
  player: SessionPlayer;
  safe: Safe;
  n: number;
  of: number;
  base: number;
  limitMs: number;
  fade: boolean;
  alarm: boolean;
  /** Tell the player how many codes are still possible. */
  showLeft: boolean;
  /** Others will try this code next: remind the player to keep it quiet. */
  secret: boolean;
  onEnd(end: SafeEnd): void;
}) {
  const { slots, gems, repeats } = safe.rules;
  const [rows, setRows] = useState<Row[]>([]);
  const [input, setInput] = useState<(number | null)[]>(() => Array<null>(slots).fill(null));
  const [slot, setSlot] = useState(0);
  const [marking, setMarking] = useState(false);
  const [crossed, setCrossed] = useState<readonly number[]>([]);
  const [spin, setSpin] = useState(false);
  const [turns, setTurns] = useState(0);
  const [shake, setShake] = useState(0);
  const [note, setNote] = useState<{ id: number; text: string } | null>(null);
  const [end, setEnd] = useState<SafeEnd | null>(null);
  const [possible, setPossible] = useState<Code[]>(() => (showLeft ? allCodes(safe.rules) : []));
  const done = useRef(false);
  const noteId = useRef(0);

  const say = (text: string) => {
    const id = ++noteId.current;
    setNote({ id, text });
    ctx.timer.after(1900, () => setNote((x) => (x?.id === id ? null : x)));
  };

  const finish = (all: readonly Row[], timeUp: boolean) => {
    if (done.current) return;
    done.current = true;
    const last = all[all.length - 1];
    const opened = !!last && isOpen(safe, last.clue);
    const best = Math.max(0, ...all.map((r) => r.clue.exact));
    const result: SafeEnd = {
      opened,
      timeUp,
      rows: all,
      pts: pointsFor(opened, all.length, best, 1 - clock.spent.current / limitMs),
    };
    setEnd(result);
    ctx.audio.play(opened ? 'win' : 'miss');
    ctx.haptics.vibrate(opened ? 'success' : 'heavy');
    if (!opened) setShake((s) => s + 1);
    ctx.timer.after(SHOW_MS, () => onEnd(result));
  };

  const clock = useRoundClock(ctx, limitMs, {
    // The clock waits while the dial spins, so a guess made in time always counts.
    stopped: end !== null || spin,
    hurry: false,
    onTimeout: () => finish(rows, true),
  });

  const busy = spin || !!end;
  const full = input.every((g) => g !== null);

  const tapGem = (g: number) => {
    if (busy) return;
    if (marking) {
      setCrossed((c) => (c.includes(g) ? c.filter((x) => x !== g) : [...c, g]));
      ctx.audio.play('tap');
      ctx.haptics.vibrate('light');
      return;
    }
    // Without repeats a gem can only sit in one slot: placing it again moves it.
    const next = input.map((x, i) => (i === slot ? g : !repeats && x === g ? null : x));
    setInput(next);
    const after = [...next.keys()].map((k) => (slot + 1 + k) % slots).find((i) => next[i] === null);
    if (after !== undefined) setSlot(after);
    ctx.audio.play('click');
    ctx.haptics.vibrate('light');
  };
  const tapSlot = (i: number) => {
    if (busy) return;
    if (slot === i && input[i] !== null) setInput((c) => c.map((x, k) => (k === i ? null : x)));
    setSlot(i);
    ctx.audio.play('tap');
  };
  const copy = (r: Row) => {
    if (busy) return;
    setInput([...r.guess]);
    setSlot(0);
    ctx.audio.play('tap');
  };
  const clear = () => {
    if (busy) return;
    setInput(Array<null>(slots).fill(null));
    setSlot(0);
    ctx.audio.play('tap');
  };

  const submit = () => {
    if (busy || !full || done.current) return;
    const guess = input as number[];
    const i = rows.length;
    const clue = answer(safe, guess, i);
    setSpin(true);
    setTurns((x) => x + 1);
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
    ctx.timer.after(SPIN_MS, () => {
      setSpin(false);
      const all = [...rows, { guess, clue }];
      setRows(all);
      if (isOpen(safe, clue) || all.length >= TRIES) {
        finish(all, false);
        return;
      }
      if (showLeft) setPossible((c) => narrow(c, safe.shifts, guess, clue, i));
      setInput(Array<null>(slots).fill(null));
      setSlot(0);
      if (alarm && clue.exact === 0) {
        clock.take(ALARM_MS);
        setShake((s) => s + 1);
        say(t.alarm);
        ctx.audio.play('bang');
        ctx.haptics.vibrate('heavy');
      } else {
        ctx.audio.play(clue.exact + clue.near ? 'score' : 'miss');
        ctx.haptics.vibrate('light');
      }
      if (safe.shifts && all.length === SHIFT_AFTER) say(t.shiftNow);
    });
  };

  const press = (e: PointerEvent, fn: () => void) => {
    e.preventDefault();
    fn();
  };
  const rules =
    [safe.lie && `🤥 ${t.lied}`, safe.shifts && `➡️ ${rows.length >= SHIFT_AFTER ? t.shifted : t.shiftSoon}`]
      .filter(Boolean)
      .join(' · ') || (repeats ? t.repeat : t.norepeat);
  const hidden = (i: number) => fade && i < rows.length - INK_ROWS;

  return (
    <div className={`pz-root sc-root${end?.opened ? ' open' : ''}`}>
      <PuzzleHead
        board={{ player, base, first: false, compact: false, hurry: false }}
        stage={t.stage(n + 1, of)}
        secs={clock.secs}
        pts={end?.pts ?? 0}
      />
      <div className="sc-legend">
        <span>
          <i className="exact" /> {t.exact}
        </span>
        <span>
          <i className="near" /> {t.near}
        </span>
      </div>
      <div className={`pz-stage sc-door${shake ? (shake % 2 ? ' s1' : ' s2') : ''}`}>
        <div className="sc-wheel" style={{ transform: `rotate(${turns * 210}deg)` }} aria-hidden>
          <svg viewBox="-100 -100 200 200">
            {[0, 60, 120].map((a) => (
              <rect key={a} x="-92" y="-9" width="184" height="18" rx="9" transform={`rotate(${a})`} />
            ))}
            <circle r="62" fill="none" strokeWidth="14" />
            <circle r="22" />
          </svg>
        </div>
        <div className="sc-rows">
          {Array.from({ length: TRIES }, (_, i) => {
            const r = rows[i];
            return (
              <div
                key={i}
                className={`sc-row${r ? ' used' : ''}${i === rows.length ? ' now' : ''}${hidden(i) ? ' faded' : ''}${safe.shifts && i === SHIFT_AFTER ? ' shift' : ''}`}
                onPointerDown={r && !hidden(i) ? (e) => press(e, () => copy(r)) : undefined}
              >
                <small>{i + 1}</small>
                <span className="sc-cells">
                  {Array.from({ length: slots }, (_, k) => (
                    <span key={k} className="sc-cell">
                      {r && !hidden(i) && <Gem g={r.guess[k]!} />}
                      {r && hidden(i) && '?'}
                    </span>
                  ))}
                </span>
                {r && !hidden(i) ? (
                  <Pegs clue={r.clue} slots={slots} animate={i === rows.length - 1} />
                ) : (
                  <Pegs clue={{ exact: 0, near: 0 }} slots={slots} />
                )}
              </div>
            );
          })}
        </div>
        {note && (
          <div key={note.id} className="pz-warn">
            {note.text}
          </div>
        )}
      </div>
      <div className="sc-info">
        {showLeft ? (
          <b key={possible.length}>{t.left(possible.length)}</b>
        ) : (
          <b>{t.tries(TRIES - rows.length)}</b>
        )}
        <span>{rules}</span>
      </div>
      <div className="sc-input">
        {input.map((g, i) => (
          <button
            key={i}
            type="button"
            aria-label={t.slot(i + 1)}
            className={`sc-slot${slot === i && !busy ? ' on' : ''}${spin ? ' spin' : ''}`}
            onPointerDown={(e) => press(e, () => tapSlot(i))}
          >
            {g !== null && (
              <span key={g} className="sc-in">
                <Gem g={g} />
              </span>
            )}
          </button>
        ))}
        <button
          type="button"
          className={`sc-go${full && !busy ? ' live' : ''}`}
          disabled={!full || busy}
          onPointerDown={(e) => press(e, submit)}
        >
          🔓 {t.go}
        </button>
      </div>
      <div className={`sc-tray${marking ? ' marking' : ''}`}>
        {Array.from({ length: gems }, (_, g) => (
          <button
            key={g}
            type="button"
            aria-label={t.gems[g]}
            className={`sc-pick${crossed.includes(g) ? ' crossed' : ''}`}
            onPointerDown={(e) => press(e, () => tapGem(g))}
          >
            <Gem g={g} />
          </button>
        ))}
      </div>
      <div className="pz-tools">
        <button
          type="button"
          className={`pz-btn${marking ? ' on' : ''}`}
          aria-pressed={marking}
          disabled={!!end}
          onPointerDown={(e) =>
            press(e, () => {
              setMarking((m) => !m);
              ctx.audio.play('tap');
            })
          }
        >
          ✏️ {marking ? t.marking : t.mark}
        </button>
        <button type="button" className="pz-btn" disabled={busy} onPointerDown={(e) => press(e, clear)}>
          🧹 {t.clear}
        </button>
      </div>
      {end && (
        // Covers the whole safe: the last guess would give the code away to the next player.
        <div className={`sc-cover ${end.opened ? 'good' : 'bad'}`}>
          {end.opened && (
            <div className="sc-loot" aria-hidden>
              {['💎', '💰', '👑', '🪙', '💍', '🪙', '💎', '🪙', '💰', '🪙'].map((x, i) => (
                <span
                  key={i}
                  style={{ left: `${6 + ((i * 37) % 86)}%`, animationDelay: `${350 + i * 110}ms` }}
                >
                  {x}
                </span>
              ))}
            </div>
          )}
          <div className="sc-cover-icon">{end.opened ? '🎉' : end.timeUp ? '⏰' : '🔒'}</div>
          <div className="sc-cover-title">{end.opened ? t.opened : end.timeUp ? t.timeUp : t.failed}</div>
          <div className="sc-cover-pts">+{end.pts}</div>
          {end.opened && (
            <div>
              {t.used(end.rows.length)} · {t.ranks[rankOf(end.rows.length)]}
            </div>
          )}
          {secret && <div className="sc-secret">{t.secret}</div>}
        </div>
      )}
    </div>
  );
}
