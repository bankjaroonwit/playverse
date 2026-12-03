import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import { ClipPlayer, lookupPreviews, type Preview } from '../_shared/itunes';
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
import { songPool, type Song, type SongFilter } from '../_shared/songs';
import { DISPLAY, INK, PAPER, PINK, SOFT, SUN, Title, btn, center, shell } from '../_shared/ui';

const T = {
  th: {
    howTo:
      'วางมือถือไว้กลางวง กด "พร้อม!" แล้วเพลงจะเล่นแค่ 2 วิ ใครรู้ก่อนตะโกนชื่อเพลงเลย แล้วแตะชื่อคนที่ตอบถูกให้ได้แต้ม · 2 วิ = 3 แต้ม · 5 วิ = 2 · 10 วิ = 1',
    soloHowTo: 'ฟังเพลง 2 วิ แล้วเลือกชื่อเพลงให้ถูก ฟังเพิ่มได้แต่แต้มลดลง · 2 วิ = 3 แต้ม · 5 วิ = 2 · 10 วิ = 1',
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
    listenOn: '▶ ฟังต่อ',
    next: 'เพลงต่อไป ➜',
    finish: 'ดูผล ➜',
    apple: 'ฟังเต็มใน Apple Music',
  },
  en: {
    howTo:
      'Put the phone in the middle and tap "Ready!" — 2 seconds of a song play. Shout the title first, then tap whoever got it. 2 s = 3 pts · 5 s = 2 · 10 s = 1',
    soloHowTo:
      'Hear 2 seconds, then pick the right song. Hear more for fewer points. 2 s = 3 pts · 5 s = 2 · 10 s = 1',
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
    listenOn: '▶ Keep listening',
    next: 'Next song ➜',
    finish: 'Results ➜',
    apple: 'Full song on Apple Music',
  },
};

type Step = 'ready' | 'guess' | 'reveal';

