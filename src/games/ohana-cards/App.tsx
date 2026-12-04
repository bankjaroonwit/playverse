import { useEffect, useRef, useState } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PAPER, PINK, SOFT, SUN, Title, btn, center, shell } from '../_shared/ui';
import { CardFace } from '../_shared/CardFace';
import { Mini } from './Mini';
import {
  addHits,
  autoHits,
  buildDeck,
  buildResult,
  cardAction,
  leftOf,
  pickMini,
  type Card,
  type MiniGame,
} from './logic';
import { TEXT, type OhanaText } from './text';

type Stage = { kind: 'setup' } | { kind: 'draw' } | { kind: 'card'; card: Card; hits: number[] | null };

export function OhanaCards({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const fast = ctx.modifiers.includes('fast');
  const started = life.phase !== 'ready';

  const [deck] = useState(() => buildDeck(ctx.rng, Number(ctx.settings.deck ?? '52')));
  const [drawn, setDrawn] = useState(0);
  const [drawer, setDrawer] = useState(0);
  const [stage, setStage] = useState<Stage>({ kind: 'setup' });
  const [hits, setHits] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const [queen, setQueen] = useState<number | null>(null);
  const [kingRule, setKingRule] = useState<string | null>(null);
  const [lastMini, setLastMini] = useState<MiniGame | null>(null);
  const [reporting, setReporting] = useState(false);
  const hitsRef = useRef(hits);

  const hitSeats = (seats: number[]) => {
    const ids = seats.map((s) => ctx.players[s]!.id);
    const next = addHits(hitsRef.current, ids);
    hitsRef.current = next;
    setHits(next);
    for (const id of ids) ctx.reportScore(id, 1);
    if (ids.length) {
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
    }
  };

  const draw = () => {
    if (stage.kind !== 'draw' || life.phase !== 'running') return;
    const card = deck[drawn]!;
    setDrawn(drawn + 1);
    ctx.audio.play('handoff');
    ctx.haptics.vibrate('light');
    const auto = autoHits(cardAction(card.rank), drawer, n);
    if (auto) hitSeats(auto);
    if (card.rank === 'Q') setQueen(drawer);
    setStage({ kind: 'card', card, hits: auto });
  };

  /** A card that needed a decision is settled. */
  const settle = (seats: number[]) => {
    if (stage.kind !== 'card') return;
    hitSeats(seats);
    setStage({ ...stage, hits: seats });
  };

  const next = () => {
    if (drawn >= deck.length) {
      ctx.finish(buildResult(hitsRef.current, drawn));
      return;
    }
    setDrawer(leftOf(drawer, n));
    ctx.turns.next();
    setStage({ kind: 'draw' });
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 80 }}>🌺</div>
        <Title size={22}>{t.howTo}</Title>
      </div>
    );
  }

  if (stage.kind === 'setup') {
    return (
      <Setup
        t={t}
        players={ctx.players}
        pickRules={(k) => ctx.rng.shuffle(t.kingRules).slice(0, k)}
        onStart={(rule) => {
          setKingRule(rule);
          setStage({ kind: 'draw' });
          ctx.audio.play('go');
        }}
      />
    );
  }

  const me = ctx.players[drawer]!;
  const header = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13 }}>
        {queen !== null && <Badge>{t.queenBadge(ctx.players[queen]!.name)}</Badge>}
        {kingRule && <Badge>{t.kingBadge(kingRule)}</Badge>}
        <button
          type="button"
          onClick={() => setReporting(true)}
          style={{ ...btn('#fff'), fontSize: 13, padding: '3px 10px', boxShadow: 'none' }}
        >
          {t.report}
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ ...shell, background: PAPER }}>
      {header}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          minHeight: 0,
        }}
      >
        {stage.kind === 'draw' ? (
          <>
            <Title size={26}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Avatar id={me.avatarId} color={me.color.hex} size={40} /> {t.turnOf(me.name)}
              </span>
            </Title>
            <button
              type="button"
              onClick={draw}
              aria-label={t.tapToDraw}
              style={{ background: 'none', border: 'none', padding: 0 }}
            >
              <CardFace size={150} />
            </button>
            <div style={{ color: SOFT }}>
              {t.tapToDraw} · {t.left(deck.length - drawn)}
            </div>
          </>
        ) : (
          <CardStage
            key={drawn}
            ctx={ctx}
            t={t}
            card={stage.card}
            drawer={drawer}
            hits={stage.hits}
            fast={fast}
            kingRule={kingRule}
            setKingRule={setKingRule}
            lastMini={lastMini}
            setLastMini={setLastMini}
            onSettle={settle}
            onNext={next}
          />
        )}
      </div>
      {reporting && (
        <Report
          t={t}
          players={ctx.players}
          onCancel={() => setReporting(false)}
          onReport={(seats) => {
            hitSeats(seats);
            setReporting(false);
          }}
        />
      )}
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        background: SUN,
        border: `2px solid ${INK}`,
        borderRadius: 999,
        padding: '2px 10px',
        maxWidth: 260,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

