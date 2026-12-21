import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import { audioContext } from '@/core/services';
import { useGameOrientation } from '../_shared/hooks';
import { lookupPreviews, type Preview } from '../_shared/itunes';
import { pickSongs } from '../_shared/music';
import type { GameAppProps } from '../_shared/react';
import { songPool, type Song } from '../_shared/songs';
import { ZoneBox } from '../_shared/ZoneBox';
import { SnippetPlayer } from './audio';
import {
  LETTERS,
  clipPlayingAt,
  planRound,
  racePoints,
  revealPart,
  timeline,
  turnOrder,
  turnPoints,
  type Difficulty,
  type Mods,
  type Part,
  type RoundPlan,
  type Timeline,
} from './logic';
import { TEXT } from './text';

const FONT = 'Mitr, Kanit, sans-serif';
const BARS = 16;
/** Same screen: time to answer once the last clip has played. */
const RACE_WINDOW_MS = 8000;
/** Pause after an answer so its effect shows before the reveal. */
const ANSWER_BEAT_MS = 750;
const SUMMARY_MS = 3600;
const REPLAY_COST = 3;
const COLORS = ['#ff4d8d', '#38bdf8', '#ffd60a', '#4ade80'] as const;

type Step =
  { kind: 'handoff' } | { kind: 'ready' } | { kind: 'listen' } | { kind: 'reveal' } | { kind: 'summary' };

interface Answer {
  pick: number | null;
  right: boolean;
  pts: number;
  /** Order among right answers (same screen), from 0. */
  order: number;
}

interface Fx {
  id: number;
  pid: string;
  kind: 'ring' | 'confetti' | 'sparks' | 'plus';
  color: string;
  text?: string;
}

/** What is playing: the whole round, one clip again, or the reveal. */
type Playing = { kind: 'round' } | { kind: 'clip'; i: number } | { kind: 'reveal' } | { kind: 'none' };

