import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, rememberRecent } from '../_shared/recent';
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
  BOARD_POINTS,
  EN_LENGTH,
  SETTER_POINTS,
  backspace,
  buildResult,
  checkGuess,
  checkSecret,
  keyHints,
  pickAnswers,
  planSteps,
  points,
  score,
  solved,
  split,
  typeChar,
  type Lang,
  type Mark,
  type Problem,
  type Step,
  type Style,
} from './logic';
import { TEXT } from './text';

type Text = (typeof TEXT)['th'];

interface Outcome {
  tries: number | null;
  /** Shared board: who cracked it. */
  by?: number | null;
}

const RECENT_KEY = 'word-crack';
const FLIP_MS = 260;
const SOLO_TIME_MS = 120_000;
const BOARD_TURN_MS = 40_000;

export function WordCrack({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const lang: Lang =
    ctx.settings.lang === 'th' || ctx.settings.lang === 'en' ? ctx.settings.lang : ctx.locale;
  const style: Style = ctx.mode === 'solo' ? 'solo' : ((ctx.settings.style ?? 'same') as Style);
  const rounds = Number(ctx.settings.rounds ?? '3');
  const hard = ctx.modifiers.includes('hard');
  const timed = ctx.modifiers.includes('timer');
  const maxTries = ctx.modifiers.includes('fewTries') ? 5 : 6;
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  const steps = useMemo(() => planSteps(style, rounds, n), [style, rounds, n]);
  const [words] = useState(() => {
    const picked = pickAnswers(ctx.rng, lang, rounds, loadRecent(`${RECENT_KEY}-${lang}`));
    rememberRecent(`${RECENT_KEY}-${lang}`, picked, 400);
    return picked;
  });
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [secrets, setSecrets] = useState<Record<number, string>>({});
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [roundLog, setRoundLog] = useState<Record<number, number | null>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const cracked = useRef(0);

  const step = steps[index]!;
  const answer =
    step.kind === 'play'
      ? style === 'setter'
        ? (secrets[step.round * 100 + step.setter!] ?? '')
        : words[step.round]!
      : '';

  const award = (player: number, pts: number) => {
    if (pts <= 0) return;
    const id = ctx.players[player]!.id;
    const next = { ...totalsRef.current, [id]: (totalsRef.current[id] ?? 0) + pts };
    totalsRef.current = next;
    setTotals(next);
    ctx.reportScore(id, pts);
  };

  const giveTurn = (player: number) => {
    const id = ctx.players[player]!.id;
    for (let i = 0; i < n && ctx.turns.current !== id; i++) ctx.turns.next();
  };

  // Pass & play: hand the phone over (secretly) before each player's own step.
  useEffect(() => {
    if (!started) return;
    const who = step.kind === 'set' ? step.setter : step.player;
    if (who === null || style === 'solo') {
      const go = ctx.timer.after(0, () => setReady(true));
      return go;
    }
    let alive = true;
    giveTurn(who);
    void ctx.turns
      .handoff(ctx.players[who]!.id, { message: step.kind === 'set' ? t.handoffSet : t.handoffPlay })
      .then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one handoff per step
  }, [index, started]);

  const advance = () => {
    setOutcome(null);
    setReady(false);
    if (index + 1 >= steps.length) {
      ctx.finish(buildResult(totalsRef.current, cracked.current));
      return;
    }
    if (step.kind === 'play' && step.lastOfRound) setRoundLog({});
    setIndex(index + 1);
  };

  const onSet = (word: string) => {
    if (step.kind !== 'set') return;
    setSecrets((s) => ({ ...s, [step.round * 100 + step.setter]: word }));
    ctx.audio.play('handoff');
    advance();
  };

  const onDone = (o: Outcome) => {
    if (step.kind !== 'play') return;
    if (o.tries !== null) cracked.current += 1;
    if (style === 'board') {
      if (o.by != null) award(o.by, BOARD_POINTS);
    } else {
      const p = step.player!;
      award(p, points(o.tries, maxTries));
      if (style === 'setter' && o.tries === null) award(step.setter!, SETTER_POINTS);
      setRoundLog((l) => ({ ...l, [p]: o.tries }));
    }
    setOutcome(o);
  };

  if (!started) {
    return (
      <div style={center} data-full-motion>
        <style>{CSS}</style>
        <DemoTiles />
        <Title size={22}>{t.howTo[style]}</Title>
      </div>
    );
  }

  if (!ready) return <div style={center} />;

  const header = (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: SOFT }}>
      <span>{t.puzzle(step.round + 1, rounds)}</span>
      <span>{lang === 'th' ? 'ไทย' : 'English'}</span>
    </div>
  );

  if (step.kind === 'set') {
    return (
      <div style={shell} data-full-motion>
        <style>{CSS}</style>
        {header}
        <SetWord
          key={index}
          ctx={ctx}
          t={t}
          lang={lang}
          running={running}
          solverName={ctx.players[step.solver]!.name}
          onSet={onSet}
        />
      </div>
    );
  }

  if (outcome) {
    return (
      <div style={{ ...center, background: outcome.tries !== null ? '#eafbf1' : PAPER }} data-full-motion>
        <style>{CSS}</style>
        <Reveal
          ctx={ctx}
          t={t}
          style={style}
          step={step}
          answer={answer}
          lang={lang}
          outcome={outcome}
          maxTries={maxTries}
          roundLog={roundLog}
          totals={totals}
          last={index + 1 >= steps.length}
          onNext={advance}
        />
      </div>
    );
  }

  return (
    <div style={shell} data-full-motion>
      <style>{CSS}</style>
      {header}
      <Solver
        key={index}
        ctx={ctx}
        t={t}
        lang={lang}
        answer={answer}
        maxTries={maxTries}
        hard={hard}
        running={running}
        timeLimit={style === 'board' ? null : timed ? SOLO_TIME_MS : null}
        shared={style === 'board'}
        turnTime={style === 'board' && timed ? BOARD_TURN_MS : null}
        firstPlayer={step.round % n}
        player={step.player}
        setterName={step.setter !== undefined ? ctx.players[step.setter]!.name : null}
        giveTurn={giveTurn}
        onDone={onDone}
      />
    </div>
  );
}

