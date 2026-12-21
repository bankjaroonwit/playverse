import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { ClipPlayer, PLAIN_FX, lookupPreviews, type ClipFx, type Preview } from '../_shared/itunes';
import {
  CLIP_STAGES,
  STAGE_POINTS,
  addPoints,
  clipOffset,
  musicResult,
  pickSongs,
  soloChoices,
} from '../_shared/music';
import type { GameAppProps } from '../_shared/react';
import { songPool, type Song } from '../_shared/songs';

const T = {
  th: {
    howTo:
      'วางมือถือไว้กลางวง กด "พร้อม!" แล้วเพลงจะเล่นแค่ 2 วิ ใครรู้ก่อนตะโกนชื่อเพลงเลย แล้วแตะชื่อคนที่ตอบถูกให้ได้แต้ม · 2 วิ = 3 แต้ม · 5 วิ = 2 · 10 วิ = 1',
    soloHowTo: 'ฟังเพลง 2 วิ แล้วเลือกชื่อเพลงให้ถูก ฟังเพิ่มได้แต่แต้มลดลง · 2 วิ = 3 แต้ม · 5 วิ = 2 · 10 วิ = 1',
    tinyHowTo: '⚡ ตัวป่วน "แวบเดียว": ฟังแค่ 1 วิ ได้ 4 แต้ม · 3 วิ = 2 · 6 วิ = 1',
    loading: 'กำลังโหลดเพลง…',
    offline: 'โหลดเพลงไม่ได้ — เกมนี้ต้องต่ออินเทอร์เน็ต',
    retry: 'ลองใหม่',
    endNow: 'จบเกม',
    song: (k: number, n: number) => `เพลงที่ ${k}/${n}`,
    ready: '▶ พร้อม!',
    listening: '🎧 ฟังดี ๆ…',
    whoGotIt: (p: number) => `ใครตอบถูก? แตะชื่อ (+${p} แต้ม)`,
    shout: 'รู้แล้วตะโกนชื่อเพลงเลย! แล้วกดเฉลย',
    reveal: '🎯 เฉลย!',
    nobodyRight: 'ไม่มีใครตอบถูก',
    pick: (p: number) => `เพลงอะไร? (+${p} แต้ม)`,
    more: (s: number, p: number) => `▶ ฟัง ${s} วิ (${p} แต้ม)`,
    again: '↺ ฟังซ้ำ',
    giveUp: 'ไม่รู้ · เฉลย',
    gotIt: (name: string, p: number) => `${name} +${p} แต้ม!`,
    right: (p: number) => `ถูกต้อง! +${p} แต้ม`,
    wrong: 'ผิด!',
    nobodyGot: 'ไม่มีใครตอบได้',
    listenOn: '▶ ฟังต่อ (เพลงจริง)',
    next: 'เพลงต่อไป ➜',
    finish: 'ดูผล ➜',
    apple: 'ฟังเต็มใน Apple Music',
    fast: '🐿️ เสียงเร็ว',
    slow: '🐢 เสียงยาน',
    backwards: '⏪ ถอยหลัง',
    muffled: '🧱 เสียงอู้อี้',
    tiny: '⚡ แวบเดียว',
    pts: 'แต้ม',
  },
  en: {
    howTo:
      'Put the phone in the middle and tap "Ready!" — 2 seconds of a song play. Shout the title first, then tap whoever got it. 2 s = 3 pts · 5 s = 2 · 10 s = 1',
    soloHowTo:
      'Hear 2 seconds, then pick the right song. Hear more for fewer points. 2 s = 3 pts · 5 s = 2 · 10 s = 1',
    tinyHowTo: '⚡ Troublemaker "Blink": 1 s is worth 4 · 3 s = 2 · 6 s = 1',
    loading: 'Loading songs…',
    offline: 'Couldn’t load the songs — this game needs the internet',
    retry: 'Retry',
    endNow: 'End game',
    song: (k: number, n: number) => `Song ${k}/${n}`,
    ready: '▶ Ready!',
    listening: '🎧 Listen…',
    whoGotIt: (p: number) => `Who got it? Tap them (+${p})`,
    shout: 'Shout the title, then tap Reveal!',
    reveal: '🎯 Reveal!',
    nobodyRight: 'Nobody got it right',
    pick: (p: number) => `Which song? (+${p})`,
    more: (s: number, p: number) => `▶ Hear ${s} s (${p} pts)`,
    again: '↺ Replay',
    giveUp: 'No idea · reveal',
    gotIt: (name: string, p: number) => `${name} +${p}!`,
    right: (p: number) => `Correct! +${p}`,
    wrong: 'Wrong!',
    nobodyGot: 'Nobody got it',
    listenOn: '▶ Keep listening (the real song)',
    next: 'Next song ➜',
    finish: 'Results ➜',
    apple: 'Full song on Apple Music',
    fast: '🐿️ Sped up',
    slow: '🐢 Slowed down',
    backwards: '⏪ Backwards',
    muffled: '🧱 Muffled',
    tiny: '⚡ Blink',
    pts: 'pts',
  },
};

