import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Avatar } from '@/ui';
import { ClipPlayer, lookupPreviews, type Preview } from '../_shared/itunes';
import { fetchLyrics, lyricPassages, lyricsSearchUrl } from '../_shared/lyrics';
import {
  addPoints,
  djSchedule,
  lyricPoints,
  musicResult,
  pickSongs,
  replacementSong,
} from '../_shared/music';
import type { GameAppProps } from '../_shared/react';
import { songPool, type Song } from '../_shared/songs';
import { FREEZE_MS, freezeTimes, shapeLyrics, type LyricMods } from './logic';

/** How the DJ must deliver the lyrics this round (no singing the tune!). */
const STYLES = {
  th: [
    '🗣️ พูดเนื้อเพลงเฉย ๆ ห้ามมีทำนอง',
    '📰 อ่านเนื้อเพลงเหมือนผู้ประกาศข่าว',
    '🐢 พูดเนื้อเพลงทีละคำ ช้า ๆ',
    '🤫 กระซิบเนื้อเพลง',
    '🤖 พูดเนื้อเพลงเสียงหุ่นยนต์',
    '😭 พูดเนื้อเพลงแบบกำลังร้องไห้',
    '👴 พูดเนื้อเพลงเสียงคนแก่',
  ],
  en: [
    '🗣️ Just say the lyrics — no tune',
    '📰 Read the lyrics like a news anchor',
    '🐢 Say the lyrics one word at a time, slowly',
    '🤫 Whisper the lyrics',
    '🤖 Say the lyrics like a robot',
    '😭 Say the lyrics while “crying”',
    '👴 Say the lyrics in an old person’s voice',
  ],
};

const T = {
  th: {
    howTo:
      'ผลัดกันเป็นดีเจ ดีเจเห็นชื่อเพลงคนเดียว แล้วพูดเนื้อเพลงตามสไตล์ที่ได้ (ห้ามร้องเป็นทำนอง!) คนอื่นแย่งทายชื่อเพลง ยิ่งตอบเร็วยิ่งได้มาก ดีเจได้ +1 เมื่อมีคนทายถูก',
    djMessage: 'คุณเป็นดีเจ! ห้ามให้คนอื่นเห็นจอ',
    dj: (name: string) => `ดีเจ: ${name}`,
    round: (k: number, n: number) => `เพลง ${k}/${n}`,
    secret: 'เพลงลับ (ดีเจดูคนเดียว)',
    style: 'สไตล์รอบนี้',
    swap: (n: number) => `ไม่รู้จักเพลงนี้ · เปลี่ยน (เหลือ ${n})`,
    start: '🎤 เริ่มพูด! (เริ่มจับเวลา)',
    whoGotIt: (p: number) => `ใครทายถูกก่อน? (+${p} แต้ม)`,
    giveUp: 'หมดมุก · เฉลย',
    timeUp: 'หมดเวลา!',
    gotIt: (name: string, p: number) => `${name} +${p} แต้ม · ดีเจ +1`,
    nobodyGot: 'ไม่มีใครทายได้',
    listen: '▶ ฟังเพลงนี้',
    next: 'เพลงต่อไป ➜',
    offline: 'เปิดเพลงไม่ได้ (ไม่มีอินเทอร์เน็ต) แต่เล่นต่อได้ปกติ',
    blocked: 'เพลงนี้ไม่มีตัวอย่างให้ฟัง',
    lyrics: 'ท่อนที่ต้องพูด (ดีเจดูคนเดียว)',
    otherPart: '🔀 ท่อนอื่น',
    lyricsLoading: 'กำลังโหลดเนื้อเพลง…',
    lyricsMissing: 'หาเนื้อเพลงในฐานข้อมูลไม่เจอ',
    lyricsOffline: 'โหลดเนื้อเพลงไม่ได้ (ไม่มีอินเทอร์เน็ต)',
    lyricsSearch: '🔎 ค้นหาเนื้อเพลงในเว็บ',
    freeze: '🥶 หยุด! ห้ามพูด!',
    freezeSub: 'นิ่งไว้จนกว่าจะหาย',
    skipRule: '✂️ ข้ามคำที่ขีดฆ่า พูดแค่คำที่เหลือ',
    backRule: '🔄 อ่านจากท้ายขึ้นต้น',
    bleepRule: '🤐 ตรง ███ ให้พูดว่า "ตื๊ด!"',
    freezeRule: '🥶 ถ้าขึ้นว่า "หยุด!" ต้องเงียบทันที',
    djPlus: 'ดีเจ +1',
    sec: 'วิ',
  },
  en: {
    howTo:
      'Take turns as DJ. Only the DJ sees the song title, then SAYS its lyrics in this round’s style (no singing!). Everyone races to name the song — faster scores more. The DJ gets +1 when someone gets it.',
    djMessage: 'You are the DJ! Keep the screen to yourself',
    dj: (name: string) => `DJ: ${name}`,
    round: (k: number, n: number) => `Song ${k}/${n}`,
    secret: 'Secret song (DJ only)',
    style: 'This round’s style',
    swap: (n: number) => `Don’t know it · swap (${n} left)`,
    start: '🎤 Start talking! (timer starts)',
    whoGotIt: (p: number) => `Who got it first? (+${p})`,
    giveUp: 'Give up · reveal',
    timeUp: 'Time’s up!',
    gotIt: (name: string, p: number) => `${name} +${p} · DJ +1`,
    nobodyGot: 'Nobody got it',
    listen: '▶ Hear this song',
    next: 'Next song ➜',
    offline: 'Can’t play the song (no internet) — the game still works',
    blocked: 'No preview for this song',
    lyrics: 'Lines to say (DJ only)',
    otherPart: '🔀 Another part',
    lyricsLoading: 'Loading lyrics…',
    lyricsMissing: 'No lyrics found in the database',
    lyricsOffline: 'Couldn’t load lyrics (no internet)',
    lyricsSearch: '🔎 Search the lyrics on the web',
    freeze: '🥶 FREEZE! Not a word!',
    freezeSub: 'Stay silent until it’s gone',
    skipRule: '✂️ Skip the crossed-out words, say only the rest',
    backRule: '🔄 Read from the end to the start',
    bleepRule: '🤐 Say "beep!" for every ███',
    freezeRule: '🥶 When "FREEZE!" shows, go silent at once',
    djPlus: 'DJ +1',
    sec: 's',
  },
};