interface Row {
  guess: string[];
  marks: Mark[];
}

function Solver({
  ctx,
  t,
  lang,
  answer,
  maxTries,
  hard,
  running,
  timeLimit,
  shared,
  turnTime,
  firstPlayer,
  player,
  setterName,
  giveTurn,
  onDone,
}: {
  ctx: GameAppProps['ctx'];
  t: Text;
  lang: Lang;
  answer: string;
  maxTries: number;
  hard: boolean;
  running: boolean;
  timeLimit: number | null;
  shared: boolean;
  turnTime: number | null;
  firstPlayer: number;
  player: number | null;
  setterName: string | null;
  giveTurn: (p: number) => void;
  onDone: (o: Outcome) => void;
}) {
  const target = useMemo(() => split(answer, lang), [answer, lang]);
  const cols = target.length;
  const [rows, setRows] = useState<Row[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [shake, setShake] = useState(0);
  const [won, setWon] = useState(-1);
  const [turn, setTurn] = useState(firstPlayer);
  const [deadline, setDeadline] = useState<number | null>(null);
  const over = useRef(false);
  const [ended, setEnded] = useState(false);
  const n = ctx.players.length;

  const typed = split(text, lang);
  const hints = useMemo(() => keyHints(rows, target, lang), [rows, target, lang]);
  const finish = (o: Outcome) => {
    if (over.current) return;
    over.current = true;
    setEnded(true);
    ctx.hud.setTimer(null);
    onDone(o);
  };
  const finishRef = useLatest(finish);

  // Shared board: the first guesser of this word.
  useEffect(() => {
    if (shared) giveTurn(firstPlayer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per board
  }, []);

  // Time limits: the whole puzzle (solo styles) or each turn (shared board).
  const limit = shared ? turnTime : timeLimit;
  useEffect(() => {
    if (!limit) return;
    const start = ctx.timer.after(0, () => setDeadline(ctx.timer.now() + limit));
    return start;
  }, [limit, turn, ctx]);
  const turnRef = useLatest(turn);
  useEffect(() => {
    if (deadline === null) return;
    const off = ctx.onFrame((_dt, now) => {
      if (over.current) return;
      const left = deadline - now;
      ctx.hud.setTimer(Math.max(0, left));
      if (left > 0) return;
      setDeadline(null);
      ctx.audio.play('miss');
      if (!shared) {
        finishRef.current({ tries: null });
        return;
      }
      const next = (turnRef.current + 1) % n;
      setTurn(next);
      giveTurn(next);
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
  }, [deadline, ctx, shared, n, finishRef, turnRef, giveTurn]);

  const flash = (p: Problem) => {
    setProblem(p);
    setShake((s) => s + 1);
    ctx.audio.play('miss');
    ctx.haptics.vibrate('error');
    ctx.timer.after(1600, () => setProblem((cur) => (cur === p ? null : cur)));
  };

  const press = (ch: string) => {
    if (!running || busy || over.current) return;
    ctx.audio.play('tap');
    setText((cur) => typeChar(cur, ch, cols, lang));
  };

  const back = () => {
    if (!running || busy || over.current) return;
    setText((cur) => backspace(cur));
  };

  const enter = () => {
    if (!running || busy || over.current) return;
    const p = checkGuess(typed, cols, lang, hard, rows);
    if (p) return flash(p);
    const marks = score(typed, target);
    const nextRows = [...rows, { guess: typed, marks }];
    setRows(nextRows);
    setText('');
    setBusy(true);
    setDeadline(null);
    marks.forEach((m, i) =>
      ctx.timer.after(FLIP_MS * i + FLIP_MS / 2, () => ctx.audio.play(m === 'hit' ? 'score' : 'tick')),
    );
    ctx.timer.after(FLIP_MS * cols + 250, () => {
      setBusy(false);
      if (solved(marks)) {
        setWon(nextRows.length - 1);
        ctx.audio.play('win');
        ctx.haptics.vibrate('success');
        ctx.timer.after(1400, () =>
          finishRef.current({ tries: nextRows.length, by: shared ? turnRef.current : undefined }),
        );
        return;
      }
      if (nextRows.length >= maxTries) {
        ctx.audio.play('miss');
        ctx.timer.after(700, () => finishRef.current({ tries: null, by: null }));
        return;
      }
      if (shared) {
        const next = (turnRef.current + 1) % n;
        setTurn(next);
        giveTurn(next);
      } else if (limit) {
        setDeadline(ctx.timer.now() + Math.max(1000, (deadline ?? ctx.timer.now()) - ctx.timer.now()));
      }
    });
  };

  usePhysicalKeys(lang, { press, back, enter });

  const who = shared ? turn : player;
  const me = who !== null ? ctx.players[who]! : null;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 34 }}>
        {me && (
          <div key={who} className="wc-slide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {shared && <span style={{ color: SOFT, fontSize: 15 }}>{t.turnOf}</span>}
            <Avatar id={me.avatarId} color={me.color.hex} size={30} />
            <span style={{ fontFamily: DISPLAY, fontSize: 20 }}>{me.name}</span>
          </div>
        )}
        {setterName && <span style={{ color: SOFT, fontSize: 13 }}>· {t.secretFrom(setterName)}</span>}
        <span style={{ marginLeft: 'auto', color: SOFT, fontSize: 13 }}>
          {t.tries(rows.length, maxTries)}
        </span>
      </div>

      <div style={{ flex: 1, minHeight: 0, position: 'relative', containerType: 'size' } as CSSProperties}>
        <div
          style={
            {
              '--cols': cols,
              '--rows': maxTries,
              position: 'absolute',
              inset: 0,
              display: 'grid',
              alignContent: 'center',
              justifyContent: 'center',
              gap: 6,
            } as CSSProperties
          }
        >
          {Array.from({ length: maxTries }, (_, r) => {
            const done = rows[r];
            const current = r === rows.length && !ended;
            const cells = done ? done.guess : current ? typed : [];
            return (
              <div
                key={current ? `cur-${shake}` : r}
                className={current && shake ? 'wc-shake' : undefined}
                style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, var(--tile))`, gap: 6 }}
              >
                {Array.from({ length: cols }, (_, c) => {
                  const ch = cells[c] ?? '';
                  const m = done?.marks[c];
                  return (
                    <div
                      key={c}
                      className={
                        m
                          ? `wc-tile wc-flip ${r === won ? 'wc-win' : ''}`
                          : ch
                            ? 'wc-tile wc-typed'
                            : 'wc-tile'
                      }
                      style={
                        {
                          '--to': m ? COLOR[m] : '#fff',
                          '--ink': m ? '#fff' : INK,
                          animationDelay: m
                            ? r === won
                              ? `${FLIP_MS * cols}ms, ${c * 90}ms`
                              : `${c * FLIP_MS}ms`
                            : undefined,
                          fontSize: lang === 'th' ? 'calc(var(--tile) * 0.52)' : 'calc(var(--tile) * 0.5)',
                          borderColor: ch && !m ? INK : m ? 'transparent' : '#d6cfe6',
                        } as CSSProperties
                      }
                    >
                      {ch}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        {problem && (
          <div key={shake} className="wc-toast">
            {t.problem[problem]}
          </div>
        )}
      </div>

      <Keyboard
        lang={lang}
        hints={hints}
        t={t}
        onKey={press}
        onBack={back}
        onEnter={enter}
        disabled={busy || !running}
      />
    </>
  );
}

/** Physical keyboards (desktop, or a phone with a keyboard attached). */
function usePhysicalKeys(
  lang: Lang,
  handlers: { press: (ch: string) => void; back: () => void; enter: () => void },
) {
  const keys = useLatest(handlers);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') keys.current.enter();
      else if (e.key === 'Backspace') keys.current.back();
      else if (lang === 'en' && /^[a-zA-Z]$/.test(e.key)) keys.current.press(e.key.toUpperCase());
      else if (lang === 'th' && /^[ก-๎]$/.test(e.key)) keys.current.press(e.key);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, lang]);
}

function SetWord({
  ctx,
  t,
  lang,
  running,
  solverName,
  onSet,
}: {
  ctx: GameAppProps['ctx'];
  t: Text;
  lang: Lang;
  running: boolean;
  solverName: string;
  onSet: (word: string) => void;
}) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const max = lang === 'en' ? EN_LENGTH : 6;
  const typed = split(text, lang);

  const press = (ch: string) => {
    if (!running) return;
    setProblem(null);
    ctx.audio.play('tap');
    setText((cur) => typeChar(cur, ch, max, lang));
  };
  const back = () => running && setText((cur) => backspace(cur));
  const enter = () => {
    if (!running) return;
    const p = checkSecret(typed, lang);
    if (p) {
      setProblem(p);
      ctx.audio.play('miss');
      return;
    }
    onSet(text);
  };
  usePhysicalKeys(lang, { press, back, enter });

  return (
    <>
      <div style={{ textAlign: 'center' }}>
        <Title size={22}>🤫 {t.setFor(solverName)}</Title>
        <div style={{ color: SOFT, fontSize: 13 }}>{lang === 'th' ? t.setHint : t.setHintEn}</div>
      </div>
      <div style={{ flex: 1, display: 'grid', placeItems: 'center', containerType: 'size' } as CSSProperties}>
        <div style={{ '--cols': max, '--rows': 2, display: 'flex', gap: 6 } as CSSProperties}>
          {Array.from({ length: max }, (_, c) => (
            <div
              key={c}
              className={typed[c] ? 'wc-tile wc-typed' : 'wc-tile'}
              style={{
                fontSize: 'calc(var(--tile) * 0.5)',
                borderColor: typed[c] ? INK : '#d6cfe6',
                borderStyle: lang === 'th' && c >= 4 && !typed[c] ? 'dashed' : 'solid',
              }}
            >
              {typed[c] ?? ''}
            </div>
          ))}
        </div>
        {problem && <div style={{ color: PINK, fontFamily: DISPLAY }}>{t.problem[problem]}</div>}
      </div>
      <Keyboard
        lang={lang}
        hints={{}}
        t={t}
        onKey={press}
        onBack={back}
        onEnter={enter}
        enterLabel={t.setDone}
        disabled={!running}
      />
    </>
  );
}

function Reveal({
  ctx,
  t,
  style,
  step,
  answer,
  lang,
  outcome,
  maxTries,
  roundLog,
  totals,
  last,
  onNext,
}: {
  ctx: GameAppProps['ctx'];
  t: Text;
  style: Style;
  step: Extract<Step, { kind: 'play' }>;
  answer: string;
  lang: Lang;
  outcome: Outcome;
  maxTries: number;
  roundLog: Record<number, number | null>;
  totals: Record<string, number>;
  last: boolean;
  onNext: () => void;
}) {
  // "Same word" style: the word stays hidden until the last player of the round.
  const showWord = style !== 'same' || step.lastOfRound;
  const ok = outcome.tries !== null;
  const me = step.player !== null ? ctx.players[step.player]! : null;
  return (
    <>
      <div className="wc-pop" style={{ fontSize: 64 }}>
        {ok ? '🎉' : '🔒'}
      </div>
      <Title size={30}>
        {style === 'board'
          ? outcome.by != null
            ? t.crackedBy(ctx.players[outcome.by]!.name)
            : t.nobody
          : ok
            ? t.cracked
            : t.failed}
      </Title>
      {me && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Avatar id={me.avatarId} color={me.color.hex} size={32} />
          <span style={{ fontFamily: DISPLAY, fontSize: 18 }}>
            {me.name} · {ok ? t.gotIn(outcome.tries!) : t.missed}{' '}
            <b style={{ color: GREEN }}>{ok ? t.plus(points(outcome.tries, maxTries)) : ''}</b>
          </span>
        </div>
      )}
      {style === 'setter' && !ok && step.setter !== undefined && (
        <div style={{ color: PINK }}>{t.setterGets(ctx.players[step.setter]!.name, SETTER_POINTS)}</div>
      )}
      {showWord ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div style={{ color: SOFT }}>{t.answerWas}</div>
          <div style={{ display: 'flex', gap: 5 }}>
            {split(answer, lang).map((ch, i) => (
              <div
                key={i}
                className="wc-tile wc-flip"
                style={
                  {
                    '--tile': '44px',
                    '--to': GREEN,
                    '--ink': '#fff',
                    animationDelay: `${i * 120}ms`,
                    fontSize: 22,
                    borderColor: 'transparent',
                  } as CSSProperties
                }
              >
                {ch}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ color: SOFT, maxWidth: 280 }}>🤐 {t.hidden}</div>
      )}
      {style === 'same' && step.lastOfRound && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
          {ctx.players.map((p, i) => (
            <span
              key={p.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                background: '#fff',
                borderRadius: 12,
                padding: '3px 8px',
                fontSize: 14,
              }}
            >
              <Avatar id={p.avatarId} color={p.color.hex} size={20} /> {p.name}:{' '}
              {roundLog[i] != null ? `${roundLog[i]}/${maxTries}` : '✗'}
            </span>
          ))}
        </div>
      )}
      {ctx.players.length > 1 && <ScoreStrip players={ctx.players} totals={totals} />}
      <button type="button" onClick={onNext} style={{ ...btn(PINK, '#fff'), minWidth: 200 }}>
        {last ? t.finish : t.next}
      </button>
    </>
  );
}

const COLOR: Record<Mark, string> = { hit: GREEN, near: SUN, miss: '#9b93ad' };

const EN_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r) => [...r]);
/** Thai Kedmanee layout (letters only), with a second page for the shifted letters. */
const TH_ROWS = [
  ['ภ', 'ถ', 'ุ', 'ึ', 'ค', 'ต', 'จ', 'ข', 'ช'],
  ['ไ', 'ำ', 'พ', 'ะ', 'ั', 'ี', 'ร', 'น', 'ย', 'บ', 'ล'],
  ['ฟ', 'ห', 'ก', 'ด', 'เ', '้', '่', 'า', 'ส', 'ว', 'ง'],
  ['ผ', 'ป', 'แ', 'อ', 'ิ', 'ื', 'ท', 'ม', 'ใ', 'ฝ'],
];
const TH_SHIFT_ROWS = [
  ['ู', 'ฎ', 'ฑ', 'ธ', 'ณ', 'ญ', 'ฐ', 'ฅ'],
  ['ฤ', 'ฆ', 'ฏ', 'โ', 'ฌ', '็', '๋', 'ษ', 'ศ', 'ซ'],
  ['ฉ', 'ฮ', '์', '๊', 'ฒ', 'ฬ', 'ฦ', 'ฃ'],
];
/** Combining marks are shown on a dotted circle so they are readable on a key. */
const isMark = (ch: string) => /[ัิ-ฺ็-๎]/.test(ch);

function Keyboard({
  lang,
  hints,
  t,
  onKey,
  onBack,
  onEnter,
  enterLabel,
  disabled,
}: {
  lang: Lang;
  hints: Record<string, Mark>;
  t: Text;
  onKey: (ch: string) => void;
  onBack: () => void;
  onEnter: () => void;
  enterLabel?: string;
  disabled: boolean;
}) {
  const [shift, setShift] = useState(false);
  const rows = lang === 'en' ? EN_ROWS : shift ? TH_SHIFT_ROWS : TH_ROWS;
  const key = (ch: string) => {
    const m = hints[ch];
    return (
      <button
        key={ch}
        type="button"
        disabled={disabled}
        onPointerDown={(e) => {
          e.preventDefault();
          onKey(ch);
        }}
        className="wc-key"
        style={{
          background: m ? COLOR[m] : '#fff',
          color: m ? '#fff' : INK,
          fontSize: lang === 'th' ? 19 : 17,
        }}
      >
        {isMark(ch) ? `◌${ch}` : ch}
      </button>
    );
  };
  const wide = (label: string, onPress: () => void, extra?: CSSProperties) => (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      className="wc-key"
      style={{ flex: 1.6, fontSize: 14, background: '#efeaf7', ...extra }}
    >
      {label}
    </button>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, userSelect: 'none' }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
          {lang === 'en' &&
            i === 2 &&
            wide(enterLabel ?? t.enter, onEnter, { background: PINK, color: '#fff' })}
          {r.map(key)}
          {lang === 'en' && i === 2 && wide('⌫', onBack)}
        </div>
      ))}
      {lang === 'th' && (
        <div style={{ display: 'flex', gap: 4 }}>
          {wide(shift ? 'กขค' : t.shift, () => setShift((s) => !s), shift ? { background: SUN } : undefined)}
          {wide('⌫', onBack)}
          {wide(enterLabel ?? t.enter, onEnter, { background: PINK, color: '#fff', flex: 2.4 })}
        </div>
      )}
    </div>
  );
}

/** Intro: a little row of tiles flipping through the three colours. */
function DemoTiles() {
  const demo: [string, Mark][] = [
    ['W', 'hit'],
    ['O', 'near'],
    ['R', 'miss'],
    ['D', 'hit'],
    ['S', 'near'],
  ];
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {demo.map(([ch, m], i) => (
        <div
          key={i}
          className="wc-tile wc-flip"
          style={
            {
              '--tile': '52px',
              '--to': COLOR[m],
              '--ink': '#fff',
              animationDelay: `${300 + i * FLIP_MS}ms`,
              fontSize: 26,
              borderColor: 'transparent',
            } as CSSProperties
          }
        >
          {ch}
        </div>
      ))}
    </div>
  );
}

/**
 * Tile size fits both the width and the height of the board (container units). The
 * flips and bounces show the result of a guess, so the game root is data-full-motion
 * and keeps them even with Reduce Motion on.
 */
const CSS = `
[data-full-motion] { --tile: min(calc((100cqw - (var(--cols, 5) - 1) * 6px) / var(--cols, 5)), calc((100cqh - (var(--rows, 6) - 1) * 6px) / var(--rows, 6)), 62px); }
.wc-tile { width: var(--tile); height: var(--tile); box-sizing: border-box; border: 3px solid #d6cfe6; border-radius: 12px;
  display: grid; place-items: center; font-family: ${DISPLAY}; font-weight: 600; background: #fff; color: ${INK}; line-height: 1; }
.wc-typed { animation: wc-type 140ms ease-out; }
@keyframes wc-type { 0% { transform: scale(0.8); } 60% { transform: scale(1.1); } 100% { transform: scale(1); } }
.wc-flip { animation: wc-flip ${FLIP_MS * 2}ms ease-in-out both; }
@keyframes wc-flip {
  0% { transform: rotateX(0); background: #fff; color: ${INK}; border-color: ${INK}; }
  49% { transform: rotateX(90deg); background: #fff; color: ${INK}; border-color: ${INK}; }
  50% { transform: rotateX(90deg); background: var(--to); color: var(--ink); border-color: transparent; }
  100% { transform: rotateX(0); background: var(--to); color: var(--ink); border-color: transparent; }
}
.wc-flip.wc-win { animation: wc-flip ${FLIP_MS * 2}ms ease-in-out both, wc-bounce 500ms ease-out both; }
@keyframes wc-bounce { 0%,100% { translate: 0 0; } 40% { translate: 0 -16px; } 70% { translate: 0 3px; } }
.wc-shake { animation: wc-shake 380ms ease-in-out; }
@keyframes wc-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-9px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
.wc-toast { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); background: ${INK}; color: #fff; border-radius: 12px;
  padding: 6px 14px; font-size: 15px; white-space: nowrap; animation: wc-toast 1600ms ease both; pointer-events: none; z-index: 2; }
@keyframes wc-toast { 0% { opacity: 0; translate: 0 -8px; } 10%,80% { opacity: 1; translate: 0 0; } 100% { opacity: 0; } }
.wc-key { flex: 1; min-width: 0; height: 46px; border: 2px solid ${INK}; border-radius: 9px; padding: 0; font-family: ${DISPLAY};
  box-shadow: 0 2px 0 ${INK}; touch-action: manipulation; cursor: pointer; transition: background 300ms, transform 60ms; }
.wc-key:active { transform: translateY(2px); box-shadow: none; }
.wc-key:disabled { opacity: 0.7; }
.wc-slide { animation: wc-slide 360ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
@keyframes wc-slide { 0% { opacity: 0; transform: translateX(40px); } 100% { opacity: 1; transform: none; } }
.wc-pop { animation: wc-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
@keyframes wc-pop { 0% { transform: scale(0) rotate(-20deg); } 100% { transform: scale(1) rotate(0); } }
`;
