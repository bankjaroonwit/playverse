import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import { DjPick } from '../_shared/DjPick';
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
import { DISPLAY, INK, PAPER, PINK, SOFT, SUN, Title, btn, center, shell } from '../_shared/ui';
import { ClipPlayer, lookupPreviews, type Preview } from '../_shared/itunes';
import { fetchLyrics, lyricPassages, lyricsSearchUrl } from '../_shared/lyrics';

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
  },
};

const SWAPS = 2;

type Step = 'brief' | 'live' | 'reveal';

export function LyricGuess({ ctx, life }: GameAppProps) {
  const t = T[ctx.locale];
  const styles = STYLES[ctx.locale];
  const n = ctx.players.length;
  const limitMs = Number(ctx.settings.time ?? '45') * 1000;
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
  const totals = useRef<Record<string, number>>(Object.fromEntries(ctx.players.map((p) => [p.id, 0])));
  const used = useRef(new Set<number>());
  const started = life.phase !== 'ready';
  const dj = schedule[round]!;
  const song = songs[round]!;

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

  // Live round: game-time clock (freezes on pause) and the time limit.
  useEffect(() => {
    if (step !== 'live') return;
    const stopFrame = ctx.onFrame(() => setNow(ctx.timer.now()));
    const cancel = ctx.timer.after(limitMs, () => {
      ctx.audio.play('miss');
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
  };

  const begin = () => {
    used.current.add(song.itunes);
    const at = ctx.timer.now();
    setStartedAt(at);
    setNow(at);
    setStep('live');
    ctx.audio.play('go');
  };

  const award = (seat: number | null) => {
    if (seat !== null) {
      const id = ctx.players[seat]!.id;
      const points = lyricPoints(ctx.timer.now() - startedAt);
      const djId = ctx.players[dj]!.id;
      totals.current = addPoints(totals.current, { [id]: points, [djId]: 1 });
      ctx.reportScore(id, points);
      ctx.reportScore(djId, 1);
      ctx.audio.play('score');
      ctx.haptics.vibrate('success');
      setWinner({ id, points });
    } else {
      ctx.audio.play('miss');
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

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 80 }}>🎤</div>
        <Title size={20}>{t.howTo}</Title>
      </div>
    );
  }

  const djPlayer = ctx.players[dj]!;
  if (handedOff !== round) return <div style={center} />;
  const elapsed = step === 'live' ? now - startedAt : 0;
  const left = Math.max(0, 1 - elapsed / limitMs);

  return (
    <div style={{ ...shell, background: PAPER, alignItems: 'center', overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: DISPLAY }}>
        <Avatar id={djPlayer.avatarId} color={djPlayer.color.hex} size={30} />
        {t.dj(djPlayer.name)} · {t.round(round + 1, schedule.length)}
      </div>
      <div
        style={{
          background: '#fff',
          border: `3px dashed ${INK}`,
          borderRadius: 16,
          padding: '8px 16px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 12, color: SOFT }}>{t.secret}</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 26 }}>{song.title}</div>
        <div style={{ color: SOFT }}>{song.artist}</div>
      </div>
      {step !== 'reveal' && (
        <div
          style={{
            background: SUN,
            border: `2px solid ${INK}`,
            borderRadius: 14,
            padding: '6px 14px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 12 }}>{t.style}</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 18 }}>{style}</div>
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
          pick={(n) => ctx.rng.int(0, n - 1)}
        />
      )}
      {step === 'brief' && (
        <>
          <button type="button" style={btn(PINK, '#fff')} onClick={begin}>
            {t.start}
          </button>
          <button
            type="button"
            disabled={swaps <= 0}
            style={{ ...btn('#fff'), fontSize: 15, padding: '6px 14px', opacity: swaps > 0 ? 1 : 0.4 }}
            onClick={swap}
          >
            {t.swap(swaps)}
          </button>
        </>
      )}
      {step === 'live' && (
        <>
          <div
            style={{
              width: 'min(86vw, 340px)',
              height: 12,
              borderRadius: 8,
              background: '#eee',
              overflow: 'hidden',
            }}
          >
            <div
              style={{ width: `${left * 100}%`, height: '100%', background: left < 0.25 ? PINK : '#2ec27e' }}
            />
          </div>
          <Title size={34}>{Math.ceil((limitMs - elapsed) / 1000)}</Title>
          <DjPick
            title={t.whoGotIt(lyricPoints(elapsed))}
            players={ctx.players}
            exclude={dj}
            onPick={award}
          />
          <button
            type="button"
            style={{ ...btn('#fff'), fontSize: 15, padding: '6px 14px' }}
            onClick={() => award(null)}
          >
            {t.giveUp}
          </button>
        </>
      )}
      {step === 'reveal' && (
        <>
          <Title size={26}>
            {winner
              ? t.gotIt(ctx.players.find((p) => p.id === winner.id)!.name, winner.points)
              : timedOut
                ? t.timeUp
                : t.nobodyGot}
          </Title>
          <Listen
            key={song.itunes}
            trackId={song.itunes}
            label={t.listen}
            paused={life.phase === 'paused'}
            onNote={setNote}
          />
          {note && (
            <div style={{ color: PINK, fontSize: 14 }}>{note === 'offline' ? t.offline : t.blocked}</div>
          )}
          <button type="button" style={btn(PINK, '#fff')} onClick={next}>
            {t.next}
          </button>
        </>
      )}
    </div>
  );
}

/** The DJ's lyrics sheet (fetched at play time; see _shared/lyrics.ts). */
function Lyrics({
  title,
  artist,
  locale,
  t,
  tall,
  pick,
}: {
  title: string;
  artist: string;
  locale: 'th' | 'en';
  t: (typeof T)['th'];
  tall: boolean;
  /** Random index below n, for choosing a passage. */
  pick: (n: number) => number;
}) {
  // Only one short passage is shown, never the whole song.
  const [text, setText] = useState<string[] | null | undefined>(undefined);
  const [part, setPart] = useState(0);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchLyrics(title, artist)
      .then((l) => {
        if (!alive) return;
        const passages = l ? lyricPassages(l) : [];
        setText(passages.length ? passages : null);
        if (passages.length) setPart(pick(passages.length));
      })
      .catch(() => {
        if (!alive) return;
        setOffline(true);
        setText(null);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick is a fresh closure each render; load once per song
  }, [title, artist]);
  return (
    <div
      style={{
        width: 'min(94vw, 420px)',
        flex: '0 1 auto',
        minHeight: 110,
        maxHeight: tall ? '42%' : '34%',
        overflowY: 'auto',
        background: '#fff',
        border: `2px solid ${INK}`,
        borderRadius: 14,
        padding: '8px 12px',
        textAlign: 'center',
        fontSize: 15,
        lineHeight: 1.55,
        whiteSpace: 'pre-line',
      }}
    >
      <div style={{ fontSize: 12, color: SOFT, marginBottom: 4 }}>{t.lyrics}</div>
      {text === undefined && <div style={{ color: SOFT }}>{t.lyricsLoading}</div>}
      {text && (
        <>
          <div style={{ fontSize: 17, lineHeight: 1.6 }}>{text[part % text.length]}</div>
          {text.length > 1 && (
            <button
              type="button"
              onClick={() => setPart((p) => (p + 1 + pick(text.length - 1)) % text.length)}
              style={{
                marginTop: 6,
                fontSize: 13,
                padding: '4px 12px',
                borderRadius: 999,
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                cursor: 'pointer',
              }}
            >
              {t.otherPart}
            </button>
          )}
        </>
      )}
      {text === null && (
        <div style={{ color: SOFT }}>
          {offline ? t.lyricsOffline : t.lyricsMissing}
          <br />
          <a
            href={lyricsSearchUrl(title, artist, locale)}
            target="_blank"
            rel="noreferrer"
            style={{ color: PINK }}
          >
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
    <button
      type="button"
      style={{ ...btn('#fff'), fontSize: 16, padding: '8px 14px' }}
      onClick={() => void player.clip(preview.url, 0, 30).catch(() => undefined)}
    >
      {label}
    </button>
  );
}
