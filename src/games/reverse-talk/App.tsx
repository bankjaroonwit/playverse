import { useEffect, useRef, useState } from 'react';
import { resultFromScores } from '@/core/score';
import { useLatest } from '../_shared/hooks';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, pickFresh, rememberRecent } from '../_shared/recent';
import { CSS } from './css';
import { SPEAK_PTS, backwards, peaks, pointsFor, rolesFor, tidy, type Clip } from './logic';
import { TEXT } from './text';
import { playClip, record, type Recording } from './voice';
import { WORDS, type Word } from './words';

const CHOICES = 3;
const MAX_REC_MS = 6000;
const SLOW = 0.7;
const BARS = 36;
const RECENT = 'reverse-talk';

type Step = 'handoff' | 'pick' | 'record' | 'check' | 'guess' | 'reveal';
type Mic = 'idle' | 'opening' | 'on' | 'working';
interface Voice {
  forward: Clip;
  back: Clip;
  bars: number[];
}
interface Playing {
  which: 'forward' | 'back';
  ms: number;
  id: number;
}

export function ReverseTalk({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const { players } = ctx;
  const total = players.length * Number(ctx.settings.rounds ?? '2');
  const limit = Number(ctx.settings.time ?? '60');
  const has = (id: string) => ctx.modifiers.includes(id);
  const once = has('once');

  // Three words to choose from every turn, none of them twice.
  const [deck] = useState<Word[][]>(() => {
    const cat = has('phrase') ? 'phrases' : (ctx.settings.words ?? 'mix');
    const bank = WORDS.filter((w) => (cat === 'mix' ? w.cat !== 'phrases' : w.cat === cat));
    const list = pickFresh(ctx.rng, bank, total * CHOICES, loadRecent(RECENT));
    // More turns than words (many players, one category): start over rather than run out.
    return Array.from({ length: total }, (_, n) =>
      Array.from({ length: CHOICES }, (_, k) => list[(n * CHOICES + k) % list.length]!),
    );
  });
  const [rates] = useState(() =>
    Array.from({ length: total }, () => (has('warp') ? (ctx.rng.chance(0.5) ? 1.55 : 0.66) : 1)),
  );

  const [n, setN] = useState(0);
  const [step, setStep] = useState<Step>('handoff');
  const [word, setWord] = useState<Word | null>(null);
  const [mic, setMic] = useState<Mic>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const [voice, setVoice] = useState<Voice | null>(null);
  const [listens, setListens] = useState(0);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [secs, setSecs] = useState(limit);
  const [winner, setWinner] = useState<string | null>(null);
  const [late, setLate] = useState(false);
  const scores = useRef<Record<string, number>>({});
  const guessed = useRef(0);
  const rec = useRef<Recording | null>(null);
  /** Bumped to make a microphone that is still opening (or decoding) come to nothing. */
  const take = useRef(0);
  const sound = useRef<{ stop(): void } | null>(null);
  const soundId = useRef(0);
  const meter = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  const { speaker, guessers } = rolesFor(players, n);
  const started = life.phase !== 'ready';
  const warp = rates[n]!;

  useEffect(() => {
    if (step !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(rolesFor(players, n).speaker.id, { message: t.secret }).then(() => {
      if (alive) setStep('pick');
    });
    return () => {
      alive = false;
    };
  }, [step, n, started, ctx, players, t]);

  const hush = () => {
    sound.current?.stop();
    sound.current = null;
    soundId.current++;
    setPlaying(null);
  };
  const dropMic = () => {
    take.current++;
    rec.current?.cancel();
    rec.current = null;
    setMic('idle');
  };
  const quit = useLatest(() => {
    dropMic();
    hush();
  });
  // Pausing or leaving lets go of the microphone and stops the clip.
  useEffect(() => {
    if (life.phase === 'paused') quit.current();
  }, [life.phase, quit]);
  useEffect(
    () => () => {
      take.current++;
      rec.current?.cancel();
      sound.current?.stop();
    },
    [],
  );

  const stopRec = async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    const id = ++take.current;
    setMic('working');
    ctx.haptics.vibrate('medium');
    let clip: Clip | null = null;
    try {
      clip = tidy(await r.stop());
    } catch {
      /* the phone could not read its own recording: same advice as for silence */
    }
    if (take.current !== id) return;
    setMic('idle');
    if (!clip) {
      setProblem(t.quiet);
      ctx.audio.play('miss');
      return;
    }
    const back = backwards(clip);
    setVoice({ forward: clip, back, bars: peaks(back, BARS) });
    setStep('check');
    ctx.audio.play('score');
  };
  const startRec = async () => {
    setProblem(null);
    setMic('opening');
    const id = ++take.current;
    try {
      const r = await record();
      if (take.current !== id) return r.cancel();
      rec.current = r;
      setMic('on');
      ctx.haptics.vibrate('heavy');
    } catch (e) {
      if (take.current !== id) return;
      setMic('idle');
      setProblem(e instanceof Error && e.message === 'denied' ? t.denied : t.missing);
      ctx.audio.play('miss');
    }
  };
  const stopLater = useLatest(stopRec);
  useEffect(() => {
    if (mic !== 'on') return;
    const off = ctx.onFrame(() => {
      if (rec.current)
        meter.current?.style.setProperty('--lv', String(Math.min(1, rec.current.level() * 1.8)));
    });
    const cancel = ctx.timer.after(MAX_REC_MS, () => void stopLater.current());
    return () => {
      off();
      cancel();
    };
  }, [mic, ctx, stopLater]);

  const play = (which: 'forward' | 'back', rate = 1) => {
    if (!voice || playing) return;
    const { ms, stop } = playClip(
      which === 'back' ? voice.back : voice.forward,
      rate,
      which === 'back' && has('cave'),
    );
    const id = ++soundId.current;
    sound.current = { stop };
    setPlaying({ which, ms, id });
    ctx.timer.after(ms, () => {
      if (soundId.current === id) setPlaying(null);
    });
  };

  const reveal = (who: string | null, timeUp = false) => {
    if (step !== 'guess') return;
    hush();
    setWinner(who);
    setLate(timeUp);
    setStep('reveal');
    if (who) {
      const give = (id: string, pts: number) => {
        scores.current[id] = (scores.current[id] ?? 0) + pts;
        ctx.reportScore(id, pts);
      };
      give(who, pointsFor(listens));
      give(speaker.id, SPEAK_PTS);
      guessed.current++;
      ctx.audio.play('win');
      ctx.haptics.vibrate('success');
    } else {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
    }
  };
  const timeUp = useLatest(() => reveal(null, true));
  // The clock waits while the clip plays.
  const running = step === 'guess' && !playing;
  const left = useRef(limit * 1000);
  useEffect(() => {
    if (!running) return;
    let shown = Math.ceil(left.current / 1000);
    return ctx.onFrame((dt) => {
      if (left.current <= 0) return;
      left.current -= dt;
      const s = Math.max(0, Math.ceil(left.current / 1000));
      if (s !== shown) {
        shown = s;
        setSecs(s);
        if (s > 0 && s <= 5) ctx.audio.play('tick');
      }
      if (left.current <= 0) timeUp.current();
    });
  }, [running, ctx, timeUp]);

  const next = () => {
    if (leaving.current) return;
    hush();
    dropMic();
    if (n + 1 >= total) {
      leaving.current = true;
      ctx.finish(
        resultFromScores(Object.fromEntries(players.map((p) => [p.id, scores.current[p.id] ?? 0])), {
          scoreUnit: 'points',
          stats: { guessed: guessed.current },
        }),
      );
      return;
    }
    left.current = limit * 1000;
    setSecs(limit);
    setWord(null);
    setVoice(null);
    setProblem(null);
    setListens(0);
    setWinner(null);
    setLate(false);
    ctx.turns.next();
    setN(n + 1);
    setStep('handoff');
  };

  const choose = (w: Word) => {
    setWord(w);
    rememberRecent(RECENT, [w.id], 120);
    setStep('record');
    ctx.audio.play('click');
  };
  const hear = (slow: boolean) => {
    if (playing) return;
    setListens((x) => x + 1);
    play('back', warp * (slow ? SLOW : 1));
    ctx.haptics.vibrate('light');
  };

  if (!started || step === 'handoff')
    return (
      <div className="rt-app">
        <style>{CSS}</style>
        {!started && (
          <div className="rt-body">
            <div className="rt-big">⏪</div>
            <p className="rt-how">{t.howTo}</p>
          </div>
        )}
      </div>
    );

  const winnerPlayer = players.find((p) => p.id === winner);
  const spent = once && listens > 0;
  return (
    <div data-full-motion className="rt-app">
      <style>{CSS}</style>
      <div className="rt-head">
        <span className="rt-who" style={{ color: speaker.color.hex }}>
          ● <span>{speaker.name}</span>
        </span>
        {step === 'guess' && <span className={`rt-chip${secs <= 10 ? ' hurry' : ''}`}>⏱ {secs}</span>}
        <span className="rt-chip">{t.turn(n + 1, total)}</span>
      </div>

      {step === 'pick' && (
        <div className="rt-body">
          <h2>{t.pick}</h2>
          <p>{t.secret}</p>
          {deck[n]!.map((w, i) => (
            <button
              key={w.id}
              type="button"
              className="rt-word"
              style={{ animationDelay: `${i * 90}ms` }}
              onClick={() => choose(w)}
            >
              <small>{t.cats[w.cat]}</small>
              {w[ctx.locale]}
            </button>
          ))}
        </div>
      )}

      {step === 'record' && word && (
        <div className="rt-body">
          <small>{t.yourWord}</small>
          <div className="rt-secret">{word[ctx.locale]}</div>
          <p>{t.cover}</p>
          <div ref={meter} className={`rt-micbox ${mic}`}>
            <i />
            <i />
            <button
              type="button"
              className="rt-mic"
              aria-label={mic === 'on' ? t.recording : t.rec}
              disabled={mic === 'opening' || mic === 'working'}
              onClick={() => void (mic === 'on' ? stopRec() : startRec())}
            >
              {mic === 'on' ? '⏹' : mic === 'idle' ? '🎤' : '⏳'}
            </button>
          </div>
          <b className={mic === 'on' ? 'rt-live' : undefined}>
            {mic === 'on'
              ? t.recording
              : mic === 'opening'
                ? t.opening
                : mic === 'working'
                  ? t.working
                  : t.rec}
          </b>
          {mic === 'on' && <div className="rt-bar" style={{ animationDuration: `${MAX_REC_MS}ms` }} />}
          {problem && (
            <div className="rt-problem">
              {problem}
              <button type="button" className="rt-btn" onClick={next}>
                {t.skip}
              </button>
            </div>
          )}
          <small>{t.private}</small>
        </div>
      )}

      {step === 'check' && (
        <div className="rt-body">
          <div className="rt-big">✅</div>
          <h2>{t.done}</h2>
          <p>{t.middle}</p>
          <button type="button" className="rt-btn main" onClick={() => setStep('guess')}>
            {t.ready} ▶
          </button>
          <button
            type="button"
            className="rt-btn"
            onClick={() => {
              setVoice(null);
              setStep('record');
            }}
          >
            🎤 {t.again}
          </button>
        </div>
      )}

      {step === 'guess' && word && voice && (
        <div className="rt-body">
          <div className="rt-cat">{t.cats[word.cat]}</div>
          <h2>{t.from(speaker.name)}</h2>
          <Wave voice={voice} playing={playing} />
          <button
            type="button"
            className={`rt-btn main huge${playing ? ' busy' : ''}`}
            disabled={!!playing || spent}
            onClick={() => hear(false)}
          >
            {playing ? t.playing : `⏪ ${t.listen}`}
          </button>
          {!once && listens > 0 && (
            <button type="button" className="rt-btn" disabled={!!playing} onClick={() => hear(true)}>
              {t.slow}
            </button>
          )}
          <div key={listens} className="rt-worth">
            {t.worth(pointsFor(listens))}
          </div>
          {listens > 0 ? (
            <>
              <b>{t.who}</b>
              <div className="rt-people">
                {guessers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    style={{ background: p.color.hex, color: p.color.onHex }}
                    onClick={() => reveal(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <button type="button" className="rt-btn" onClick={() => reveal(null)}>
                🏳️ {t.giveUp}
              </button>
            </>
          ) : (
            <small>{t.volume}</small>
          )}
        </div>
      )}

      {step === 'reveal' && word && voice && (
        <div className={`rt-body ${winner ? 'won' : 'lost'}`}>
          {winner && <Confetti />}
          <h2>
            {winnerPlayer ? `🎉 ${t.right(winnerPlayer.name)}` : late ? `⏰ ${t.timeUp}` : `🙈 ${t.nobody}`}
          </h2>
          <small>{t.answer}</small>
          <div className="rt-secret show">{word[ctx.locale]}</div>
          <Wave voice={voice} playing={playing} />
          <div className="rt-pair">
            <button type="button" className="rt-btn" disabled={!!playing} onClick={() => play('forward')}>
              {t.forward}
            </button>
            <button type="button" className="rt-btn" disabled={!!playing} onClick={() => play('back', warp)}>
              {t.backward}
            </button>
          </div>
          {winnerPlayer && (
            <div className="rt-gain">
              <span style={{ background: winnerPlayer.color.hex, color: winnerPlayer.color.onHex }}>
                {winnerPlayer.name} +{pointsFor(listens)}
              </span>
              <span style={{ background: speaker.color.hex, color: speaker.color.onHex }}>
                {speaker.name} +{SPEAK_PTS}
              </span>
            </div>
          )}
          <button type="button" className="rt-btn main" onClick={next}>
            {n + 1 < total ? t.next : t.finish} ▶
          </button>
        </div>
      )}
    </div>
  );
}

/** The backwards clip as bars; a light sweeps across while it plays (from the right for the real voice). */
function Wave({ voice, playing }: { voice: Voice; playing: Playing | null }) {
  return (
    <div key={playing?.id ?? 0} className={`rt-wave${playing ? ` on ${playing.which}` : ''}`} aria-hidden>
      {voice.bars.map((h, i) => {
        const k = playing?.which === 'forward' ? BARS - 1 - i : i;
        return (
          <i
            key={i}
            style={{
              height: `${8 + h * 92}%`,
              animationDelay: playing ? `${(k / BARS) * playing.ms}ms` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

function Confetti() {
  return (
    <div className="rt-confetti" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'][i % 5],
            animationDelay: `${(i % 9) * 90}ms`,
          }}
        />
      ))}
    </div>
  );
}