const SWAPS = 2;
const CONFETTI = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

type Step = 'brief' | 'live' | 'reveal';

interface Fx {
  id: number;
  kind: 'confetti' | 'plus' | 'flash' | 'ring';
  color: string;
  text?: string;
  x?: number;
}

export function LyricGuess({ ctx, life }: GameAppProps) {
  const t = T[ctx.locale];
  const styles = STYLES[ctx.locale];
  const n = ctx.players.length;
  const limitMs = Number(ctx.settings.time ?? '45') * 1000;
  const mods: LyricMods = {
    skip: ctx.modifiers.includes('skip'),
    backwards: ctx.modifiers.includes('backwards'),
    bleep: ctx.modifiers.includes('bleep'),
  };
  const freezeOn = ctx.modifiers.includes('freeze');
  const pool = songPool(ctx.settings.songs, ctx.settings.genre);
  const [schedule] = useState(() => djSchedule(n, Number(ctx.settings.rounds ?? '2')));
  const [songs, setSongs] = useState<Song[]>(() => pickSongs(ctx.rng, pool, schedule.length));
  const [round, setRound] = useState(0);
  const [handedOff, setHandedOff] = useState(-1);
  const [step, setStep] = useState<Step>('brief');
  const [style, setStyle] = useState(() => ctx.rng.pick(styles));
  const [swaps, setSwaps] = useState(SWAPS);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [winner, setWinner] = useState<{ id: string; points: number } | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [note, setNote] = useState('');
  const [freezes, setFreezes] = useState<number[]>([]);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [bursts, setBursts] = useState<Fx[]>([]);
  const [shake, setShake] = useState(0);
  const fxSeq = useRef(0);
  const lastTick = useRef(0);
  const frozen = useRef(-1);
  const totals = useRef<Record<string, number>>(Object.fromEntries(ctx.players.map((p) => [p.id, 0])));
  const used = useRef(new Set<number>());
  const started = life.phase !== 'ready';
  const dj = schedule[round]!;
  const song = songs[round]!;

  const burst = (kind: Fx['kind'], color: string, ms = 1500, text?: string, x?: number) => {
    const id = ++fxSeq.current;
    setBursts((f) => [...f, { id, kind, color, text, x }]);
    ctx.timer.after(ms, () => setBursts((f) => f.filter((b) => b.id !== id)));
  };

  useEffect(() => {
    if (!started || handedOff === round) return;
    let alive = true;
    void ctx.turns.handoff(ctx.players[dj]!.id, { message: t.djMessage }).then(() => {
      if (alive) setHandedOff(round);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per round
  }, [started, round]);

  // Live round: game-time clock (freezes on pause), the last-seconds ticks, the freezes, the time limit.
  useEffect(() => {
    if (step !== 'live') return;
    lastTick.current = 0;
    frozen.current = -1;
    const stopFrame = ctx.onFrame(() => {
      const at = ctx.timer.now();
      setNow(at);
      const elapsed = at - startedAt;
      const secsLeft = Math.ceil((limitMs - elapsed) / 1000);
      if (secsLeft <= 5 && secsLeft > 0 && secsLeft !== lastTick.current) {
        lastTick.current = secsLeft;
        ctx.audio.play('tick');
        ctx.haptics.vibrate('light');
      }
      const k = freezes.findIndex((f) => elapsed >= f && elapsed < f + FREEZE_MS);
      if (k >= 0 && frozen.current !== k) {
        frozen.current = k;
        ctx.audio.play('bang');
        ctx.haptics.vibrate('heavy');
      }
    });
    const cancel = ctx.timer.after(limitMs, () => {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
      setShake((s) => s + 1);
      burst('flash', '#e5383b', 600);
      setTimedOut(true);
      setWinner(null);
      setStep('reveal');
    });
    return () => {
      stopFrame();
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clock per live round
  }, [step]);

  const swap = () => {
    if (swaps <= 0) return;
    used.current.add(song.itunes);
    const r = replacementSong(ctx.rng, pool, used.current);
    if (!r) return;
    setSongs((cur) => cur.map((s, i) => (i === round ? r : s)));
    setSwaps(swaps - 1);
    ctx.audio.play('tap');
  };

  const begin = () => {
    used.current.add(song.itunes);
    const at = ctx.timer.now();
    setStartedAt(at);
    setNow(at);
    setFreezes(freezeOn ? freezeTimes(limitMs, () => ctx.rng.next()) : []);
    setStep('live');
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
  };

  const award = (seat: number | null) => {
    if (seat !== null) {
      const p = ctx.players[seat]!;
      const points = lyricPoints(ctx.timer.now() - startedAt);
      const djId = ctx.players[dj]!.id;
      totals.current = addPoints(totals.current, { [p.id]: points, [djId]: 1 });
      setScores({ ...totals.current });
      ctx.reportScore(p.id, points);
      ctx.reportScore(djId, 1);
      ctx.audio.play(points >= 3 ? 'win' : 'score');
      ctx.haptics.vibrate('success');
      burst('confetti', p.color.hex, 2200);
      burst('ring', '#ffd60a', 900);
      burst('plus', p.color.hex, 1600, `+${points}`, 42);
      burst('plus', ctx.players[dj]!.color.hex, 1600, t.djPlus, 62);
      setWinner({ id: p.id, points });
    } else {
      ctx.audio.play('miss');
      setShake((s) => s + 1);
      setWinner(null);
    }
    setTimedOut(false);
    setStep('reveal');
  };

  const next = () => {
    if (round + 1 >= schedule.length) {
      ctx.finish(musicResult(totals.current, schedule.length));
      return;
    }
    setRound(round + 1);
    setStep('brief');
    setStyle(ctx.rng.pick(styles));
    setSwaps(SWAPS);
    setWinner(null);
    setTimedOut(false);
    setNote('');
  };

  const djPlayer = ctx.players[dj]!;
  const elapsed = step === 'live' ? now - startedAt : 0;
  const left = Math.max(0, 1 - elapsed / limitMs);
  const secsLeft = Math.max(0, Math.ceil((limitMs - elapsed) / 1000));
  const freezing = step === 'live' && freezes.some((f) => elapsed >= f && elapsed < f + FREEZE_MS);
  const rules = [
    mods.skip ? t.skipRule : '',
    mods.backwards ? t.backRule : '',
    mods.bleep ? t.bleepRule : '',
    freezeOn ? t.freezeRule : '',
  ].filter(Boolean);

  let body: React.ReactNode = null;
  if (!started) {
    body = (
      <div className="lg-center">
        <div className="lg-mic big">🎤</div>
        <div className="lg-howto">{t.howTo}</div>
        {rules.map((r) => (
          <div key={r} className="lg-rule">
            {r}
          </div>
        ))}
      </div>
    );
  } else if (handedOff === round) {
    body = (
      <div className={`lg-stage${shake ? (shake % 2 ? ' lg-shake' : ' lg-shake2') : ''}`}>
        <div className="lg-top">
          <span className="lg-chip">
            <Avatar id={djPlayer.avatarId} color={djPlayer.color.hex} size={22} /> {t.dj(djPlayer.name)}
          </span>
          <span className="lg-chip">{t.round(round + 1, schedule.length)}</span>
        </div>
        <div className="lg-scores">
          {ctx.players.map((p) => (
            <span key={p.id} className="lg-score" style={{ borderColor: p.color.hex }}>
              {p.name} <b>{scores[p.id] ?? 0}</b>
            </span>
          ))}
        </div>

        <div
          className={`lg-secret${step === 'reveal' ? ' shown' : ''}`}
          key={`s${song.itunes}${step === 'reveal'}`}
        >
          <div className="lg-small">{t.secret}</div>
          <div className="lg-song">{song.title}</div>
          <div className="lg-artist">{song.artist}</div>
        </div>

        {step !== 'reveal' && (
          <div className="lg-style" key={`st${round}`}>
            <div className="lg-small">{t.style}</div>
            <div>{style}</div>
          </div>
        )}
        {step !== 'reveal' && rules.length > 0 && (
          <div className="lg-rules">
            {rules.map((r) => (
              <span key={r}>{r}</span>
            ))}
          </div>
        )}
        {step !== 'reveal' && (
          <Lyrics
            key={song.itunes}
            title={song.title}
            artist={song.artist}
            locale={ctx.locale}
            t={t}
            tall={step === 'brief'}
            mods={mods}
            pick={(k) => ctx.rng.int(0, k - 1)}
            rand={() => ctx.rng.next()}
          />
        )}

        {step === 'brief' && (
          <>
            <button type="button" className="lg-btn pink big" onClick={begin}>
              {t.start}
            </button>
            <button type="button" disabled={swaps <= 0} className="lg-btn ghost small" onClick={swap}>
              {t.swap(swaps)}
            </button>
          </>
        )}

        {step === 'live' && (
          <>
            <div className={`lg-clock${secsLeft <= 5 ? ' hurry' : ''}`}>
              <svg viewBox="0 0 100 100">
                <circle className="bg" cx="50" cy="50" r="44" />
                <circle
                  className="fg"
                  cx="50"
                  cy="50"
                  r="44"
                  style={{
                    strokeDashoffset: `${(1 - left) * 276.5}`,
                    stroke: left < 0.25 ? '#ff4d8d' : '#4ade80',
                  }}
                />
              </svg>
              <div className="lg-mic">🎤</div>
              <i className="lg-wave" />
              <i className="lg-wave w2" />
              <b key={secsLeft} className="lg-secs">
                {secsLeft}
              </b>
            </div>
            <div className="lg-pick">
              <b>{t.whoGotIt(lyricPoints(elapsed))}</b>
              <div className="lg-players">
                {ctx.players.map((p, seat) =>
                  seat === dj ? null : (
                    <button
                      key={p.id}
                      type="button"
                      className="lg-player"
                      style={{ borderColor: p.color.hex, animationDelay: `${seat * 60}ms` }}
                      onClick={() => award(seat)}
                    >
                      <Avatar id={p.avatarId} color={p.color.hex} size={32} />
                      {p.name}
                    </button>
                  ),
                )}
              </div>
            </div>
            <button type="button" className="lg-btn ghost small" onClick={() => award(null)}>
              {t.giveUp}
            </button>
          </>
        )}

        {step === 'reveal' && (
          <>
            <div className={`lg-verdict${winner ? ' good' : ' bad'}`}>
              {winner
                ? `🎉 ${t.gotIt(ctx.players.find((p) => p.id === winner.id)!.name, winner.points)}`
                : timedOut
                  ? `⏰ ${t.timeUp}`
                  : t.nobodyGot}
            </div>
            <Listen
              key={song.itunes}
              trackId={song.itunes}
              label={t.listen}
              paused={life.phase === 'paused'}
              onNote={setNote}
            />
            {note && <div className="lg-note">{note === 'offline' ? t.offline : t.blocked}</div>}
            <button type="button" className="lg-btn pink" onClick={next}>
              {t.next}
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="lg-root" data-full-motion>
      <style>{CSS}</style>
      <div className="lg-spot" />
      {body}
      {freezing && (
        <div className="lg-freeze">
          <b>{t.freeze}</b>
          <span>{t.freezeSub}</span>
        </div>
      )}
      {bursts.map((f) =>
        f.kind === 'ring' ? (
          <div key={f.id} className="lg-ring" style={{ borderColor: f.color }} />
        ) : f.kind === 'plus' ? (
          <div key={f.id} className="lg-plus" style={{ color: f.color, left: `${f.x ?? 50}%` }}>
            {f.text}
          </div>
        ) : f.kind === 'flash' ? (
          <div key={f.id} className="lg-flash" style={{ background: f.color }} />
        ) : (
          <div key={f.id} className="lg-burst">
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
      {bursts.some((f) => f.kind === 'confetti') && <div className="lg-shine" />}
    </div>
  );
}

/** The DJ's lyrics sheet (fetched at play time; see _shared/lyrics.ts), shaped by the troublemakers. */
function Lyrics({
  title,
  artist,
  locale,
  t,
  tall,
  mods,
  pick,
  rand,
}: {
  title: string;
  artist: string;
  locale: 'th' | 'en';
  t: (typeof T)['th'];
  tall: boolean;
  mods: LyricMods;
  /** Random index below n, for choosing a passage. */
  pick: (n: number) => number;
  rand: () => number;
}) {
  // Only one short passage is shown, never the whole song.
  const [text, setText] = useState<string[] | null | undefined>(undefined);
  const [part, setPart] = useState(0);
  const [shaped, setShaped] = useState<ReturnType<typeof shapeLyrics>>([]);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchLyrics(title, artist)
      .then((l) => {
        if (!alive) return;
        const passages = l ? lyricPassages(l) : [];
        setText(passages.length ? passages : null);
        if (passages.length) {
          const k = pick(passages.length);
          setPart(k);
          setShaped(shapeLyrics(passages[k]!, mods, rand));
        }
      })
      .catch(() => {
        if (!alive) return;
        setOffline(true);
        setText(null);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick/rand are fresh closures each render; load once per song
  }, [title, artist]);
  const other = () => {
    if (!text) return;
    const k = (part + 1 + pick(text.length - 1)) % text.length;
    setPart(k);
    setShaped(shapeLyrics(text[k]!, mods, rand));
  };
  return (
    <div className={`lg-lyrics${tall ? ' tall' : ''}`}>
      <div className="lg-small">{t.lyrics}</div>
      {text === undefined && <div className="lg-dim">{t.lyricsLoading}</div>}
      {text && (
        <>
          <div className="lg-lines" key={part}>
            {shaped.map((line, i) => (
              <div key={i} style={{ animationDelay: `${i * 70}ms` }}>
                {line.map((w, j) => (
                  <span key={j}>
                    {j > 0 && ' '}
                    {w.kind === 'say' ? (
                      w.text
                    ) : w.kind === 'skip' ? (
                      <s className="lg-skip">{w.text}</s>
                    ) : (
                      <span className="lg-bleep">███</span>
                    )}
                  </span>
                ))}
              </div>
            ))}
          </div>
          {text.length > 1 && (
            <button type="button" className="lg-btn ghost tiny" onClick={other}>
              {t.otherPart}
            </button>
          )}
        </>
      )}
      {text === null && (
        <div className="lg-dim">
          {offline ? t.lyricsOffline : t.lyricsMissing}
          <br />
          <a href={lyricsSearchUrl(title, artist, locale)} target="_blank" rel="noreferrer">
            {t.lyricsSearch}
          </a>
        </div>
      )}
    </div>
  );
}

/** Optional reveal: Apple's 30-second preview of the song (needs the internet). */
function Listen({
  trackId,
  label,
  paused,
  onNote,
}: {
  trackId: number;
  label: string;
  paused: boolean;
  onNote: (n: 'offline' | 'blocked') => void;
}) {
  const [player] = useState(() => new ClipPlayer());
  const [preview, setPreview] = useState<Preview | null>(null);
  const [on, setOn] = useState(false);
  // Look the preview up as soon as the answer shows, so a tap can play it straight away.
  useEffect(() => {
    let alive = true;
    lookupPreviews([trackId])
      .then((m) => {
        if (!alive) return;
        const p = m.get(trackId);
        if (p) {
          player.load(p.url);
          setPreview(p);
        } else onNote('blocked');
      })
      .catch(() => alive && onNote('offline'));
    return () => {
      alive = false;
    };
  }, [trackId, player, onNote]);
  useEffect(() => {
    if (paused) player.pause();
  }, [paused, player]);
  useEffect(() => () => player.dispose(), [player]);
  if (!preview) return null;
  return (
    <div className="lg-listen">
      {preview.artwork && <img src={preview.artwork} alt="" className={`lg-art${on ? ' spin' : ''}`} />}
      <button
        type="button"
        className="lg-btn sun small"
        onClick={() => {
          setOn(true);
          void player.clip(preview.url, 0, 30).catch(() => undefined);
        }}
      >
        {label}
      </button>
    </div>
  );
}

const CSS = `
.lg-root { position: absolute; inset: 0; overflow: hidden; font-family: Kanit, sans-serif; color: #fff; user-select: none;
  background: radial-gradient(ellipse at 50% 20%, #3a1a5e 0%, #170b30 55%, #07040f 100%); }
.lg-spot { position: absolute; left: 50%; top: -30%; width: 120vmin; height: 120vmin; margin-left: -60vmin; pointer-events: none;
  background: radial-gradient(circle, rgba(255,214,10,.16), transparent 60%); animation: lg-sway 5s ease-in-out infinite alternate; }
.lg-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 16px; text-align: center; }
.lg-howto { font-family: Mitr, Kanit, sans-serif; font-size: clamp(16px, 4.6vmin, 21px); max-width: 420px; line-height: 1.45; }
.lg-rule { color: #fde047; font-size: 15px; }
.lg-mic { font-size: clamp(30px, 10vmin, 48px); position: relative; z-index: 1; }
.lg-mic.big { font-size: 80px; animation: lg-bob .8s ease-in-out infinite alternate; }
.lg-stage { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 8px; padding: 10px 12px 16px; overflow-y: auto; text-align: center; }
.lg-top { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; font-family: Mitr, Kanit, sans-serif; font-size: 14px; }
.lg-chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px 2px 4px; border-radius: 999px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.2); }
.lg-scores { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; font-size: 13px; }
.lg-score { padding: 1px 8px; border-radius: 999px; border: 2px solid; background: rgba(0,0,0,.3); }
.lg-score b { color: #fde047; }
.lg-secret { padding: 6px 18px; border-radius: 16px; border: 3px dashed rgba(255,255,255,.55); background: rgba(0,0,0,.35); animation: lg-pop .45s cubic-bezier(.3,1.6,.5,1) both; }
.lg-secret.shown { border: 3px solid #fde047; box-shadow: 0 0 24px rgba(253,224,71,.45); animation: lg-slam .5s cubic-bezier(.2,1.8,.4,1) both; }
.lg-small { font-size: 12px; color: #c4b5fd; }
.lg-song { font-family: Mitr, Kanit, sans-serif; font-size: clamp(22px, 7vmin, 30px); line-height: 1.15; }
.lg-artist { color: #c4b5fd; }
.lg-style { padding: 4px 14px; border-radius: 14px; background: linear-gradient(135deg, #ffd60a, #ff9f1c); color: #231942; font-family: Mitr, Kanit, sans-serif; font-size: 17px; animation: lg-pop .4s cubic-bezier(.3,1.8,.5,1) .1s both; }
.lg-style .lg-small { color: #5b4f7a; }
.lg-rules { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: #fde047; }
.lg-lyrics { width: min(94vw, 420px); flex: 0 1 auto; min-height: 100px; max-height: 32%; overflow-y: auto; padding: 8px 12px; border-radius: 16px; background: rgba(255,255,255,.07); border: 2px solid rgba(255,255,255,.25); font-size: 16px; line-height: 1.6; }
.lg-lyrics.tall { max-height: 40%; }
.lg-lines div { animation: lg-slide .35s ease-out both; font-size: 17px; }
.lg-skip { opacity: .4; text-decoration-thickness: 2px; text-decoration-color: #ff4d8d; }
.lg-bleep { background: #000; color: #000; border-radius: 3px; padding: 0 2px; box-shadow: 0 0 0 1px #ff4d8d; letter-spacing: -2px; }
.lg-dim { color: #c4b5fd; }
.lg-dim a { color: #ff9cc2; }
.lg-btn { font-family: Mitr, Kanit, sans-serif; font-size: clamp(16px, 5vmin, 20px); padding: 10px 20px; border-radius: 16px; border: 3px solid #fff; color: #fff; box-shadow: 0 4px 0 rgba(0,0,0,.45); cursor: pointer; touch-action: manipulation; background: rgba(255,255,255,.12); }
.lg-btn.pink { background: #ff4d8d; }
.lg-btn.sun { background: #ffd60a; color: #231942; }
.lg-btn.big { font-size: clamp(19px, 6vmin, 24px); animation: lg-pulse 1.1s ease-in-out infinite; }
.lg-btn.small { font-size: 15px; padding: 6px 14px; }
.lg-btn.tiny { font-size: 13px; padding: 3px 12px; margin-top: 6px; border-width: 2px; box-shadow: none; }
.lg-btn:disabled { opacity: .4; cursor: default; }
.lg-btn:active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0,0,0,.45); }
.lg-clock { position: relative; width: clamp(110px, 32vmin, 160px); aspect-ratio: 1; display: grid; place-items: center; flex: none; }
.lg-clock svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.lg-clock circle { fill: none; stroke-width: 7; }
.lg-clock .bg { stroke: rgba(255,255,255,.12); }
.lg-clock .fg { stroke-linecap: round; stroke-dasharray: 276.5; transition: stroke .3s; filter: drop-shadow(0 0 6px currentColor); }
.lg-clock.hurry { animation: lg-pulse .5s ease-in-out infinite; }
.lg-clock.hurry .lg-secs { color: #ff4d8d; }
.lg-secs { position: absolute; bottom: 16%; font-family: Mitr, Kanit, sans-serif; font-size: clamp(18px, 6vmin, 26px); color: #fde047; animation: lg-pop .3s ease-out both; }
.lg-wave { position: absolute; inset: 22%; border-radius: 50%; border: 2px solid rgba(255,214,10,.7); animation: lg-wave 1.4s ease-out infinite; }
.lg-wave.w2 { animation-delay: .7s; }
.lg-pick { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.lg-players { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; max-width: 400px; }
.lg-player { display: inline-flex; align-items: center; gap: 6px; font-family: Mitr, Kanit, sans-serif; font-size: 17px; padding: 6px 14px 6px 6px; border-radius: 16px; border: 3px solid; background: rgba(255,255,255,.1); color: #fff; cursor: pointer; touch-action: manipulation; animation: lg-pop .4s cubic-bezier(.3,1.8,.5,1) both; }
.lg-player:active { transform: scale(.95); }
.lg-verdict { font-family: Mitr, Kanit, sans-serif; font-size: clamp(20px, 6.4vmin, 28px); animation: lg-slam .45s cubic-bezier(.2,1.8,.4,1) both; }
.lg-verdict.good { color: #4ade80; text-shadow: 0 0 18px rgba(74,222,128,.6); }
.lg-verdict.bad { color: #f87171; }
.lg-listen { display: flex; align-items: center; gap: 10px; }
.lg-art { width: 64px; height: 64px; border-radius: 50%; border: 3px solid #fff; animation: lg-pop .5s cubic-bezier(.3,1.6,.5,1) both; }
.lg-art.spin { animation: lg-spin 3s linear infinite; }
.lg-note { color: #ff9cc2; font-size: 14px; }
.lg-freeze { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; pointer-events: none;
  background: radial-gradient(circle, rgba(125,211,252,.55), rgba(14,116,144,.85)); animation: lg-fade-in .15s ease-out both; }
.lg-freeze b { font-family: Mitr, Kanit, sans-serif; font-size: clamp(34px, 12vmin, 64px); text-shadow: 0 4px 0 #0c4a6e, 0 0 30px #e0f2fe; animation: lg-slam .4s cubic-bezier(.2,1.8,.4,1) both, lg-jitter .1s steps(2) .4s infinite; }
.lg-freeze span { font-size: 18px; }
.lg-ring { position: absolute; left: 50%; top: 45%; width: 50vmin; height: 50vmin; margin: -25vmin; border-radius: 50%; border: 6px solid; pointer-events: none; animation: lg-ring .8s ease-out both; }
.lg-burst { position: absolute; left: 50%; top: 45%; pointer-events: none; }
.lg-burst i { position: absolute; width: 10px; height: 10px; margin: -5px; animation: lg-fly 1.4s cubic-bezier(.2,.8,.3,1) both; }
.lg-plus { position: absolute; top: 38%; pointer-events: none; font-family: Mitr, Kanit, sans-serif; font-weight: 800; font-size: clamp(28px, 10vmin, 56px); text-shadow: 0 4px 0 #000, 0 0 22px currentColor; white-space: nowrap; animation: lg-rise 1.6s ease-out both; }
.lg-flash { position: absolute; inset: 0; pointer-events: none; opacity: .4; animation: lg-fade .6s ease-out both; }
.lg-shine { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.3) 50%, transparent 65%); animation: lg-shine 1s ease-out both; }
.lg-shake { animation: lg-shake .45s linear; }
.lg-shake2 { animation: lg-shake2 .45s linear; }
@keyframes lg-sway { 100% { transform: translateX(14vmin) } }
@keyframes lg-bob { 100% { transform: translateY(-10px) rotate(-10deg) } }
@keyframes lg-pop { 0% { transform: scale(0); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
@keyframes lg-slam { 0% { transform: scale(2.6) rotate(-6deg); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes lg-slide { 0% { transform: translateY(8px); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes lg-pulse { 50% { transform: scale(1.05) } }
@keyframes lg-wave { 0% { transform: scale(.8); opacity: .9 } 100% { transform: scale(1.7); opacity: 0 } }
@keyframes lg-spin { to { transform: rotate(360deg) } }
@keyframes lg-fade-in { 0% { opacity: 0 } 100% { opacity: 1 } }
@keyframes lg-jitter { 0% { transform: translate(-2px, 1px) } 100% { transform: translate(2px, -1px) } }
@keyframes lg-ring { 0% { transform: scale(.2); opacity: 1 } 100% { transform: scale(1.8); opacity: 0 } }
@keyframes lg-fly { 0% { transform: translate(0,0) scale(1); opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) scale(.4) rotate(360deg); opacity: 0 } }
@keyframes lg-rise { 0% { transform: translate(-50%, 10px) scale(.6); opacity: 0 } 20% { transform: translate(-50%, 0) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, -70px); opacity: 0 } }
@keyframes lg-fade { 100% { opacity: 0 } }
@keyframes lg-shine { 0% { transform: translateX(-100%) } 100% { transform: translateX(100%) } }
@keyframes lg-shake { 0%,100% { transform: none } 20% { transform: translateX(-10px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(3px) } }
@keyframes lg-shake2 { 0%,100% { transform: none } 20% { transform: translateX(-10px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(3px) } }
`;
