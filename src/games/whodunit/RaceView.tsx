import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameContext, SessionPlayer } from '@/core/game/contract';
import { Face } from './Face';
import { Clues, Lineup } from './Lineup';
import { CLUES, raceShown, worth, type Case, type CaseMods } from './logic';
import { warnings, type Text } from './text';
import { Verdict } from './Verdict';

const AIM_MS = 6000;
const AIM_FUZZY_MS = 9000;
const DRUM_MS = 1300;
const MISS_MS = 1700;
const LOOK_MS = 1500;
const HURRY_S = 10;

/** `p` is the index of the player whose turn it is to point. */
type Phase =
  | { kind: 'brief' }
  | { kind: 'play' }
  | { kind: 'aim'; p: number }
  | { kind: 'drum'; p: number; pick: number }
  | { kind: 'miss'; p: number; pick: number | null }
  | { kind: 'done'; p: number | null; points: number };

const tint = (p: SessionPlayer) => ({ '--c': p.color.hex, '--on': p.color.onHex }) as CSSProperties;

/** One case for everybody: clues open by themselves and the first to buzz may accuse. */
export function RaceView({
  ctx,
  t,
  file,
  crime,
  round,
  rounds,
  scores,
  limitMs,
  mods,
  onScored,
  onNext,
}: {
  ctx: GameContext;
  t: Text;
  file: Case;
  crime: [string, string];
  round: number;
  rounds: number;
  scores: Readonly<Record<string, number>>;
  limitMs: number;
  mods: CaseMods;
  onScored(playerId: string, points: number): void;
  onNext(): void;
}) {
  const players = ctx.players;
  const aimMs = mods.blur ? AIM_FUZZY_MS : AIM_MS;
  const [phase, setPhase] = useState<Phase>({ kind: 'brief' });
  const [shown, setShown] = useState(file.start);
  const [secs, setSecs] = useState(Math.ceil(limitMs / 1000));
  const [aimSecs, setAimSecs] = useState(0);
  const [gone, setGone] = useState<ReadonlySet<number>>(new Set());
  const [cleared, setCleared] = useState<ReadonlySet<number>>(new Set());
  const [ready, setReady] = useState(false);
  const elapsed = useRef(0);
  /** Closes the instant somebody buzzes, so two fingers in one frame can't both win. */
  const open = useRef(false);

  const kind = phase.kind;
  const worthNow = worth(file, shown);
  const hurry = kind === 'play' && secs <= HURRY_S;
  const actor = 'p' in phase && phase.p !== null ? players[phase.p]! : null;

  const finish = (p: number | null) => {
    open.current = false;
    const points = p === null ? 0 : worthNow;
    setPhase({ kind: 'done', p, points });
    if (p !== null) onScored(players[p]!.id, points);
    ctx.audio.play('bang');
    ctx.haptics.vibrate(p === null ? 'heavy' : 'success');
    ctx.timer.after(450, () => ctx.audio.play(p === null ? 'miss' : 'win'));
    ctx.timer.after(LOOK_MS, () => setReady(true));
  };
  const miss = (p: number, pick: number | null) => {
    setGone((s) => new Set(s).add(p));
    if (pick !== null) setCleared((s) => new Set(s).add(pick));
    setPhase({ kind: 'miss', p, pick });
    ctx.audio.play('miss');
    ctx.haptics.vibrate('heavy');
  };

  /** What the timers below end in, always with the latest state. */
  const timeUp = () => {
    if (phase.kind === 'play') finish(null);
    else if (phase.kind === 'aim') miss(phase.p, null);
    else if (phase.kind === 'drum') {
      if (phase.pick === file.culprit) finish(phase.p);
      else miss(phase.p, phase.pick);
    } else if (phase.kind === 'miss') {
      if (gone.size >= players.length) finish(null);
      else setPhase({ kind: 'play' });
    }
  };
  const timeUpRef = useRef(timeUp);
  useEffect(() => {
    timeUpRef.current = timeUp;
  });

  useEffect(() => {
    if (kind === 'play') {
      open.current = true;
      let sec = Math.ceil((limitMs - elapsed.current) / 1000);
      let clues = raceShown(elapsed.current, limitMs, file.start);
      return ctx.timer.every(100, () => {
        elapsed.current += 100;
        const n = raceShown(elapsed.current, limitMs, file.start);
        if (n !== clues) {
          clues = n;
          setShown(n);
          ctx.audio.play('click');
          ctx.haptics.vibrate('light');
        }
        const s = Math.max(0, Math.ceil((limitMs - elapsed.current) / 1000));
        if (s !== sec) {
          sec = s;
          setSecs(s);
          if (s > 0 && s <= HURRY_S) ctx.audio.play('tick');
        }
        if (elapsed.current >= limitMs) timeUpRef.current();
      });
    }
    if (kind === 'aim') {
      let left = aimMs;
      return ctx.timer.every(100, () => {
        left -= 100;
        if (left % 1000 === 0 && left > 0) {
          setAimSecs(left / 1000);
          ctx.audio.play('tick');
        }
        if (left <= 0) timeUpRef.current();
      });
    }
    if (kind === 'drum') {
      const roll = ctx.timer.every(100, () => ctx.audio.play('countdown'));
      const end = ctx.timer.after(DRUM_MS, () => timeUpRef.current());
      return () => {
        roll();
        end();
      };
    }
    if (kind === 'miss') return ctx.timer.after(MISS_MS, () => timeUpRef.current());
  }, [kind, ctx, file, limitMs, aimMs]);

  const begin = () => {
    ctx.audio.play('go');
    ctx.haptics.vibrate('medium');
    setPhase({ kind: 'play' });
  };
  const buzz = (p: number) => {
    if (kind !== 'play' || !open.current || gone.has(p)) return;
    open.current = false;
    setAimSecs(aimMs / 1000);
    setPhase({ kind: 'aim', p });
    ctx.audio.play('bang');
    ctx.haptics.vibrate('heavy');
  };
  const point = (i: number) => {
    if (phase.kind !== 'aim' || cleared.has(i)) return;
    setPhase({ kind: 'drum', p: phase.p, pick: i });
    ctx.audio.play('cock');
    ctx.haptics.vibrate('medium');
  };

  const { notes, tags } = warnings(t, mods, true);
  const winner = phase.kind === 'done' && phase.p !== null ? players[phase.p]! : null;

  return (
    <div className="wd-root">
      <div className="wd-head">
        <span className="wd-who">{t.caseNo(round, rounds)}</span>
        <span className={`wd-pill ${hurry ? 'hurry' : ''}`}>⏱ {secs}</span>
      </div>
      <div className={`wd-bar ${hurry ? 'hurry' : ''}`}>
        <i style={{ transform: `scaleX(${Math.max(0, (secs * 1000) / limitMs)})` }} />
      </div>
      {kind === 'aim' && actor ? (
        <div className="wd-crime">
          🎯 {t.aimFor(actor.name)}{' '}
          <span key={aimSecs} className="wd-count">
            {aimSecs}
          </span>
        </div>
      ) : (
        <div className="wd-crime">
          {crime[0]} {crime[1]}
        </div>
      )}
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
        out={cleared}
        dark={kind === 'brief'}
        aim={kind === 'aim'}
        fuzzy={mods.blur && kind !== 'done'}
        live={kind === 'play' || kind === 'aim'}
        onTap={point}
      />
      <Clues t={t} file={file} shown={kind === 'brief' ? 0 : shown} />
      <div key={worthNow} className="wd-now">
        ⭐ {t.now(worthNow)}
        {shown >= CLUES && ` · ${t.allOut}`}
      </div>

      <div className="wd-buzzers">
        {players.map((p, i) => {
          const state = gone.has(i)
            ? 'gone'
            : kind === 'play'
              ? 'ready'
              : actor === p
                ? 'mine'
                : kind === 'brief'
                  ? ''
                  : 'wait';
          return (
            <button
              key={p.id}
              type="button"
              className={`wd-buzz ${state}`}
              style={tint(p)}
              disabled={kind !== 'play' || gone.has(i)}
              onPointerDown={() => buzz(i)}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) buzz(i);
              }}
            >
              <span>{p.name}</span>
              <b>✋</b>
              <em>{gone.has(i) ? t.outNow : t.buzz}</em>
              <span>⭐ {(scores[p.id] ?? 0).toLocaleString()}</span>
            </button>
          );
        })}
      </div>

      {kind === 'aim' && actor && (
        <div style={tint(actor)}>
          <div className="wd-wave" />
          <div
            className="wd-splash"
            style={{ '--x': `${((players.indexOf(actor) + 0.5) / players.length) * 100}%` } as CSSProperties}
          />
        </div>
      )}

      {kind === 'brief' && (
        <div className="wd-over brief">
          <div className="wd-torch" />
          <div className="wd-card">
            <div className="wd-case">{t.caseNo(round, rounds)}</div>
            <div className="wd-loot">{crime[0]}</div>
            <h2>{crime[1]}</h2>
            {round === 1 && (
              <ol>
                {t.raceRules.map((r, i) => (
                  <li key={r}>
                    {['🔎', '✋', '👉'][i]} {r}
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

      {phase.kind === 'drum' && (
        <div className="wd-over drum">
          <div className="wd-spot" />
          <div className="wd-big">{t.drum}</div>
          <div className="wd-mug">
            <Face s={file.suspects[phase.pick]!} />
          </div>
        </div>
      )}

      {phase.kind === 'miss' && (
        <div className="wd-over miss">
          <div className="wd-flash" />
          {phase.pick !== null && (
            <div className="wd-mug">
              <Face s={file.suspects[phase.pick]!} mood="cry" />
            </div>
          )}
          <div className="wd-big">
            {phase.pick === null ? `⏰ ${t.tooSlow}` : `😱 ${t.notHim(phase.pick + 1)}`}
          </div>
          <div className="wd-info">
            <span>
              {players[phase.p]!.name} {t.outNow}
            </span>
          </div>
        </div>
      )}

      {phase.kind === 'done' && (
        <Verdict
          t={t}
          file={file}
          title={winner ? `🚨 ${t.caughtBy(winner.name)}` : `🏃 ${t.nobody}`}
          pick={winner ? file.culprit : null}
          points={phase.points}
          notes={[]}
          footer={
            <div className="wd-board">
              {players.map((p) => (
                <span key={p.id} style={tint(p)}>
                  {p.name} {(scores[p.id] ?? 0).toLocaleString()}
                </span>
              ))}
            </div>
          }
          ready={ready}
          last={round >= rounds}
          onNext={onNext}
        />
      )}
    </div>
  );
}
