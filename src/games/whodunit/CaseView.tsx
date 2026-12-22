import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameContext, SessionPlayer } from '@/core/game/contract';
import { Face } from './Face';
import { CLUES, possible, speedBonus, worth, type Case, type Mods } from './logic';
import type { Text } from './text';

const DRUM_MS = 1700;
/** The "next" button wakes up once the reveal has been seen. */
const LOOK_MS = 1500;
/** A shorter press is a tap (cross out); a longer one only looks (blurry photo). */
const TAP_MS = 260;
const HURRY_S = 10;
const PAPER = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

export interface Outcome {
  right: boolean;
  points: number;
}

type Phase =
  | { kind: 'brief' }
  | { kind: 'play' }
  | { kind: 'drum'; pick: number }
  | { kind: 'done'; pick: number | null; points: number; bonus: number; left: number };

export function CaseView({
  ctx,
  t,
  file,
  crime,
  player,
  round,
  rounds,
  total,
  limitMs,
  mods,
  last,
  onScored,
  onNext,
}: {
  ctx: GameContext;
  t: Text;
  file: Case;
  crime: [string, string];
  player: SessionPlayer;
  round: number;
  rounds: number;
  total: number;
  limitMs: number;
  mods: Mods & { blur: boolean; rush: boolean };
  last: boolean;
  onScored(o: Outcome): void;
  onNext(): void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'brief' });
  const [shown, setShown] = useState(file.start);
  const [out, setOut] = useState<ReadonlySet<number>>(new Set());
  const [aim, setAim] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const [secs, setSecs] = useState(Math.ceil(limitMs / 1000));
  const [floats, setFloats] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const leftMs = useRef(limitMs);
  const press = useRef({ i: -1, at: 0 });

  const playing = phase.kind === 'play';
  const worthNow = worth(file, shown);
  const hurry = playing && secs <= HURRY_S;

  const settle = (picked: number | null) => {
    const right = picked === file.culprit;
    const bonus = right ? speedBonus(leftMs.current, limitMs) : 0;
    const points = right ? worthNow + bonus : 0;
    setPhase({ kind: 'done', pick: picked, points, bonus, left: possible(file, shown, mods).length });
    onScored({ right, points });
    ctx.audio.play('bang');
    ctx.haptics.vibrate(right ? 'success' : 'heavy');
    ctx.timer.after(450, () => ctx.audio.play(right ? 'win' : 'miss'));
    ctx.timer.after(LOOK_MS, () => setReady(true));
  };
  const settleRef = useRef(settle);
  useEffect(() => {
    settleRef.current = settle;
  });

  // The clock runs on game time: pausing freezes it.
  useEffect(() => {
    if (!playing) return;
    let shownSec = Math.ceil(leftMs.current / 1000);
    return ctx.timer.every(100, () => {
      leftMs.current -= 100;
      const s = Math.max(0, Math.ceil(leftMs.current / 1000));
      if (s !== shownSec) {
        shownSec = s;
        setSecs(s);
        if (s > 0 && s <= HURRY_S) ctx.audio.play('tick');
      }
      if (leftMs.current <= 0) settleRef.current(null);
    });
  }, [playing, ctx]);

  const drumming = phase.kind === 'drum' ? phase.pick : null;
  useEffect(() => {
    if (drumming === null) return;
    const roll = ctx.timer.every(100, () => ctx.audio.play('countdown'));
    const buzz = ctx.timer.every(400, () => ctx.haptics.vibrate('light'));
    const end = ctx.timer.after(DRUM_MS, () => settleRef.current(drumming));
    return () => {
      roll();
      buzz();
      end();
    };
  }, [drumming, ctx]);

  const begin = () => {
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
    setPhase({ kind: 'play' });
  };

  const more = () => {
    if (shown >= CLUES) return;
    setShown(shown + 1);
    setFloats((l) => [...l, shown]);
    ctx.timer.after(1000, () => setFloats((l) => l.slice(1)));
    ctx.audio.play('click');
    ctx.haptics.vibrate('light');
  };

  const tapFace = (i: number) => {
    if (!playing) return;
    if (aim) {
      setPick(i);
      ctx.audio.play('cock');
      ctx.haptics.vibrate('medium');
      return;
    }
    // From the latest state: two fingers can land before the next render.
    setOut((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
    ctx.audio.play(out.has(i) ? 'tap' : 'dryfire');
    ctx.haptics.vibrate('light');
  };

  const down = (i: number) => {
    press.current = { i, at: ctx.timer.now() };
    if (playing && mods.blur) setPeek(i);
  };
  const up = (i: number) => {
    const p = press.current;
    press.current = { i: -1, at: 0 };
    setPeek(null);
    if (p.i === i && (!mods.blur || ctx.timer.now() - p.at < TAP_MS)) tapFace(i);
  };
  const cancel = () => {
    press.current = { i: -1, at: 0 };
    setPeek(null);
  };

  const arrest = () => {
    if (pick === null) return;
    ctx.audio.play('cock');
    ctx.haptics.vibrate('heavy');
    setPhase({ kind: 'drum', pick });
    setPick(null);
    setAim(false);
  };

  const notes = [
    mods.liar && `🤥 ${t.liar}`,
    mods.disguise && `🥸 ${t.disguise}`,
    mods.blur && `🔍 ${t.blur}`,
    mods.rush && `⏰ ${t.rush}`,
  ].filter((x): x is string => !!x);
  const tags = [
    mods.liar && `🤥 ${t.tags.liar}`,
    mods.disguise && `🥸 ${t.tags.disguise}`,
    mods.blur && `🔍 ${t.tags.blur}`,
  ].filter((x): x is string => !!x);

  return (
    <div className="wd-root">
      <div className="wd-head">
        <span className="wd-who">
          <span style={{ color: player.color.hex }}>●</span> {player.name}
        </span>
        <span className="wd-pill">{t.caseNo(round, rounds)}</span>
        <span className="wd-pill">⭐ {total.toLocaleString()}</span>
        <span className={`wd-pill ${hurry ? 'hurry' : ''}`}>⏱ {secs}</span>
      </div>
      <div className={`wd-bar ${hurry ? 'hurry' : ''}`}>
        <i style={{ transform: `scaleX(${Math.max(0, (secs * 1000) / limitMs)})` }} />
      </div>
      <div className={`wd-crime ${aim ? 'aim' : ''}`}>{aim ? `🎯 ${t.aim}` : `${crime[0]} ${crime[1]}`}</div>
      {tags.length > 0 && (
        <div className="wd-tags">
          {tags.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      )}

      {/* Two keys: the line-up is dealt in again when the lights come on. */}
      <div
        key={phase.kind === 'brief' ? 'dark' : 'lit'}
        className={`wd-grid ${phase.kind === 'brief' ? 'dark' : ''} ${aim ? 'aim' : ''}`}
      >
        {file.suspects.map((s, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1}`}
            className={`wd-cell ${out.has(i) ? 'out' : ''} ${mods.blur && phase.kind !== 'done' ? 'fuzzy' : ''} ${peek === i ? 'peek' : ''}`}
            style={{ animationDelay: `${aim ? -i * 70 : i * 45}ms` }}
            disabled={!playing}
            onPointerDown={() => down(i)}
            onPointerUp={() => up(i)}
            onPointerLeave={cancel}
            onPointerCancel={cancel}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) tapFace(i);
            }}
          >
            <span className="wd-num">{i + 1}</span>
            <Face s={s} />
            {out.has(i) && (
              <>
                <svg className="wd-x" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path d="M20 20 L80 80 M80 20 L20 80" />
                </svg>
                <i className="wd-puff" />
              </>
            )}
          </button>
        ))}
      </div>

      <div className="wd-clues">
        {file.clues.map((c, i) => {
          const open = i < shown && phase.kind !== 'brief';
          return (
            <div
              key={`${i}${open}`}
              className={`wd-clue ${open ? 'open' : 'shut'}`}
              style={{ animationDelay: i < file.start ? `${500 + i * 150}ms` : undefined }}
            >
              <b>{i + 1}</b>
              <span>{open ? t.clue(c) : '?'}</span>
            </div>
          );
        })}
      </div>

      <div className="wd-acts">
        {aim ? (
          <button type="button" className="wd-btn" onClick={() => setAim(false)}>
            {t.cancel}
          </button>
        ) : (
          <>
            <button type="button" className="wd-btn" disabled={!playing || shown >= CLUES} onClick={more}>
              🔎 {shown >= CLUES ? t.allOut : t.more}
              {shown < CLUES && <small>−100</small>}
            </button>
            <button
              type="button"
              className="wd-btn go"
              disabled={!playing}
              onClick={() => {
                setAim(true);
                ctx.audio.play('cock');
                ctx.haptics.vibrate('medium');
              }}
            >
              👉 {t.accuse}
              <small>{t.worth(worthNow)}</small>
            </button>
          </>
        )}
      </div>
      {floats.map((f) => (
        <div key={f} className="wd-float">
          −100
        </div>
      ))}

      {phase.kind === 'brief' && (
        <div className="wd-over brief">
          <div className="wd-torch" />
          <div className="wd-card">
            <div className="wd-case">
              {t.caseNo(round, rounds)} · {player.name}
            </div>
            <div className="wd-loot">{crime[0]}</div>
            <h2>{crime[1]}</h2>
            {round === 1 && (
              <ol>
                {t.rules.map((r, i) => (
                  <li key={r}>
                    {['❌', '🔎', '👉'][i]} {r}
                  </li>
                ))}
              </ol>
            )}
            {notes.map((n) => (
              <div key={n} className="wd-mod">
                {n}
              </div>
            ))}
            <button type="button" className="wd-btn ok" onClick={begin}>
              🔦 {t.begin}
            </button>
          </div>
        </div>
      )}

      {playing && pick !== null && (
        <div className="wd-over ask">
          <div className="wd-mug">
            <Face s={file.suspects[pick]!} />
          </div>
          <div className="wd-big">{t.sure(pick + 1)}</div>
          <div className="wd-acts">
            <button type="button" className="wd-btn" onClick={() => setPick(null)}>
              {t.cancel}
            </button>
            <button type="button" className="wd-btn go" onClick={arrest}>
              🚨 {t.arrest}
              <small>{t.worth(worthNow)}</small>
            </button>
          </div>
        </div>
      )}

      {phase.kind === 'drum' && (
        <div className="wd-over drum">
          <div className="wd-spot" />
          <div className="wd-big">{t.drum}</div>
          <div className="wd-mug">
            <Face s={file.suspects[phase.pick]!} />
          </div>
        </div>
      )}

      {phase.kind === 'done' && (
        <Verdict t={t} file={file} phase={phase} ready={ready} last={last} total={total} onNext={onNext} />
      )}
    </div>
  );
}

function Verdict({
  t,
  file,
  phase,
  ready,
  last,
  total,
  onNext,
}: {
  t: Text;
  file: Case;
  phase: Extract<Phase, { kind: 'done' }>;
  ready: boolean;
  last: boolean;
  total: number;
  onNext(): void;
}) {
  const bad = file.suspects[file.culprit]!;
  const right = phase.pick === file.culprit;
  const lie = file.clues.find((c) => c.lie);
  const info = [
    right && phase.bonus > 0 && `⚡ ${t.fast(phase.bonus)}`,
    !right && `🏃 ${t.fled}`,
    `🔎 ${right && phase.left > 1 ? t.lucky(phase.left) : t.left(phase.left)}`,
    lie && `🤥 ${t.lie(t.clue(lie))}`,
    file.changed.length > 0 &&
      `🥸 ${t.changed(file.changed.map((k) => (bad[k] === 'yes' ? t.puton : t.tookoff)[k]!))}`,
    `⭐ ${t.total} ${total.toLocaleString()}`,
  ].filter((x): x is string => !!x);
  return (
    <div className={`wd-over done ${right ? 'right' : 'wrong'} shake`}>
      <div className="wd-flash" />
      <div className="wd-big">
        {right ? `🚨 ${t.right}` : phase.pick === null ? `⏰ ${t.late}` : `😱 ${t.wrong}`}
      </div>
      {right ? (
        <>
          <div className="wd-ring" />
          <div className="wd-mug">
            <Face s={bad} mood="cry" />
            <div className="wd-bars">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="wd-pair" style={{ marginTop: 18 }}>
          {phase.pick !== null && (
            <figure>
              <div className="wd-say">{t.notMe}</div>
              <div className="wd-mug">
                <Face s={file.suspects[phase.pick]!} mood="cry" />
              </div>
              <figcaption>#{phase.pick + 1}</figcaption>
            </figure>
          )}
          <figure className="wd-laugh">
            <div className="wd-say">{t.haha}</div>
            <div className="wd-mug">
              <Face s={bad} mood="laugh" />
            </div>
            <figcaption>{t.real(file.culprit + 1)}</figcaption>
          </figure>
        </div>
      )}
      <div className="wd-pts">+{phase.points}</div>
      <div className="wd-info">
        {info.map((x, i) => (
          <span key={x} style={{ animationDelay: `${800 + i * 120}ms` }}>
            {x}
          </span>
        ))}
      </div>
      <div className="wd-acts">
        <button type="button" className="wd-btn ok" disabled={!ready} onClick={onNext}>
          {last ? `🏆 ${t.finish}` : `📁 ${t.next}`}
        </button>
      </div>
      {right ? (
        <Confetti />
      ) : (
        <div className="wd-run">
          💨<span>🏃</span>
        </div>
      )}
    </div>
  );
}

function Confetti() {
  return (
    <div className="wd-paper">
      {Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * Math.PI * 2;
        const d = 80 + ((i * 47) % 150);
        return (
          <i
            key={i}
            style={
              {
                '--dx': `${Math.cos(a) * d}px`,
                '--dy': `${Math.sin(a) * d - 90}px`,
                '--r': `${(i % 2 ? 1 : -1) * (300 + i * 20)}deg`,
                background: PAPER[i % PAPER.length],
                animationDelay: `${550 + (i % 6) * 40}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