export function SongSnap({ ctx, life }: GameAppProps) {
  const t = T[ctx.locale];
  const solo = ctx.mode === 'solo';
  const pool = songPool((ctx.settings.songs ?? 'mix') as SongFilter);
  const total = Number(ctx.settings.count ?? '10');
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
  const [choices, setChoices] = useState<Song[]>([]);
  const [outcome, setOutcome] = useState<{ id?: string; points: number; wrong?: boolean } | null>(null);
  const totals = useRef<Record<string, number>>(Object.fromEntries(ctx.players.map((p) => [p.id, 0])));
  const started = life.phase !== 'ready';
  const song = songs[round];
  const preview = song ? previews?.get(song.itunes) : undefined;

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

  const rounds = Math.min(total, songs.length);

  const play = () => {
    if (!preview || !song) return;
    void player.clip(preview.url, offset, CLIP_STAGES[0]).catch(() => undefined);
    if (solo) setChoices(soloChoices(ctx.rng, pool, song));
    setStage(0);
    setStep('guess');
  };

  const more = () => {
    const s = Math.min(stage + 1, CLIP_STAGES.length - 1);
    setStage(s);
    void player.replay(CLIP_STAGES[s]!).catch(() => undefined);
  };

  const award = (seat: number | null, wrong = false) => {
    player.pause();
    const points = STAGE_POINTS[stage]!;
    if (seat !== null && !wrong) {
      const id = ctx.players[seat]!.id;
      totals.current = addPoints(totals.current, { [id]: points });
      ctx.reportScore(id, points);
      ctx.audio.play('score');
      ctx.haptics.vibrate('success');
      setOutcome({ id, points });
    } else {
      ctx.audio.play('miss');
      ctx.haptics.vibrate(wrong ? 'error' : 'light');
      setOutcome({ points: 0, wrong });
    }
    setStep('reveal');
  };

  /** Group mode: show the answer first; points are given after, so nobody can claim early. */
  const reveal = () => {
    setOutcome(null);
    setStep('reveal');
  };

  const next = () => {
    player.pause();
    if (round + 1 >= rounds) {
      ctx.finish(musicResult(totals.current, rounds));
      return;
    }
    setRound(round + 1);
    setOffset(clipOffset(ctx.rng));
    setOutcome(null);
    setStep('ready');
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 80 }}>🎧</div>
        <Title size={20}>{solo ? t.soloHowTo : t.howTo}</Title>
      </div>
    );
  }

  if (failed) {
    return (
      <div style={center}>
        <div style={{ fontSize: 60 }}>📡</div>
        <Title size={20}>{t.offline}</Title>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" style={btn(SUN)} onClick={() => setTries(tries + 1)}>
            {t.retry}
          </button>
          <button
            type="button"
            style={btn('#fff')}
            onClick={() => ctx.finish(musicResult(totals.current, round))}
          >
            {t.endNow}
          </button>
        </div>
      </div>
    );
  }

  if (!previews || !song || !preview) {
    return (
      <div style={center}>
        <div style={{ fontSize: 60 }}>🎵</div>
        <Title size={20}>{t.loading}</Title>
      </div>
    );
  }

  const winner = outcome?.id ? ctx.players.find((p) => p.id === outcome.id) : undefined;
  const small = { ...btn('#fff'), fontSize: 16, padding: '8px 14px' };

  return (
    <div
      style={{
        ...shell,
        background: PAPER,
        alignItems: 'center',
        justifyContent: 'center',
        overflowY: 'auto',
        textAlign: 'center',
      }}
    >
      <div style={{ fontFamily: DISPLAY, color: SOFT }}>{t.song(round + 1, rounds)}</div>

      {step === 'ready' && (
        <button
          type="button"
          onClick={play}
          style={{ ...btn(PINK, '#fff'), width: 200, height: 200, borderRadius: 100, fontSize: 34 }}
        >
          {t.ready}
        </button>
      )}

      {step === 'guess' && (
        <>
          <div className="animate-pop-in" style={{ fontSize: 70 }}>
            🎧
          </div>
          <Title size={22}>{t.listening}</Title>
          {solo ? (
            <div style={{ display: 'grid', gap: 8, width: 'min(92vw, 380px)' }}>
              <b>{t.pick(STAGE_POINTS[stage]!)}</b>
              {choices.map((c) => (
                <button
                  key={c.itunes}
                  type="button"
                  style={{ ...btn('#fff'), fontSize: 16, padding: '10px 12px', textAlign: 'left' }}
                  onClick={() => award(c.itunes === song.itunes ? 0 : null, c.itunes !== song.itunes)}
                >
                  <b>{c.title}</b> <span style={{ color: SOFT, fontSize: 14 }}>— {c.artist}</span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div style={{ color: SOFT, maxWidth: 300 }}>{t.shout}</div>
              <button
                type="button"
                style={{ ...btn(PINK, '#fff'), fontSize: 24, padding: '12px 28px' }}
                onClick={reveal}
              >
                {t.reveal}
              </button>
            </>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" style={{ ...small, background: SUN }} onClick={more}>
              {stage < CLIP_STAGES.length - 1
                ? t.more(CLIP_STAGES[stage + 1]!, STAGE_POINTS[stage + 1]!)
                : t.again}
            </button>
            {solo && (
              <button type="button" style={small} onClick={() => award(null)}>
                {t.giveUp}
              </button>
            )}
          </div>
        </>
      )}

      {step === 'reveal' && (
        <>
          {outcome && (
            <Title size={26}>
              {winner
                ? solo
                  ? t.right(outcome!.points)
                  : t.gotIt(winner.name, outcome!.points)
                : outcome?.wrong
                  ? t.wrong
                  : solo
                    ? t.giveUp
                    : t.nobodyGot}
            </Title>
          )}
          {preview.artwork && (
            <img
              src={preview.artwork}
              alt=""
              width={150}
              height={150}
              style={{ borderRadius: 14, border: `3px solid ${INK}` }}
            />
          )}
          <div>
            <div style={{ fontFamily: DISPLAY, fontSize: 26 }}>{song.title}</div>
            <div style={{ color: SOFT }}>
              {song.artist}
              {song.year ? ` · ${song.year}` : ''}
            </div>
          </div>
          {!outcome ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <b>{t.whoGotIt(STAGE_POINTS[stage]!)}</b>
              <div
                style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 380 }}
              >
                {ctx.players.map((p, seat) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => award(seat)}
                    style={{
                      ...btn('#fff'),
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 17,
                      padding: '8px 14px 8px 8px',
                    }}
                  >
                    <Avatar id={p.avatarId} color={p.color.hex} size={32} />
                    {p.name}
                  </button>
                ))}
              </div>
              <button type="button" style={small} onClick={() => award(null)}>
                {t.nobodyRight}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" style={small} onClick={() => void player.playOn().catch(() => undefined)}>
                {t.listenOn}
              </button>
              <button type="button" style={btn(PINK, '#fff')} onClick={next}>
                {round + 1 >= rounds ? t.finish : t.next}
              </button>
            </div>
          )}
          {preview.link && (
            <a href={preview.link} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: SOFT }}>
              {t.apple}
            </a>
          )}
        </>
      )}
    </div>
  );
}