/** Troublemaker "Blink": much shorter clips, and the first is worth more. */
const TINY_STAGES = [1, 3, 6] as const;
const TINY_POINTS = [4, 2, 1] as const;
const BARS = 18;
const CONFETTI = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

type Step = 'ready' | 'guess' | 'reveal';

interface Fx {
  id: number;
  kind: 'confetti' | 'ring' | 'plus' | 'flash';
  color: string;
  text?: string;
}

export function SongSnap({ ctx, life }: GameAppProps) {
  const t = T[ctx.locale];
  const solo = ctx.mode === 'solo';
  const pool = songPool(ctx.settings.songs, ctx.settings.genre);
  const total = Number(ctx.settings.count ?? '10');
  const mods = {
    wonky: ctx.modifiers.includes('wonky'),
    reverse: ctx.modifiers.includes('reverse'),
    muffle: ctx.modifiers.includes('muffle'),
    tiny: ctx.modifiers.includes('tiny'),
  };
  const stages: readonly number[] = mods.tiny ? TINY_STAGES : CLIP_STAGES;
  const stagePoints: readonly number[] = mods.tiny ? TINY_POINTS : STAGE_POINTS;
  const [player] = useState(() => new ClipPlayer());
  // A few spare songs in case some previews are missing.
  const [songs, setSongs] = useState<Song[]>(() => pickSongs(ctx.rng, pool, total + 10));
  const [previews, setPreviews] = useState<Map<number, Preview> | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [round, setRound] = useState(0);
  const [step, setStep] = useState<Step>('ready');
  const [stage, setStage] = useState(0);
  const [offset, setOffset] = useState(() => clipOffset(ctx.rng));
  const [fx, setFx] = useState<ClipFx>(() => rollFx(ctx.rng, mods));
  const [choices, setChoices] = useState<Song[]>([]);
  const [outcome, setOutcome] = useState<{ id?: string; points: number; wrong?: boolean } | null>(null);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [bars, setBars] = useState<number[]>(() => Array<number>(BARS).fill(0));
  const [spinning, setSpinning] = useState(false);
  const [plays, setPlays] = useState(0);
  const [bursts, setBursts] = useState<Fx[]>([]);
  const [shake, setShake] = useState(0);
  const fxSeq = useRef(0);
  const totals = useRef<Record<string, number>>(Object.fromEntries(ctx.players.map((p) => [p.id, 0])));
  const started = life.phase !== 'ready';
  const song = songs[round];
  const preview = song ? previews?.get(song.itunes) : undefined;

  const burst = (kind: Fx['kind'], color: string, ms = 1500, text?: string) => {
    const id = ++fxSeq.current;
    setBursts((f) => [...f, { id, kind, color, text }]);
    ctx.timer.after(ms, () => setBursts((f) => f.filter((x) => x.id !== id)));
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

  // Fetch the next clip ahead of time so "Ready!" plays at once.
  useEffect(() => {
    if (preview) player.load(preview.url);
  }, [preview, player]);

  // Pausing the game pauses the music; leaving the game stops it.
  useEffect(() => {
    if (life.phase === 'paused') player.pause();
  }, [life.phase, player]);
  useEffect(() => () => player.dispose(), [player]);

  // Equaliser and record follow the real audio.
  useEffect(() => {
    if (life.phase !== 'running') return;
    return ctx.onFrame(() => {
      const on = player.playing;
      setSpinning((s) => (s === on ? s : on));
      if (on) setBars(player.levels(BARS));
      else setBars((b) => (b.some((x) => x > 0) ? Array<number>(BARS).fill(0) : b));
    });
  }, [life.phase, player, ctx]);

  const rounds = Math.min(total, songs.length);

  const play = () => {
    if (!preview || !song) return;
    player.setFx(fx);
    void player.clip(preview.url, offset, stages[0]!).catch(() => undefined);
    if (solo) setChoices(soloChoices(ctx.rng, pool, song));
    setStage(0);
    setPlays((n) => n + 1);
    setStep('guess');
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
  };

  const more = () => {
    const s = Math.min(stage + 1, stages.length - 1);
    setStage(s);
    setPlays((n) => n + 1);
    ctx.audio.play('tap');
    void player.replay(stages[s]!).catch(() => undefined);
  };

  const award = (seat: number | null, wrong = false) => {
    player.pause();
    const points = stagePoints[stage]!;
    if (seat !== null && !wrong) {
      const p = ctx.players[seat]!;
      totals.current = addPoints(totals.current, { [p.id]: points });
      setScores({ ...totals.current });
      ctx.reportScore(p.id, points);
      ctx.audio.play(stage === 0 ? 'win' : 'score');
      ctx.haptics.vibrate('success');
      burst('confetti', p.color.hex, 2200);
      burst('ring', '#ffd60a', 900);
      burst('plus', p.color.hex, 1600, `+${points}`);
      setOutcome({ id: p.id, points });
    } else {
      ctx.audio.play('miss');
      ctx.haptics.vibrate(wrong ? 'heavy' : 'light');
      setShake((n) => n + 1);
      burst('flash', '#e5383b', 600);
      setOutcome({ points: 0, wrong });
    }
    setStep('reveal');
  };

  /** Group mode: show the answer first; points are given after, so nobody can claim early. */
  const reveal = () => {
    player.pause();
    setOutcome(null);
    setStep('reveal');
    ctx.audio.play('bang');
    burst('ring', '#fff', 800);
  };

  const next = () => {
    player.pause();
    if (round + 1 >= rounds) {
      ctx.finish(musicResult(totals.current, rounds));
      return;
    }
    setRound(round + 1);
    setOffset(clipOffset(ctx.rng));
    setFx(rollFx(ctx.rng, mods));
    setOutcome(null);
    setStep('ready');
  };

  const winner = outcome?.id ? ctx.players.find((p) => p.id === outcome.id) : undefined;
  const loud = bars.reduce((a, b) => a + b, 0) / BARS;
  const badges = [
    fx.rate > 1 ? `${t.fast} ×${fx.rate}` : fx.rate < 1 ? `${t.slow} ×${fx.rate}` : '',
    fx.reverse ? t.backwards : '',
    fx.muffle ? t.muffled : '',
    mods.tiny ? t.tiny : '',
  ].filter(Boolean);

  let body: React.ReactNode;
  if (!started) {
    body = (
      <div className="ss-center">
        <div className="ss-bob" style={{ fontSize: 80 }}>
          🎧
        </div>
        <div className="ss-howto">{solo ? t.soloHowTo : t.howTo}</div>
        {mods.tiny && <div className="ss-howto small">{t.tinyHowTo}</div>}
      </div>
    );
  } else if (failed) {
    body = (
      <div className="ss-center">
        <div style={{ fontSize: 60 }}>📡</div>
        <div className="ss-howto">{t.offline}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="ss-btn sun" onClick={() => setTries(tries + 1)}>
            {t.retry}
          </button>
          <button
            type="button"
            className="ss-btn ghost"
            onClick={() => ctx.finish(musicResult(totals.current, round))}
          >
            {t.endNow}
          </button>
        </div>
      </div>
    );
  } else if (!previews || !song || !preview) {
    body = (
      <div className="ss-center">
        <div className="ss-bob" style={{ fontSize: 60 }}>
          🎵
        </div>
        <div className="ss-howto">{t.loading}</div>
      </div>
    );
  } else {
    body = (
      <div className={`ss-stage${shake ? (shake % 2 ? ' ss-shake' : ' ss-shake2') : ''}`}>
        <div className="ss-top">
          <span className="ss-chip">{t.song(round + 1, rounds)}</span>
          {!solo &&
            ctx.players.map((p) => (
              <span key={p.id} className="ss-chip" style={{ borderColor: p.color.hex }}>
                <i style={{ background: p.color.hex }} /> {p.name} <b>{scores[p.id] ?? 0}</b>
              </span>
            ))}
          {solo && (
            <span className="ss-chip" style={{ color: '#fde047' }}>
              {scores[ctx.players[0]!.id] ?? 0} {t.pts}
            </span>
          )}
        </div>
        {badges.length > 0 && step !== 'reveal' && (
          <div className="ss-badges">
            {badges.map((b, i) => (
              <span key={b} className="ss-badge" style={{ animationDelay: `${i * 90}ms` }}>
                {b}
              </span>
            ))}
          </div>
        )}

        {/* The record: a mystery label while guessing, the album cover at the reveal */}
        <div className={`ss-vinyl${spinning ? ' spin' : ''}${step === 'reveal' ? ' shown' : ''}`}>
          <div className="ss-grooves" />
          <div className="ss-label" key={step === 'reveal' ? 'art' : 'q'}>
            {step === 'reveal' && preview.artwork ? <img src={preview.artwork} alt="" /> : <span>?</span>}
          </div>
          {step === 'guess' && spinning && (
            <svg className="ss-timer" viewBox="0 0 100 100" key={plays}>
              <circle cx="50" cy="50" r="47" style={{ animationDuration: `${stages[stage]! / fx.rate}s` }} />
            </svg>
          )}
        </div>
        <div className="ss-eq">
          {bars.map((b, i) => (
            <i
              key={i}
              style={{ height: `${6 + b * 94}%`, boxShadow: b > 0.55 ? '0 0 10px #ff4d8d' : undefined }}
            />
          ))}
        </div>

        {step === 'ready' && (
          <button type="button" onClick={play} className="ss-ready">
            {t.ready}
          </button>
        )}

        {step === 'guess' && (
          <>
            <div className="ss-title" key={`l${plays}`}>
              {t.listening}
            </div>
            {solo ? (
              <div className="ss-choices">
                <b>{t.pick(stagePoints[stage]!)}</b>
                {choices.map((c, i) => (
                  <button
                    key={c.itunes}
                    type="button"
                    className="ss-choice"
                    style={{ animationDelay: `${i * 70}ms` }}
                    onClick={() => award(c.itunes === song.itunes ? 0 : null, c.itunes !== song.itunes)}
                  >
                    <b>{c.title}</b> <span>— {c.artist}</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="ss-hint">{t.shout}</div>
                <button type="button" className="ss-btn pink big" onClick={reveal}>
                  {t.reveal}
                </button>
              </>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="ss-btn sun small" onClick={more}>
                {stage < stages.length - 1 ? t.more(stages[stage + 1]!, stagePoints[stage + 1]!) : t.again}
              </button>
              {solo && (
                <button type="button" className="ss-btn ghost small" onClick={() => award(null)}>
                  {t.giveUp}
                </button>
              )}
            </div>
          </>
        )}

        {step === 'reveal' && (
          <>
            {outcome && (
              <div className={`ss-verdict${winner ? ' good' : ' bad'}`}>
                {winner
                  ? solo
                    ? t.right(outcome.points)
                    : t.gotIt(winner.name, outcome.points)
                  : outcome.wrong
                    ? `💥 ${t.wrong}`
                    : solo
                      ? t.giveUp
                      : t.nobodyGot}
              </div>
            )}
            <div className="ss-answer">
              <div className="ss-song">{song.title}</div>
              <div className="ss-artist">
                {song.artist}
                {song.year ? ` · ${song.year}` : ''}
              </div>
            </div>
            {!outcome ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <b>{t.whoGotIt(stagePoints[stage]!)}</b>
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    maxWidth: 380,
                  }}
                >
                  {ctx.players.map((p, seat) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => award(seat)}
                      className="ss-player"
                      style={{ borderColor: p.color.hex, animationDelay: `${seat * 60}ms` }}
                    >
                      <Avatar id={p.avatarId} color={p.color.hex} size={32} />
                      {p.name}
                    </button>
                  ))}
                </div>
                <button type="button" className="ss-btn ghost small" onClick={() => award(null)}>
                  {t.nobodyRight}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="ss-btn ghost small"
                  onClick={() => void player.playOn().catch(() => undefined)}
                >
                  {t.listenOn}
                </button>
                <button type="button" className="ss-btn pink" onClick={next}>
                  {round + 1 >= rounds ? t.finish : t.next}
                </button>
              </div>
            )}
            {preview.link && (
              <a href={preview.link} target="_blank" rel="noreferrer" className="ss-link">
                {t.apple}
              </a>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="ss-root" data-full-motion style={{ '--loud': loud.toFixed(3) } as CSSProperties}>
      <style>{CSS}</style>
      <div className="ss-glow" />
      <div className="ss-lights" />
      {body}
      {bursts.map((f) =>
        f.kind === 'ring' ? (
          <div key={f.id} className="ss-ring" style={{ borderColor: f.color }} />
        ) : f.kind === 'plus' ? (
          <div key={f.id} className="ss-plus" style={{ color: f.color }}>
            {f.text}
          </div>
        ) : f.kind === 'flash' ? (
          <div key={f.id} className="ss-flash" style={{ background: f.color }} />
        ) : (
          <div key={f.id} className="ss-burst">
            {Array.from({ length: 44 }, (_, i) => {
              const a = (i / 44) * Math.PI * 2;
              const d = 30 + (i % 5) * 8;
              return (
                <i
                  key={i}
                  style={
                    {
                      '--dx': `${Math.cos(a) * d}vmin`,
                      '--dy': `${Math.sin(a) * d}vmin`,
                      background: i % 3 ? CONFETTI[i % 5] : f.color,
                      borderRadius: i % 2 ? 1 : '50%',
                      animationDelay: `${(i % 4) * 30}ms`,
                    } as CSSProperties
                  }
                />
              );
            })}
          </div>
        ),
      )}
      {bursts.some((f) => f.kind === 'confetti') && <div className="ss-shine" />}
    </div>
  );
}

/** This song's troublemaker effects. */
function rollFx(
  rng: GameAppProps['ctx']['rng'],
  mods: { wonky: boolean; reverse: boolean; muffle: boolean },
): ClipFx {
  if (!mods.wonky && !mods.reverse && !mods.muffle) return PLAIN_FX;
  return {
    rate: mods.wonky ? rng.pick([0.75, 1.3]) : 1,
    reverse: mods.reverse && rng.next() < 0.5,
    muffle: mods.muffle,
  };
}

const CSS = `
.ss-root { position: absolute; inset: 0; overflow: hidden; font-family: Kanit, sans-serif; color: #fff; user-select: none;
  background: radial-gradient(ellipse at 50% 30%, #2b1260 0%, #150a33 55%, #07040f 100%); }
.ss-glow { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle at 50% 38%, rgba(255,77,141,calc(var(--loud) * .6)), transparent 60%); }
.ss-lights { position: absolute; inset: -20% -10% auto; height: 70%; pointer-events: none; opacity: .35;
  background: conic-gradient(from 200deg at 20% 0%, transparent 0 20deg, rgba(56,189,248,.5) 25deg, transparent 32deg), conic-gradient(from 130deg at 80% 0%, transparent 0 20deg, rgba(255,77,141,.5) 25deg, transparent 32deg);
  animation: ss-sweep 6s ease-in-out infinite alternate; }
.ss-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 16px; text-align: center; }
.ss-howto { font-family: Mitr, Kanit, sans-serif; font-size: clamp(16px, 4.6vmin, 22px); max-width: 420px; line-height: 1.45; }
.ss-howto.small { font-size: 15px; color: #fde047; }
.ss-bob { animation: ss-bob .8s ease-in-out infinite alternate; }
.ss-stage { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 10px; padding: 10px 12px 16px; overflow-y: auto; text-align: center; }
.ss-top { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; font-size: 14px; }
.ss-chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 10px; border-radius: 999px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.2); white-space: nowrap; }
.ss-chip i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
.ss-chip b { color: #fde047; }
.ss-badges { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
.ss-badge { padding: 2px 10px; border-radius: 999px; background: linear-gradient(#ff8a00, #e52e2e); font-family: Mitr, Kanit, sans-serif; font-size: 13px; animation: ss-pop .4s cubic-bezier(.3,1.8,.5,1) both, ss-wobble 1.4s ease-in-out .4s infinite; }
.ss-vinyl { position: relative; width: clamp(130px, 38vmin, 220px); aspect-ratio: 1; border-radius: 50%; flex: none;
  background: radial-gradient(circle, #111 0 30%, #1b1b1b 31%, #0a0a0a 70%, #222 71%, #000 100%); box-shadow: 0 10px 30px rgba(0,0,0,.6), 0 0 calc(var(--loud) * 60px) rgba(255,77,141,.8); }
.ss-vinyl.spin { animation: ss-spin 1.6s linear infinite; }
.ss-vinyl.shown { animation: ss-spin 6s linear infinite; }
.ss-grooves { position: absolute; inset: 4%; border-radius: 50%; background: repeating-radial-gradient(circle, rgba(255,255,255,.06) 0 1px, transparent 1px 4px); }
.ss-label { position: absolute; inset: 31%; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: radial-gradient(circle at 35% 30%, #ff9cc2, #ff4d8d 60%, #a3124a);
  font-family: Mitr, Kanit, sans-serif; font-size: clamp(26px, 9vmin, 50px); font-weight: 800; animation: ss-flip .6s cubic-bezier(.3,1.5,.5,1) both; }
.ss-label img { width: 100%; height: 100%; object-fit: cover; }
.ss-timer { position: absolute; inset: -6px; width: calc(100% + 12px); height: calc(100% + 12px); transform: rotate(-90deg); pointer-events: none; }
.ss-timer circle { fill: none; stroke: #fde047; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 296; stroke-dashoffset: 0; animation: ss-drain linear both; filter: drop-shadow(0 0 4px #fde047); }
.ss-eq { display: flex; align-items: flex-end; gap: 1.2%; width: min(70vw, 320px); height: clamp(22px, 8vmin, 50px); flex: none; }
.ss-eq i { flex: 1; border-radius: 3px 3px 1px 1px; background: linear-gradient(to top, #ff4d8d, #ffd60a); transition: height 60ms linear; }
.ss-ready { width: clamp(130px, 40vmin, 200px); aspect-ratio: 1; border-radius: 50%; border: 4px solid #fff; cursor: pointer; touch-action: manipulation; position: relative; flex: none;
  font-family: Mitr, Kanit, sans-serif; font-size: clamp(24px, 8vmin, 36px); font-weight: 800; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.4);
  background: radial-gradient(circle at 35% 30%, #ff9cc2, #ff4d8d 55%, #a3124a); box-shadow: 0 6px 0 rgba(0,0,0,.45); animation: ss-pulse 1s ease-in-out infinite; }
.ss-ready::after { content: ''; position: absolute; inset: -12px; border-radius: 50%; border: 3px solid #ff4d8d; animation: ss-halo 1.3s ease-out infinite; }
.ss-title { font-family: Mitr, Kanit, sans-serif; font-size: clamp(20px, 6vmin, 28px); animation: ss-pop .35s cubic-bezier(.3,1.8,.5,1) both; text-shadow: 0 0 14px rgba(255,77,141,.7); }
.ss-hint { color: #c4b5fd; max-width: 300px; }
.ss-choices { display: grid; gap: 8px; width: min(92vw, 400px); }
.ss-choice { font-family: Kanit, sans-serif; text-align: left; padding: 10px 12px; border-radius: 14px; border: 2px solid rgba(255,255,255,.35); background: rgba(255,255,255,.08); color: #fff; font-size: 16px; cursor: pointer; touch-action: manipulation; animation: ss-slide .35s ease-out both; }
.ss-choice span { color: #c4b5fd; font-size: 14px; }
.ss-choice:active { transform: scale(.97); background: rgba(255,255,255,.2); }
.ss-btn { font-family: Mitr, Kanit, sans-serif; font-size: clamp(16px, 5vmin, 20px); padding: 10px 20px; border-radius: 16px; border: 3px solid #fff; color: #fff; box-shadow: 0 4px 0 rgba(0,0,0,.45); cursor: pointer; touch-action: manipulation; background: rgba(255,255,255,.12); }
.ss-btn.pink { background: #ff4d8d; }
.ss-btn.sun { background: #ffd60a; color: #231942; }
.ss-btn.small { font-size: 15px; padding: 7px 14px; }
.ss-btn.big { font-size: clamp(22px, 7vmin, 28px); padding: 12px 30px; animation: ss-pulse 1.1s ease-in-out infinite; }
.ss-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0,0,0,.45); }
.ss-verdict { font-family: Mitr, Kanit, sans-serif; font-size: clamp(22px, 7vmin, 32px); animation: ss-slam .45s cubic-bezier(.2,1.8,.4,1) both; }
.ss-verdict.good { color: #4ade80; text-shadow: 0 0 18px rgba(74,222,128,.7); }
.ss-verdict.bad { color: #f87171; text-shadow: 0 0 18px rgba(248,113,113,.6); }
.ss-answer { animation: ss-pop .5s cubic-bezier(.3,1.6,.5,1) .1s both; }
.ss-song { font-family: Mitr, Kanit, sans-serif; font-size: clamp(22px, 7vmin, 30px); line-height: 1.15; }
.ss-artist { color: #c4b5fd; }
.ss-player { display: inline-flex; align-items: center; gap: 6px; font-family: Mitr, Kanit, sans-serif; font-size: 17px; padding: 6px 14px 6px 6px; border-radius: 16px; border: 3px solid; background: rgba(255,255,255,.1); color: #fff; cursor: pointer; touch-action: manipulation; animation: ss-pop .4s cubic-bezier(.3,1.8,.5,1) both; }
.ss-player:active { transform: scale(.95); }
.ss-link { font-size: 13px; color: #c4b5fd; }
.ss-ring { position: absolute; left: 50%; top: 40%; width: 50vmin; height: 50vmin; margin: -25vmin; border-radius: 50%; border: 6px solid; pointer-events: none; animation: ss-ring .8s ease-out both; }
.ss-burst { position: absolute; left: 50%; top: 40%; pointer-events: none; }
.ss-burst i { position: absolute; width: 10px; height: 10px; margin: -5px; animation: ss-fly 1.4s cubic-bezier(.2,.8,.3,1) both; }
.ss-plus { position: absolute; left: 50%; top: 34%; pointer-events: none; font-family: Mitr, Kanit, sans-serif; font-weight: 800; font-size: clamp(40px, 14vmin, 80px); text-shadow: 0 4px 0 #000, 0 0 24px currentColor; animation: ss-rise 1.6s ease-out both; }
.ss-flash { position: absolute; inset: 0; pointer-events: none; opacity: .4; animation: ss-fade .6s ease-out both; }
.ss-shine { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.3) 50%, transparent 65%); animation: ss-shine 1s ease-out both; }
.ss-shake { animation: ss-shake .45s linear; }
.ss-shake2 { animation: ss-shake2 .45s linear; }
@keyframes ss-sweep { 100% { transform: translateX(6%) rotate(4deg) } }
@keyframes ss-bob { 100% { transform: translateY(-10px) rotate(8deg) } }
@keyframes ss-spin { to { transform: rotate(360deg) } }
@keyframes ss-flip { 0% { transform: rotateY(90deg) scale(.5) } 100% { transform: none } }
@keyframes ss-drain { to { stroke-dashoffset: 296 } }
@keyframes ss-pulse { 50% { transform: scale(1.05) } }
@keyframes ss-halo { 0% { transform: scale(.9); opacity: .9 } 100% { transform: scale(1.35); opacity: 0 } }
@keyframes ss-pop { 0% { transform: scale(0); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
@keyframes ss-wobble { 50% { transform: rotate(-4deg) } }
@keyframes ss-slide { 0% { transform: translateX(-24px); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes ss-slam { 0% { transform: scale(3) rotate(-8deg); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes ss-ring { 0% { transform: scale(.2); opacity: 1 } 100% { transform: scale(1.8); opacity: 0 } }
@keyframes ss-fly { 0% { transform: translate(0,0) scale(1); opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) scale(.4) rotate(360deg); opacity: 0 } }
@keyframes ss-rise { 0% { transform: translate(-50%, 10px) scale(.6); opacity: 0 } 20% { transform: translate(-50%, 0) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, -70px); opacity: 0 } }
@keyframes ss-fade { 100% { opacity: 0 } }
@keyframes ss-shine { 0% { transform: translateX(-100%) } 100% { transform: translateX(100%) } }
@keyframes ss-shake { 0%,100% { transform: none } 20% { transform: translateX(-10px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(3px) } }
@keyframes ss-shake2 { 0%,100% { transform: none } 20% { transform: translateX(-10px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(3px) } }
`;