/* ── Seating + first King rule ───────────────────────────────── */

function Setup({
  t,
  players,
  pickRules,
  onStart,
}: {
  t: OhanaText;
  players: readonly SessionPlayer[];
  pickRules: (k: number) => string[];
  onStart: (rule: string) => void;
}) {
  const [options, setOptions] = useState(() => pickRules(4));
  const [rule, setRule] = useState(options[0]!);
  return (
    <div
      style={{ ...shell, background: PAPER, overflowY: 'auto', alignItems: 'center', textAlign: 'center' }}
    >
      <Title size={22}>{t.seatTitle}</Title>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {players.map((p, i) => (
          <span
            key={p.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#fff',
              border: `2px solid ${INK}`,
              borderRadius: 999,
              padding: '2px 10px 2px 2px',
            }}
          >
            <b style={{ fontFamily: DISPLAY, width: 18 }}>{i + 1}</b>
            <Avatar id={p.avatarId} color={p.color.hex} size={28} />
            {p.name}
          </span>
        ))}
      </div>
      <div style={{ color: SOFT, fontSize: 14 }}>{t.seatHint}</div>
      <Title size={20}>👑 {t.firstKing}</Title>
      <div style={{ color: SOFT, fontSize: 14 }}>{t.firstKingHint}</div>
      <RuleChoices options={options} value={rule} onChange={setRule} />
      <button
        type="button"
        style={{ ...btn('#fff'), fontSize: 15, padding: '6px 14px' }}
        onClick={() => {
          const o = pickRules(4);
          setOptions(o);
          setRule(o[0]!);
        }}
      >
        🎲 {t.shuffleRules}
      </button>
      <button type="button" style={btn(PINK, '#fff')} onClick={() => onStart(rule)}>
        {t.start}
      </button>
    </div>
  );
}