export function MissingPiece({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const rounds = Number(ctx.settings.rounds ?? '10');
  const difficulty = (ctx.settings.difficulty ?? 'normal') as Difficulty;
  const mods: Mods = {
    shrink: ctx.modifiers.includes('shrink'),
    wonky: ctx.modifiers.includes('wonky'),
    reverse: ctx.modifiers.includes('reverse'),
    noise: ctx.modifiers.includes('noise'),
  };
  const passAndPlay = ctx.mode === 'passAndPlay';
  const race = ctx.mode === 'sameScreen';
  const orientation = useGameOrientation(ctx);
  void orientation; // re-render on rotation so zones follow the device
  const started = life.phase !== 'ready';

  const [turns] = useState(() =>
    passAndPlay ? turnOrder(ctx.players.length, rounds) : turnOrder(1, rounds),
  );
  const [player] = useState(() => new SnippetPlayer());
  const pool = songPool(ctx.settings.songs, ctx.settings.genre);
  // Spare songs in case some previews are missing.
  const [songs, setSongs] = useState<Song[]>(() => pickSongs(ctx.rng, pool, turns.length + 8));
  const [previews, setPreviews] = useState<Map<number, Preview> | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [notice, setNotice] = useState('');

  const [k, setK] = useState(0);
  const [step, setStep] = useState<Step>(passAndPlay ? { kind: 'handoff' } : { kind: 'ready' });
  const [plan, setPlan] = useState<RoundPlan | null>(null);
  const [playing, setPlaying] = useState<Playing>({ kind: 'none' });
  const [now, setNow] = useState(-1);
  const [bars, setBars] = useState<number[]>(() => Array<number>(BARS).fill(0));
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [replays, setReplays] = useState(0);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [streaks, setStreaks] = useState<Record<string, number>>({});
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState<Record<string, number>>({});
  const [raceLeft, setRaceLeft] = useState(1);
  const [clipsDone, setClipsDone] = useState(false);
  const fxSeq = useRef(0);
  const rt = useRef({ clipsEndAt: 0, raceFrom: 0, holeSeen: false, resolved: false, correct: 0, t0: 0 });
  // Without Web Audio (very old browsers, tests) rounds run silently on the game clock.
  const [silent] = useState(() => !audioContext());
  const totalsRef = useRef(totals);

  const turn = turns[Math.min(k, turns.length - 1)]!;
  const song = songs[k];
  const preview = song ? previews?.get(song.itunes) : undefined;
  const tl: Timeline | null = plan ? timeline(plan) : null;
  const active: SessionPlayer[] = race ? [...ctx.players] : [ctx.players[turn.seat]!];
  const zones = ctx.input.layoutZones(race ? ctx.players.length : 1);
  const lastTurn = k + 1 >= turns.length;

  const burst = (pid: string, kind: Fx['kind'], color: string, ms = 1400, text?: string) => {
    const id = ++fxSeq.current;
    setFx((f) => [...f, { id, pid, kind, color, text }]);
    ctx.timer.after(ms, () => setFx((f) => f.filter((x) => x.id !== id)));
  };

  // Look up this game's previews once (needs the internet); keep only songs that have one.
  useEffect(() => {
    let alive = true;
    lookupPreviews(songs.map((s) => s.itunes))
      .then((map) => {
        if (!alive) return;
        setSongs((cur) => cur.filter((s) => map.has(s.itunes)));
        setPreviews(map);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per game (and on retry)
  }, [tries]);

  // Fetch this song and the next ahead of time, so Play starts at once.
  useEffect(() => {
    if (!previews) return;
    for (const s of songs.slice(k, k + 2)) {
      const p = previews.get(s.itunes);
      if (p) void player.load(p.url).catch(() => undefined);
    }
  }, [previews, songs, k, player]);

  useEffect(() => () => player.dispose(), [player]);

  // A pause stops the music; a round that was playing starts again after the break.
  useEffect(() => {
    if (life.phase !== 'paused') return;
    player.stop();
    queueMicrotask(() => {
      setPlaying({ kind: 'none' });
      setStep((s) => (s.kind === 'listen' && !rt.current.resolved ? { kind: 'ready' } : s));
    });
  }, [life.phase, player]);

  // Pass & play: hand the phone over before each turn.
  useEffect(() => {
    if (step.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[turn.seat]!.id).then(() => {
      if (alive) setStep({ kind: 'ready' });
    });
    return () => {
      alive = false;
    };
  }, [step, started, ctx, turn.seat]);

  // The final board, then the results.
  useEffect(() => {
    if (step.kind !== 'summary' || life.phase !== 'running') return;
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    for (const p of ctx.players) burst(p.id, 'confetti', p.color.hex, 3000);
    return ctx.timer.after(SUMMARY_MS, () =>
      ctx.finish(
        resultFromScores(totalsRef.current, { scoreUnit: 'points', stats: { songs: turns.length } }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once at the end
  }, [step, life.phase]);

  const silence = () => {
    player.stop();
    setPlaying({ kind: 'none' });
    setBars(Array<number>(BARS).fill(0));
  };

  const schedule = (parts: Part[], what: Playing) => {
    if (!preview) return;
    setPlaying(what);
    setNow(-1);
    rt.current.t0 = ctx.timer.now();
    if (!silent) player.play(preview.url, parts).catch(() => skipSong());
  };

  /** Start (or restart) this turn's song. Called from a tap, so audio may start. */
  const begin = () => {
    if (!preview || !song) return;
    const p = plan ?? planRound(ctx.rng, difficulty, turn.round, mods, player.duration(preview.url));
    setPlan(p);
    setNotice('');
    Object.assign(rt.current, { clipsEndAt: 0, raceFrom: 0, holeSeen: false, resolved: false });
    setRaceLeft(1);
    setClipsDone(false);
    const tline = timeline(p);
    if (!plan) {
      setAnswers({});
      setReplays(0);
      rt.current.correct = 0;
    }
    // Fetch the cover now so it is there for the reveal.
    if (preview.artwork) new Image().src = preview.artwork;
    setStep({ kind: 'listen' });
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
    schedule([tline.lead, ...tline.noise, tline.tail, ...tline.clips], { kind: 'round' });
  };

  /** A preview that won't load: drop the song and let the next one take its place. */
  const skipSong = () => {
    player.stop();
    setPlaying({ kind: 'none' });
    setPlan(null);
    setSongs((cur) => cur.filter((_, i) => i !== k));
    setNotice(t.skipped);
    setStep({ kind: 'ready' });
  };

  const replayAll = () => {
    if (!tl || rt.current.resolved) return;
    setReplays((r) => r + 1);
    Object.assign(rt.current, { clipsEndAt: 0, raceFrom: 0, holeSeen: false });
    ctx.audio.play('tap');
    schedule([tl.lead, ...tl.noise, tl.tail, ...tl.clips], { kind: 'round' });
  };

  const replayClip = (i: number) => {
    if (!tl || rt.current.resolved) return;
    ctx.audio.play('tap');
    schedule([{ ...tl.clips[i]!, at: 0 }], { kind: 'clip', i });
  };

  /** Show the answer and play the real song through the hole. */
  const resolve = () => {
    const R = rt.current;
    if (R.resolved || !plan) return;
    R.resolved = true;
    // Nobody left out: players who never answered just score nothing.
    setAnswers((a) => {
      const out = { ...a };
      for (const p of active) out[p.id] ??= { pick: null, right: false, pts: 0, order: -1 };
      return out;
    });
    setStep({ kind: 'reveal' });
    schedule([revealPart(plan)], { kind: 'reveal' });
  };

  const answer = (pid: string, pick: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const R = rt.current;
    if (step.kind !== 'listen' || !plan || !tl || R.resolved || answers[pid]) return;
    if (playing.kind === 'round' && now < tl.clipsAt) return;
    const right = pick === plan.answer;
    const secs = R.clipsEndAt ? Math.max(0, e.timeStamp - R.clipsEndAt) / 1000 : 0;
    const streak = right ? (streaks[pid] ?? 0) + 1 : 0;
    const pts = !right ? 0 : race ? racePoints(R.correct) : turnPoints(replays, secs, streak);
    const order = right ? R.correct++ : -1;
    const next = { ...answers, [pid]: { pick, right, pts, order } };
    setAnswers(next);
    setStreaks((s) => ({ ...s, [pid]: streak }));
    if (pts) {
      const nt = { ...totalsRef.current, [pid]: (totalsRef.current[pid] ?? 0) + pts };
      totalsRef.current = nt;
      setTotals(nt);
    }
    const color = ctx.players.find((p) => p.id === pid)!.color.hex;
    if (right) {
      burst(pid, 'confetti', color, 2000);
      burst(pid, 'ring', '#ffd60a');
      burst(pid, 'plus', color, 1500, `+${pts}`);
      ctx.audio.play(order === 0 ? 'win' : 'score');
      ctx.haptics.vibrate('success');
    } else {
      setShake((s) => ({ ...s, [pid]: (s[pid] ?? 0) + 1 }));
      burst(pid, 'sparks', '#f87171');
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
    }
    const done = !race || active.every((p) => next[p.id]);
    if (done) {
      silence();
      ctx.timer.after(ANSWER_BEAT_MS, resolve);
    }
  };

  const advance = () => {
    silence();
    setPlan(null);
    setNow(-1);
    if (lastTurn) return setStep({ kind: 'summary' });
    const nextTurn = turns[k + 1]!;
    setK(k + 1);
    if (passAndPlay && nextTurn.seat !== turn.seat) {
      ctx.turns.next();
      return setStep({ kind: 'handoff' });
    }
    setStep({ kind: 'ready' });
  };

  // Follow the audio clock every frame: progress, equaliser, the hole, the race clock.
  useEffect(() => {
    if (playing.kind === 'none' || life.phase !== 'running') return;
    const R = rt.current;
    return ctx.onFrame(() => {
      const e = silent ? (ctx.timer.now() - R.t0) / 1000 : player.elapsed();
      setNow(e);
      if (!silent) setBars(player.levels(BARS));
      if (playing.kind !== 'round' || !tl) return;
      if (!R.holeSeen && e >= tl.hole.at) {
        R.holeSeen = true;
        ctx.haptics.vibrate('light');
      }
      if (!R.clipsEndAt && e >= tl.end) {
        R.clipsEndAt = performance.now();
        R.raceFrom = ctx.timer.now();
        setClipsDone(true);
      }
      if (race && R.clipsEndAt && !R.resolved) {
        // Game time, so the answer window freezes while the game is paused.
        const left = 1 - (ctx.timer.now() - R.raceFrom) / RACE_WINDOW_MS;
        setRaceLeft(Math.max(0, left));
        if (left <= 0) resolve();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts with each schedule
  }, [playing, life.phase, plan]);

  // ---------------------------------------------------------------------------

  const phase = !tl
    ? 'idle'
    : playing.kind === 'reveal'
      ? 'reveal'
      : playing.kind === 'clip'
        ? 'answer'
        : now < tl.hole.at
          ? 'lead'
          : now < tl.tail.at
            ? 'hole'
            : now < tl.tail.at + tl.tail.dur
              ? 'tail'
              : now < tl.clipsAt
                ? 'wait'
                : now < tl.end
                  ? 'clips'
                  : 'answer';
  const sounding =
    !tl || playing.kind === 'reveal' || playing.kind === 'none'
      ? -1
      : playing.kind === 'clip'
        ? now >= 0 && now < tl.clips[playing.i]!.dur / tl.clips[playing.i]!.rate
          ? playing.i
          : -1
        : clipPlayingAt(tl, now);
  const open = step.kind === 'listen' && (phase === 'clips' || phase === 'answer');
  const loud = bars.reduce((a, b) => a + b, 0) / BARS;
  const summary = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([id, total], _i, all) => ({ id, total, place: all.findIndex((x) => x[1] === total) + 1 }));

  return (
    <div
      data-full-motion
      className={phase === 'hole' ? 'mp-root mp-silent' : 'mp-root'}
      // Dev builds expose the answer for automated play-testing.
      data-answer={import.meta.env.DEV ? plan?.answer : undefined}
      style={{ '--loud': loud.toFixed(3) } as CSSProperties}
    >
      <style>{CSS}</style>
      <div className={`mp-vinyl${playing.kind !== 'none' && phase !== 'hole' ? ' spin' : ''}`} />
      <div className="mp-glow" />
      {zones.map((zone) => {
        const p = active[zone.index] ?? ctx.players[zone.index]!;
        const mine = answers[p.id];
        const my = fx.filter((f) => f.pid === p.id);
        const sh = shake[p.id] ?? 0;
        const streak = streaks[p.id] ?? 0;
        return (
          <ZoneBox
            key={p.id}
            zone={zone}
            style={{
              borderRadius: race ? 18 : 0,
              border: race ? `3px solid ${p.color.hex}` : undefined,
              boxSizing: 'border-box',
            }}
          >
            <div className={`mp-pad${sh ? (sh % 2 ? ' mp-shake' : ' mp-shake2') : ''}`}>
              {/* Header: who, which song, points, streak */}
              <div className="mp-head">
                <span style={{ color: p.color.hex, fontWeight: 700 }}>● {p.name}</span>
                {started && step.kind !== 'summary' && (
                  <span className="mp-chip">{t.round(turn.round + 1, rounds)}</span>
                )}
                <span className="mp-chip" style={{ color: '#fde047' }}>
                  {totals[p.id] ?? 0} {t.pts}
                </span>
                {streak > 1 && (
                  <span key={`s${streak}`} className="mp-streak">
                    🔥 {t.streak(streak)}
                  </span>
                )}
              </div>

              {!started ? (
                <div className="mp-howto">
                  <div style={{ fontSize: 'clamp(40px, 20cqmin, 90px)' }}>🧩</div>
                  {race ? t.raceHowTo : t.howTo}
                </div>
              ) : failed ? (
                <div className="mp-howto">
                  <div style={{ fontSize: 'clamp(36px, 16cqmin, 70px)' }}>📡</div>
                  {t.offline}
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 10 }}>
                    <button type="button" className="mp-btn" onClick={() => setTries(tries + 1)}>
                      {t.retry}
                    </button>
                    <button
                      type="button"
                      className="mp-btn ghost"
                      onClick={() => ctx.finish(resultFromScores(totalsRef.current, { scoreUnit: 'points' }))}
                    >
                      {t.endNow}
                    </button>
                  </div>
                </div>
              ) : !previews || !preview || !song ? (
                step.kind === 'summary' ? null : (
                  <div className="mp-howto">
                    <div className="mp-bounce" style={{ fontSize: 'clamp(36px, 16cqmin, 70px)' }}>
                      🎵
                    </div>
                    {t.loading}
                  </div>
                )
              ) : step.kind === 'summary' ? (
                <div className="mp-final">
                  <div style={{ fontSize: 'clamp(20px, 8cqmin, 36px)', color: '#fde047' }}>🏆 {t.final}</div>
                  {summary.map((row, i) => {
                    const pl = ctx.players.find((x) => x.id === row.id)!;
                    return (
                      <div
                        key={row.id}
                        className="mp-row"
                        style={{ animationDelay: `${i * 120}ms`, borderColor: pl.color.hex }}
                      >
                        <span>
                          {['🥇', '🥈', '🥉'][row.place - 1] ?? `${row.place}.`} {pl.name}
                        </span>
                        <b style={{ color: '#fde047' }}>{row.total}</b>
                      </div>
                    );
                  })}
                </div>
              ) : step.kind === 'handoff' ? null : step.kind === 'ready' ? (
                <div className="mp-ready">
                  {notice && <div className="mp-notice">{notice}</div>}
                  {(!race || zone.index === 0) && (
                    <button type="button" className="mp-play" onClick={begin}>
                      {t.play}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* What is happening right now */}
                  <div
                    key={`${phase}${mine ? (mine.right ? 'r' : 'w') : ''}`}
                    className={`mp-status ${phase}`}
                  >
                    {mine || step.kind === 'reveal'
                      ? mine?.right
                        ? `🎉 ${t.right}`
                        : !mine || mine.pick === null
                          ? `⏰ ${t.timeUp}`
                          : race && step.kind === 'listen'
                            ? `🔒 ${t.locked}`
                            : `💥 ${t.wrong}`
                      : phase === 'lead'
                        ? t.lead
                        : phase === 'hole'
                          ? `🤫 ${t.hole}`
                          : phase === 'tail'
                            ? t.tail
                            : phase === 'wait'
                              ? t.wait
                              : phase === 'clips'
                                ? t.clips
                                : t.pick}
                  </div>

                  <Track tl={tl!} now={now} phase={phase} revealed={step.kind === 'reveal'} plan={plan!} />
                  {step.kind === 'listen' && <Equaliser bars={bars} color={p.color.hex} />}

                  {/* The four pieces */}
                  <div className="mp-grid">
                    {plan!.clips.map((c, i) => {
                      const isAnswer = i === plan!.answer;
                      const picked = mine?.pick === i;
                      const reveal = step.kind === 'reveal';
                      const cls = [
                        'mp-clip',
                        sounding === i ? 'on' : '',
                        open && !mine ? 'live' : '',
                        picked ? (mine!.right ? 'right' : 'wrong') : '',
                        reveal && isAnswer ? 'answer' : '',
                        reveal && !isAnswer && !picked ? 'dim' : '',
                      ].join(' ');
                      return (
                        <button
                          key={i}
                          type="button"
                          className={cls}
                          disabled={!open || !!mine}
                          onPointerDown={(e) => answer(p.id, i, e)}
                          style={{ '--c': COLORS[i], animationDelay: `${i * 70}ms` } as CSSProperties}
                        >
                          <b>{LETTERS[i]}</b>
                          {(c.reverse || c.rate !== 1) && (
                            <small>
                              {c.reverse ? `⏪ ${t.backwards}` : ''}
                              {c.reverse && c.rate !== 1 ? ' · ' : ''}
                              {c.rate !== 1 ? `${t.speed(c.rate)} ×${c.rate}` : ''}
                            </small>
                          )}
                          {sounding === i && (
                            <span className="mp-mini">
                              {bars.slice(2, 7).map((b, j) => (
                                <i key={j} style={{ height: `${20 + b * 80}%` }} />
                              ))}
                            </span>
                          )}
                          {reveal && isAnswer && <span className="mp-piece">🧩</span>}
                          {race &&
                            reveal &&
                            ctx.players
                              .filter((x) => answers[x.id]?.pick === i)
                              .map((x) => (
                                <span
                                  key={x.id}
                                  className="mp-dot"
                                  style={{ background: x.color.hex }}
                                  title={x.name}
                                />
                              ))}
                        </button>
                      );
                    })}
                  </div>

                  {/* Replays (solo / pass & play), the race clock, or the reveal */}
                  {step.kind === 'listen' && !race && phase === 'answer' && !mine && (
                    <div className="mp-tools">
                      {plan!.clips.map((_, i) => (
                        <button key={i} type="button" className="mp-small" onClick={() => replayClip(i)}>
                          🔊 {LETTERS[i]}
                        </button>
                      ))}
                      <button type="button" className="mp-small sun" onClick={replayAll}>
                        {t.replay(REPLAY_COST)}
                      </button>
                    </div>
                  )}
                  {step.kind === 'listen' && race && clipsDone && (
                    <div className="mp-timer">
                      <i style={{ width: `${raceLeft * 100}%` }} />
                    </div>
                  )}
                  {step.kind === 'listen' && race && mine && <div className="mp-wait">{t.waiting}</div>}

                  {step.kind === 'reveal' && (
                    <div className="mp-reveal">
                      {preview.artwork && <img src={preview.artwork} alt="" className="mp-art" />}
                      <div style={{ minWidth: 0 }}>
                        <div className="mp-title">{song.title}</div>
                        <div className="mp-artist">
                          {song.artist}
                          {song.year ? ` · ${song.year}` : ''}
                        </div>
                        {!mine?.right && <div className="mp-was">{t.answerWas(LETTERS[plan!.answer]!)}</div>}
                        {mine?.right && (
                          <div className="mp-was" style={{ color: '#fde047' }}>
                            +{mine.pts} {t.pts}
                            {race && mine.order >= 0 ? ` ${['🥇', '🥈', '🥉'][mine.order] ?? ''}` : ''}
                          </div>
                        )}
                      </div>
                      {race && zone.index === 0 && (
                        <button type="button" className="mp-btn" onClick={advance}>
                          {lastTurn ? t.finish : t.next}
                        </button>
                      )}
                    </div>
                  )}
                  {step.kind === 'reveal' && !race && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button type="button" className="mp-btn" onClick={advance}>
                        {lastTurn ? t.finish : t.next}
                      </button>
                      {preview.link && !race && (
                        <a className="mp-link" href={preview.link} target="_blank" rel="noreferrer">
                          {t.apple}
                        </a>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bursts */}
            {my.map((f) =>
              f.kind === 'ring' ? (
                <div key={f.id} className="mp-ring" style={{ borderColor: f.color }} />
              ) : f.kind === 'plus' ? (
                <div key={f.id} className="mp-plus" style={{ color: f.color }}>
                  {f.text}
                </div>
              ) : (
                <div key={f.id} className="mp-burst">
                  {Array.from({ length: f.kind === 'confetti' ? 40 : 16 }, (_, i) => {
                    const n = f.kind === 'confetti' ? 40 : 16;
                    const a = (i / n) * Math.PI * 2;
                    const d = f.kind === 'confetti' ? 40 + (i % 5) * 9 : 24 + (i % 3) * 8;
                    return (
                      <i
                        key={i}
                        style={
                          {
                            '--dx': `${Math.cos(a) * d}cqmin`,
                            '--dy': `${Math.sin(a) * d}cqmin`,
                            background:
                              f.kind === 'confetti'
                                ? ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'][i % 5]
                                : f.color,
                            borderRadius: f.kind === 'confetti' && i % 2 ? 1 : '50%',
                            animationDelay: `${(i % 4) * 30}ms`,
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                </div>
              ),
            )}
            {my.some((f) => f.kind === 'confetti') && <div className="mp-shine" />}
            {mine && !mine.right && step.kind === 'listen' && <div key={`x${sh}`} className="mp-flash" />}
          </ZoneBox>
        );
      })}
    </div>
  );
}

/** The song as a strip: before the hole, the hole, after it. The playhead follows the audio. */
function Track({
  tl,
  now,
  phase,
  revealed,
  plan,
}: {
  tl: Timeline;
  now: number;
  phase: string;
  revealed: boolean;
  plan: RoundPlan;
}) {
  const total = tl.tail.at + tl.tail.dur;
  const pct = (x: number) => `${(x / total) * 100}%`;
  // In the reveal the real song plays from 2.5 s before the hole.
  const revealStart = tl.hole.at - (plan.gapAt - Math.max(0, plan.gapAt - 2.5));
  const head = revealed ? revealStart + now : now;
  const showHead = revealed ? now >= 0 : phase === 'lead' || phase === 'hole' || phase === 'tail';
  return (
    <div className="mp-track">
      <div className="mp-seg" style={{ left: 0, width: pct(tl.hole.at) }} />
      <div
        className={`mp-hole${phase === 'hole' ? ' now' : ''}${revealed ? ' filled' : ''}`}
        style={{ left: pct(tl.hole.at), width: pct(tl.hole.dur) }}
      >
        {revealed ? '🧩' : '?'}
      </div>
      <div className="mp-seg" style={{ left: pct(tl.tail.at), width: pct(tl.tail.dur) }} />
      {showHead && <div className="mp-head-line" style={{ left: pct(Math.max(0, Math.min(total, head))) }} />}
    </div>
  );
}

function Equaliser({ bars, color }: { bars: number[]; color: string }) {
  return (
    <div className="mp-eq">
      {bars.map((b, i) => (
        <i
          key={i}
          style={{
            height: `${6 + b * 94}%`,
            background: `linear-gradient(to top, ${color}, #ffd60a)`,
            boxShadow: b > 0.55 ? `0 0 10px ${color}` : undefined,
          }}
        />
      ))}
    </div>
  );
}

const CSS = `
.mp-root { position: absolute; inset: 0; overflow: hidden; font-family: ${FONT}; color: #fff; user-select: none;
  background: radial-gradient(ellipse at 50% 35%, #3b1366 0%, #1a0b33 55%, #08040f 100%); transition: filter .25s; }
.mp-root.mp-silent { filter: saturate(.25) brightness(.8); }
.mp-vinyl { position: absolute; left: 50%; top: 50%; width: 140vmin; height: 140vmin; margin: -70vmin; border-radius: 50%; pointer-events: none; opacity: .16;
  background: repeating-radial-gradient(circle, #000 0 3px, #2a1745 3px 5px), radial-gradient(circle, #ff4d8d 0 9%, transparent 9.5%);
  background-blend-mode: screen; animation: mp-spin 9s linear infinite paused; }
.mp-vinyl.spin { animation-play-state: running; }
.mp-glow { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle at 50% 45%, rgba(255,77,141,calc(var(--loud) * .55)), transparent 60%); }
.mp-pad { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: safe center; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; gap: 2.2cqmin; padding: 3cqmin; box-sizing: border-box; text-align: center; }
.mp-head { display: flex; gap: 6px; align-items: center; justify-content: center; flex-wrap: wrap; font-size: clamp(12px, 4cqmin, 19px); }
.mp-chip { padding: 1px 8px; border-radius: 10px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); white-space: nowrap; }
.mp-streak { padding: 1px 8px; border-radius: 10px; background: linear-gradient(#ff8a00,#e52e2e); font-weight: 700; animation: mp-pop .4s cubic-bezier(.3,1.8,.5,1) both, mp-flame .6s ease-in-out .4s infinite alternate; }
.mp-howto { font-size: clamp(15px, 5.4cqmin, 26px); max-width: 92%; line-height: 1.4; }
.mp-bounce { animation: mp-bob .8s ease-in-out infinite alternate; }
.mp-ready { display: flex; flex-direction: column; align-items: center; gap: 3cqmin; }
.mp-notice { font-size: clamp(12px, 4cqmin, 17px); color: #fca5a5; }
.mp-play { width: clamp(120px, 44cqmin, 220px); height: clamp(120px, 44cqmin, 220px); border-radius: 50%; border: 4px solid #fff; cursor: pointer; touch-action: manipulation;
  font-family: ${FONT}; font-size: clamp(20px, 8cqmin, 38px); font-weight: 800; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.4);
  background: radial-gradient(circle at 35% 30%, #ff9cc2, #ff4d8d 55%, #a3124a); box-shadow: 0 6px 0 rgba(0,0,0,.45); animation: mp-pulse 1s ease-in-out infinite; position: relative; }
.mp-play::after { content: ''; position: absolute; inset: -12px; border-radius: 50%; border: 3px solid #ff4d8d; animation: mp-halo 1.3s ease-out infinite; }
.mp-status { font-size: clamp(15px, 6cqmin, 30px); font-weight: 700; animation: mp-pop .35s cubic-bezier(.3,1.8,.5,1) both; text-shadow: 0 0 14px rgba(255,77,141,.6); }
.mp-status.hole { color: #fde047; animation: mp-pop .35s cubic-bezier(.3,1.8,.5,1) both, mp-glitch .18s steps(2) .35s infinite; }
.mp-track { position: relative; width: 88%; height: clamp(14px, 5cqmin, 26px); }
.mp-seg { position: absolute; top: 25%; bottom: 25%; border-radius: 8px; background: linear-gradient(90deg, #ff4d8d, #a855f7); box-shadow: 0 0 10px rgba(255,77,141,.5); }
.mp-hole { position: absolute; top: -20%; bottom: -20%; display: grid; place-items: center; border-radius: 8px; border: 2px dashed #fde047; color: #fde047; font-weight: 800; font-size: clamp(11px, 4cqmin, 18px); background: rgba(253,224,71,.08); }
.mp-hole.now { animation: mp-throb .35s ease-in-out infinite alternate; background: rgba(253,224,71,.3); }
.mp-hole.filled { border-style: solid; background: #fde047; color: #000; animation: mp-snap .5s cubic-bezier(.3,1.8,.5,1) both; box-shadow: 0 0 16px #fde047; }
.mp-head-line { position: absolute; top: -30%; bottom: -30%; width: 3px; margin-left: -1.5px; background: #fff; border-radius: 2px; box-shadow: 0 0 8px #fff; }
.mp-eq { display: flex; align-items: flex-end; gap: 1.2%; width: 70%; height: clamp(26px, 13cqmin, 70px); }
.mp-eq i { flex: 1; border-radius: 3px 3px 1px 1px; transition: height 60ms linear; }
.mp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2.4cqmin; width: 92%; }
.mp-clip { position: relative; height: clamp(54px, 19cqmin, 110px); border-radius: 18px; border: 3px solid var(--c); background: rgba(0,0,0,.35); color: #fff; cursor: pointer; touch-action: none;
  font-family: ${FONT}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; overflow: hidden;
  box-shadow: 0 5px 0 rgba(0,0,0,.45); transition: transform 150ms, background 150ms, opacity 200ms; animation: mp-pop .4s cubic-bezier(.3,1.8,.5,1) both; }
.mp-clip b { font-size: clamp(22px, 9cqmin, 46px); line-height: 1; color: var(--c); text-shadow: 0 0 12px var(--c); }
.mp-clip small { font-size: clamp(9px, 3cqmin, 13px); opacity: .85; }
.mp-clip:disabled { cursor: default; }
.mp-clip.on { transform: scale(1.07); background: color-mix(in srgb, var(--c) 35%, transparent); box-shadow: 0 0 22px var(--c), 0 5px 0 rgba(0,0,0,.45); }
.mp-clip.on::after { content: ''; position: absolute; inset: 0; border-radius: 15px; border: 3px solid #fff; animation: mp-ripple .7s ease-out infinite; }
.mp-clip.live { animation: mp-pop .4s cubic-bezier(.3,1.8,.5,1) both, mp-wiggle 1.6s ease-in-out .4s infinite; }
.mp-clip.right { background: #16a34a; border-color: #bbf7d0; transform: scale(1.08); }
.mp-clip.wrong { background: #b91c1c; border-color: #fecaca; animation: mp-shake .4s linear; }
.mp-clip.answer { background: linear-gradient(135deg, #fde047, #f59e0b); border-color: #fff; animation: mp-snap .5s cubic-bezier(.3,1.8,.5,1) both, mp-shimmer 1.2s ease-in-out .5s infinite; }
.mp-clip.answer b { color: #000; text-shadow: none; }
.mp-clip.dim { opacity: .35; }
.mp-mini { position: absolute; bottom: 6px; left: 50%; transform: translateX(-50%); display: flex; align-items: flex-end; gap: 2px; height: 26%; width: 30%; }
.mp-mini i { flex: 1; background: #fff; border-radius: 2px; }
.mp-piece { position: absolute; right: 6px; top: 4px; font-size: clamp(14px, 5cqmin, 24px); animation: mp-drop .6s cubic-bezier(.3,1.8,.5,1) .15s both; }
.mp-dot { position: absolute; bottom: 6px; width: 12px; height: 12px; border-radius: 50%; border: 2px solid #fff; }
.mp-dot:nth-of-type(1) { left: 8px } .mp-dot:nth-of-type(2) { left: 24px } .mp-dot:nth-of-type(3) { left: 40px } .mp-dot:nth-of-type(4) { left: 56px }
.mp-tools { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; animation: mp-pop .35s ease-out both; }
.mp-small { font-family: ${FONT}; font-size: clamp(12px, 3.8cqmin, 16px); padding: 5px 10px; border-radius: 12px; border: 2px solid rgba(255,255,255,.5); background: rgba(255,255,255,.1); color: #fff; cursor: pointer; touch-action: manipulation; }
.mp-small.sun { background: #ffd60a; color: #231942; border-color: #fff; }
.mp-timer { width: 80%; height: 8px; border-radius: 4px; background: rgba(255,255,255,.15); overflow: hidden; }
.mp-timer i { display: block; height: 100%; background: linear-gradient(90deg, #f87171, #fde047); }
.mp-wait { font-size: clamp(12px, 4cqmin, 17px); opacity: .7; animation: mp-blink 1s ease-in-out infinite; }
.mp-reveal { display: flex; align-items: center; gap: 3cqmin; max-width: 92%; text-align: left; animation: mp-pop .45s cubic-bezier(.3,1.6,.5,1) both; }
.mp-art { width: clamp(56px, 22cqmin, 130px); height: clamp(56px, 22cqmin, 130px); border-radius: 12px; border: 3px solid #fff; box-shadow: 0 0 20px rgba(255,77,141,.6); animation: mp-flipin .7s cubic-bezier(.3,1.4,.5,1) both; }
.mp-title { font-size: clamp(15px, 6cqmin, 30px); font-weight: 700; line-height: 1.15; }
.mp-artist { font-size: clamp(11px, 4cqmin, 18px); opacity: .75; }
.mp-was { font-size: clamp(12px, 4cqmin, 18px); margin-top: 2px; color: #fca5a5; font-weight: 700; }
.mp-btn { font-family: ${FONT}; font-size: clamp(15px, 5.4cqmin, 24px); padding: 8px 18px; border-radius: 16px; border: 3px solid #fff; background: #ff4d8d; color: #fff; box-shadow: 0 4px 0 rgba(0,0,0,.45); cursor: pointer; touch-action: manipulation; }
.mp-btn.ghost { background: rgba(255,255,255,.12); }
.mp-link { font-size: clamp(11px, 3.4cqmin, 14px); color: #c4b5fd; }
.mp-final { display: flex; flex-direction: column; gap: 6px; min-width: 60%; }
.mp-row { display: flex; justify-content: space-between; gap: 16px; padding: 4px 12px; border-radius: 12px; border: 2px solid; background: rgba(0,0,0,.35); font-size: clamp(14px, 5cqmin, 22px); animation: mp-pop .4s cubic-bezier(.3,1.8,.5,1) both; }
.mp-ring { position: absolute; left: 50%; top: 55%; width: 40cqmin; height: 40cqmin; margin: -20cqmin; border-radius: 50%; border: 5px solid; pointer-events: none; animation: mp-ring .7s ease-out both; }
.mp-burst { position: absolute; left: 50%; top: 55%; pointer-events: none; }
.mp-burst i { position: absolute; width: 9px; height: 9px; margin: -4.5px; animation: mp-fly 1.2s cubic-bezier(.2,.8,.3,1) both; }
.mp-plus { position: absolute; left: 50%; top: 45%; transform: translateX(-50%); pointer-events: none; font-weight: 800; font-size: clamp(26px, 12cqmin, 60px); text-shadow: 0 3px 0 #000, 0 0 18px currentColor; animation: mp-rise 1.5s ease-out both; }
.mp-shine { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.35) 50%, transparent 65%); animation: mp-shine 1s ease-out both; }
.mp-flash { position: absolute; inset: 0; pointer-events: none; background: rgba(229,56,59,.35); animation: mp-fade .5s ease-out both; }
.mp-shake { animation: mp-shake .45s linear; }
.mp-shake2 { animation: mp-shake2 .45s linear; }
@keyframes mp-spin { to { transform: rotate(360deg) } }
@keyframes mp-pop { 0% { transform: scale(0); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
@keyframes mp-flame { 100% { filter: brightness(1.35) drop-shadow(0 0 6px #ff8a00) } }
@keyframes mp-bob { 100% { transform: translateY(-10px) rotate(8deg) } }
@keyframes mp-pulse { 50% { transform: scale(1.05) } }
@keyframes mp-halo { 0% { transform: scale(.9); opacity: .9 } 100% { transform: scale(1.35); opacity: 0 } }
@keyframes mp-glitch { 0% { transform: translate(-2px, 1px) skewX(-6deg) } 100% { transform: translate(2px, -1px) skewX(6deg) } }
@keyframes mp-throb { 100% { transform: scaleY(1.25); box-shadow: 0 0 18px #fde047 } }
@keyframes mp-snap { 0% { transform: scale(1.8); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes mp-ripple { 0% { transform: scale(1); opacity: .9 } 100% { transform: scale(1.18); opacity: 0 } }
@keyframes mp-wiggle { 0%, 100% { transform: none } 50% { transform: translateY(-3px) } }
@keyframes mp-shimmer { 50% { filter: brightness(1.3) } }
@keyframes mp-drop { 0% { transform: translateY(-30px) rotate(-40deg); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes mp-blink { 50% { opacity: .35 } }
@keyframes mp-flipin { 0% { transform: rotateY(90deg) scale(.6) } 100% { transform: none } }
@keyframes mp-ring { 0% { transform: scale(.2); opacity: 1 } 100% { transform: scale(1.8); opacity: 0 } }
@keyframes mp-fly { 0% { transform: translate(0,0) scale(1); opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) scale(.4) rotate(360deg); opacity: 0 } }
@keyframes mp-rise { 0% { transform: translate(-50%, 10px) scale(.6); opacity: 0 } 20% { transform: translate(-50%, 0) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, -60px) scale(1); opacity: 0 } }
@keyframes mp-shine { 0% { transform: translateX(-100%) } 100% { transform: translateX(100%) } }
@keyframes mp-fade { 0% { opacity: 1 } 100% { opacity: 0 } }
@keyframes mp-shake { 0%,100% { transform: none } 20% { transform: translateX(-8px) } 40% { transform: translateX(7px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(3px) } }
@keyframes mp-shake2 { 0%,100% { transform: none } 20% { transform: translateX(-8px) } 40% { transform: translateX(7px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(3px) } }
`;
