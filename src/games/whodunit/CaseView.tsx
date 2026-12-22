import { useEffect, useRef, useState } from 'react';
import type { GameContext, SessionPlayer } from '@/core/game/contract';
import { Face } from './Face';
import { Clues, Lineup } from './Lineup';
import { CLUES, possible, speedBonus, worth, type Case, type CaseMods } from './logic';
import { warnings, type Text } from './text';
import { Verdict } from './Verdict';

const DRUM_MS = 1700;
/** The "next" button wakes up once the reveal has been seen. */
const LOOK_MS = 1500;
const HURRY_S = 10;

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
  mods: CaseMods;
  last: boolean;
  onScored(o: Outcome): void;
  onNext(): void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'brief' });
  const [shown, setShown] = useState(file.start);
  const [out, setOut] = useState<ReadonlySet<number>>(new Set());
  const [aim, setAim] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [secs, setSecs] = useState(Math.ceil(limitMs / 1000));
  const [floats, setFloats] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const leftMs = useRef(limitMs);

  const playing = phase.kind === 'play';
  const worthNow = worth(file, shown);
  const caught = phase.kind === 'done' && phase.pick === file.culprit;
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

  const arrest = () => {
    if (pick === null) return;
    ctx.audio.play('cock');
    ctx.haptics.vibrate('heavy');
    setPhase({ kind: 'drum', pick });
    setPick(null);
    setAim(false);
  };

  const { notes, tags } = warnings(t, mods);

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

      <Lineup
        ctx={ctx}
        file={file}
        out={out}
        dark={phase.kind === 'brief'}
        aim={aim}
        fuzzy={mods.blur && phase.kind !== 'done'}
        live={playing}
        onTap={tapFace}
      />
      <Clues t={t} file={file} shown={phase.kind === 'brief' ? 0 : shown} />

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
        <Verdict
          t={t}
          file={file}
          title={caught ? `🚨 ${t.right}` : phase.pick === null ? `⏰ ${t.late}` : `😱 ${t.wrong}`}
          pick={phase.pick}
          points={phase.points}
          notes={[
            ...(phase.bonus > 0 ? [`⚡ ${t.fast(phase.bonus)}`] : []),
            ...(caught ? [] : [`🏃 ${t.fled}`]),
            `🔎 ${caught && phase.left > 1 ? t.lucky(phase.left) : t.left(phase.left)}`,
          ]}
          footer={
            <span>
              ⭐ {t.total} {total.toLocaleString()}
            </span>
          }
          ready={ready}
          last={last}
          onNext={onNext}
        />
      )}
    </div>
  );
}