function RuleChoices({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (r: string) => void;
}) {
  return (
    <div style={{ display: 'grid', gap: 6, width: 'min(92vw, 360px)' }}>
      {options.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onChange(r)}
          style={{
            ...btn(r === value ? SUN : '#fff'),
            fontSize: 16,
            padding: '8px 12px',
            boxShadow: r === value ? `0 3px 0 ${INK}` : 'none',
          }}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

/* ── One drawn card ──────────────────────────────────────────── */

function CardStage({
  ctx,
  t,
  card,
  drawer,
  hits,
  fast,
  kingRule,
  setKingRule,
  lastMini,
  setLastMini,
  onSettle,
  onNext,
}: {
  ctx: GameAppProps['ctx'];
  t: OhanaText;
  card: Card;
  drawer: number;
  hits: number[] | null;
  fast: boolean;
  kingRule: string | null;
  setKingRule: (r: string) => void;
  lastMini: MiniGame | null;
  setLastMini: (m: MiniGame) => void;
  onSettle: (seats: number[]) => void;
  onNext: () => void;
}) {
  const action = cardAction(card.rank);
  const info = t.cards[card.rank];
  const me = ctx.players[drawer]!;
  const [mini, setMini] = useState<MiniGame | null>(null);
  const [miniStarted, setMiniStarted] = useState(false);
  const [digit, setDigit] = useState<number | null>(null);
  const [kingDone, setKingDone] = useState(false);
  const [newRules, setNewRules] = useState<string[]>(() => ctx.rng.shuffle(t.kingRules).slice(0, 3));
  const [newRule, setNewRule] = useState<string>(kingRule ?? newRules[0]!);

  // Card 9: choose the mini-game as soon as it is revealed.
  useEffect(() => {
    if (action.kind !== 'mini') return;
    const m = pickMini(ctx.rng, lastMini);
    queueMicrotask(() => {
      setMini(m);
      setLastMini(m);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per card
  }, []);

  const names = (seats: number[]) => seats.map((s) => ctx.players[s]!.name).join(', ');
  const resolved = hits !== null && (action.kind !== 'king' || kingDone);

  // Mini-game in progress takes the whole stage.
  if (action.kind === 'mini' && mini && miniStarted && hits === null) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%' }}>
        <Title size={20}>🎲 {t.miniTitle(t.mini[mini].name)}</Title>
        <Mini kind={mini} ctx={ctx} t={t} drawer={drawer} fast={fast} onDone={onSettle} />
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        overflowY: 'auto',
      }}
    >
      <div className="animate-pop-in">
        <CardFace card={card} size={hits === null && action.kind !== 'mini' ? 120 : 100} />
      </div>
      <Title size={28}>{info.title}</Title>
      <div style={{ maxWidth: 340, color: SOFT, fontSize: 15, lineHeight: 1.4 }}>
        {action.kind === 'mini' && mini
          ? `${t.miniTitle(t.mini[mini].name)} — ${t.mini[mini].howTo}`
          : info.rule}
      </div>

      {/* Decisions */}
      {hits === null && action.kind === 'pick' && (
        <PickPlayers
          t={t}
          title={t.pickFriends(action.count)}
          players={ctx.players}
          exclude={drawer}
          count={action.count}
          onDone={(seats) => onSettle([drawer, ...seats])}
        />
      )}
      {hits === null && action.kind === 'count' && digit === null && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <b>{t.digit}</b>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {[3, 4, 5, 6, 7, 8, 9].map((d) => (
              <button
                key={d}
                type="button"
                style={{ ...btn(), width: 48, padding: '8px 0' }}
                onClick={() => setDigit(d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}
      {hits === null && action.kind === 'count' && digit !== null && (
        <>
          <Title size={22}>
            {t.digit}: {digit}
          </Title>
          <div style={{ color: SOFT }}>{t.countHint(me.name)}</div>
          <PickPlayers
            t={t}
            title={t.whoSlipped}
            players={ctx.players}
            count={1}
            allowNone={t.noOne}
            onDone={onSettle}
          />
        </>
      )}
      {hits === null && action.kind === 'jack' && (
        <PickPlayers t={t} title={t.whoLast} players={ctx.players} count={1} onDone={onSettle} />
      )}
      {hits === null && action.kind === 'king' && (
        <>
          <Title size={20}>{kingRule ? t.kingDo(kingRule) : t.kingNoRule}</Title>
          <button type="button" style={btn(SUN)} onClick={() => onSettle(kingRule ? [drawer] : [])}>
            {t.confirm}
          </button>
        </>
      )}
      {hits === null && action.kind === 'mini' && mini && (
        <button type="button" style={btn(PINK, '#fff')} onClick={() => setMiniStarted(true)}>
          {t.play}
        </button>
      )}
      {action.kind === 'relax' && <Relax ctx={ctx} t={t} onSkip={onNext} />}

      {/* After the card is settled */}
      {hits !== null && action.kind === 'king' && !kingDone && (
        <>
          <Title size={18}>👑 {t.kingNew}</Title>
          <RuleChoices
            options={kingRule ? [kingRule, ...newRules.filter((r) => r !== kingRule)] : newRules}
            value={newRule}
            onChange={setNewRule}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              style={{ ...btn('#fff'), fontSize: 15, padding: '6px 14px' }}
              onClick={() => {
                const o = ctx.rng.shuffle(t.kingRules).slice(0, 3);
                setNewRules(o);
                setNewRule(o[0]!);
              }}
            >
              🎲 {t.shuffleRules}
            </button>
            <button
              type="button"
              style={{ ...btn(SUN), fontSize: 16, padding: '6px 16px' }}
              onClick={() => {
                setKingRule(newRule);
                setKingDone(true);
              }}
            >
              {t.confirm}
            </button>
          </div>
        </>
      )}
      {resolved && action.kind !== 'relax' && (
        <>
          {action.kind === 'queen' ? (
            <Title size={20}>{t.queenNow(me.name)}</Title>
          ) : (
            <HitList players={ctx.players} seats={hits!} t={t} label={names(hits!)} />
          )}
          <button type="button" style={btn(PINK, '#fff')} onClick={onNext}>
            {t.next} ➜
          </button>
        </>
      )}
    </div>
  );
}

function HitList({
  players,
  seats,
  t,
  label,
}: {
  players: readonly SessionPlayer[];
  seats: number[];
  t: OhanaText;
  label: string;
}) {
  if (seats.length === 0) return <Title size={24}>{t.nobody}</Title>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {seats.map((s) => (
          <Avatar key={s} id={players[s]!.avatarId} color={players[s]!.color.hex} size={44} />
        ))}
      </div>
      <Title size={24}>
        {t.hit} {label}
      </Title>
    </div>
  );
}

function Relax({ ctx, t, onSkip }: { ctx: GameAppProps['ctx']; t: OhanaText; onSkip: () => void }) {
  const [left, setLeft] = useState(30);
  useEffect(() => {
    if (left <= 0) return;
    return ctx.timer.after(1000, () => setLeft((s) => s - 1));
  }, [left, ctx]);
  return (
    <>
      <div style={{ fontSize: 60 }}>😌</div>
      <Title size={26}>{t.relaxLeft(Math.max(0, left))}</Title>
      <button type="button" style={btn(PINK, '#fff')} onClick={onSkip}>
        {left > 0 ? t.skip : t.next} ➜
      </button>
    </>
  );
}

function PickPlayers({
  t,
  title,
  players,
  exclude,
  count,
  allowNone,
  onDone,
}: {
  t: OhanaText;
  title: string;
  players: readonly SessionPlayer[];
  exclude?: number;
  count: number;
  allowNone?: string;
  onDone: (seats: number[]) => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const available = players.map((p, i) => ({ p, i })).filter(({ i }) => i !== exclude);
  const need = Math.min(count, available.length);
  const toggle = (i: number) => {
    if (count === 1) return onDone([i]);
    setPicked((cur) =>
      cur.includes(i) ? cur.filter((x) => x !== i) : cur.length < need ? [...cur, i] : cur,
    );
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <b>{title}</b>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 360 }}>
        {available.map(({ p, i }) => (
          <button
            key={p.id}
            type="button"
            onClick={() => toggle(i)}
            style={{
              ...btn(picked.includes(i) ? SUN : '#fff'),
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 16,
              padding: '6px 12px 6px 6px',
              boxShadow: 'none',
            }}
          >
            <Avatar id={p.avatarId} color={p.color.hex} size={28} />
            {p.name}
          </button>
        ))}
      </div>
      {count > 1 && (
        <button
          type="button"
          disabled={picked.length !== need}
          style={{ ...btn(PINK, '#fff'), opacity: picked.length === need ? 1 : 0.4 }}
          onClick={() => onDone(picked)}
        >
          {t.confirm}
        </button>
      )}
      {allowNone && (
        <button
          type="button"
          style={{ ...btn('#fff'), fontSize: 15, padding: '6px 14px' }}
          onClick={() => onDone([])}
        >
          {allowNone}
        </button>
      )}
    </div>
  );
}

/* ── Report a rule-breaker any time (pointing, answering the Queen, King rule) ── */

function Report({
  t,
  players,
  onCancel,
  onReport,
}: {
  t: OhanaText;
  players: readonly SessionPlayer[];
  onCancel: () => void;
  onReport: (seats: number[]) => void;
}) {
  const [reason, setReason] = useState(0);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(35,25,66,0.55)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        zIndex: 5,
      }}
    >
      <div
        style={{
          background: PAPER,
          border: `3px solid ${INK}`,
          borderRadius: 22,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          alignItems: 'center',
          maxWidth: 380,
        }}
      >
        <Title size={22}>{t.reportTitle}</Title>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {t.reportReasons.map((r, i) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(i)}
              style={{
                ...btn(reason === i ? SUN : '#fff'),
                fontSize: 14,
                padding: '4px 10px',
                boxShadow: 'none',
              }}
            >
              {r}
            </button>
          ))}
        </div>
        <PickPlayers t={t} title={t.reportReasons[reason]!} players={players} count={1} onDone={onReport} />
        <button
          type="button"
          style={{ ...btn('#eee'), fontSize: 15, padding: '6px 14px' }}
          onClick={onCancel}
        >
          {t.cancel}
        </button>
      </div>
    </div>
  );
}
