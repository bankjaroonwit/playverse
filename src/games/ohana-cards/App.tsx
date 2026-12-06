import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { DISPLAY, INK, PAPER, PINK, SUN, Title, btn, center } from '../_shared/ui';
import {
  DealerDisc,
  Felt,
  SeatBadge,
  TABLE_CSS,
  THEMES,
  panelStyle,
  seatPosition,
  tableButton,
  tableGeometry,
  useBoxSize,
} from '../_shared/cardTable';
import { CARD_CSS, CardBack, CardFront, FlipCard } from '../_shared/tableCards';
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

/**
 * Ohana Cards on a table: the phone lies in the middle of the circle, so everyone sits
 * round the felt in seating order. The deck sits in the middle; tap it to draw. Cards that
 * need a decision are settled by tapping seats on the table, hits pop over the seats, and
 * a banner sweeps across the table to name whose turn it is (nobody passes the phone).
 */

const THEME = THEMES.ohana;
const BANNER_MS = 1300;

interface CardStage {
  kind: 'card';
  card: Card;
  /** Seats hit by this card; null while it still needs a decision. */
  hits: number[] | null;
  mini: MiniGame | null;
  digit: number | null;
  miniOn: boolean;
  kingSet: boolean;
}
type Stage = { kind: 'setup' } | { kind: 'draw' } | CardStage;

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
  const [draftRule, setDraftRule] = useState(() => ctx.rng.pick(t.kingRules));
  const [ruleSheet, setRuleSheet] = useState(false);
  const [lastMini, setLastMini] = useState<MiniGame | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [reporting, setReporting] = useState(false);
  const [flash, setFlash] = useState<{ seats: number[]; id: number } | null>(null);
  const [banner, setBanner] = useState<{ seat: number; id: number } | null>(null);
  const hitsRef = useRef(hits);
  const ids = useRef(0);
  const [setBox, size] = useBoxSize();

  const hitSeats = (seats: number[]) => {
    const hitIds = seats.map((s) => ctx.players[s]!.id);
    const next = addHits(hitsRef.current, hitIds);
    hitsRef.current = next;
    setHits(next);
    for (const id of hitIds) ctx.reportScore(id, 1);
    if (hitIds.length) {
      setFlash({ seats, id: ++ids.current });
      ctx.audio.play('miss');
      ctx.haptics.vibrate('heavy');
    }
  };

  const showBanner = (seat: number) => {
    const id = ++ids.current;
    setBanner({ seat, id });
    ctx.timer.after(BANNER_MS, () => setBanner((b) => (b?.id === id ? null : b)));
  };

  const otherRule = (cur: string) => ctx.rng.pick(t.kingRules.filter((r) => r !== cur));

  const draw = () => {
    if (stage.kind !== 'draw' || life.phase !== 'running') return;
    const card = deck[drawn]!;
    setDrawn(drawn + 1);
    ctx.audio.play('handoff');
    ctx.haptics.vibrate('light');
    const action = cardAction(card.rank);
    const auto = autoHits(action, drawer, n);
    if (auto) hitSeats(auto);
    if (card.rank === 'Q') setQueen(drawer);
    let mini: MiniGame | null = null;
    if (action.kind === 'mini') {
      mini = pickMini(ctx.rng, lastMini);
      setLastMini(mini);
    }
    setPicked([]);
    setStage({ kind: 'card', card, hits: auto, mini, digit: null, miniOn: false, kingSet: false });
  };

  /** A card that needed a decision is settled. */
  const settle = (seats: number[]) => {
    hitSeats(seats);
    setStage((s) => (s.kind === 'card' ? { ...s, hits: seats } : s));
  };

  const next = () => {
    if (drawn >= deck.length) {
      ctx.finish(buildResult(hitsRef.current, drawn));
      return;
    }
    const d = leftOf(drawer, n);
    setDrawer(d);
    ctx.turns.next();
    setStage({ kind: 'draw' });
    showBanner(d);
  };

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 80 }}>🌺</div>
        <Title size={22}>{t.howTo}</Title>
      </div>
    );
  }

  const g0 = tableGeometry(size.w, size.h, { portrait: 200, landscape: 230 });
  // Sit the table a little lower to leave room for the Queen / King badges up top.
  const g = { ...g0, cy: g0.areaH * (g0.landscape ? 0.53 : 0.52) };
  const cs = stage.kind === 'card' ? stage : null;
  const action = cs ? cardAction(cs.card.rank) : null;
  const me = ctx.players[drawer]!;

  // Seats can be tapped while a card waits for "who?".
  const pickMode: { count: number; exclude?: number; title: string; none?: string } | null =
    cs && cs.hits === null && action
      ? action.kind === 'pick'
        ? { count: action.count, exclude: drawer, title: t.pickFriends(action.count) }
        : action.kind === 'count' && cs.digit !== null
          ? { count: 1, title: t.whoSlipped, none: t.noOne }
          : action.kind === 'jack'
            ? { count: 1, title: t.whoLast }
            : null
      : null;
  const need = pickMode ? Math.min(pickMode.count, n - (pickMode.exclude === undefined ? 0 : 1)) : 0;
  const finishPick = (seats: number[]) => settle(action?.kind === 'pick' ? [drawer, ...seats] : seats);
  const tapSeat = (i: number) => {
    if (!pickMode || i === pickMode.exclude) return;
    ctx.haptics.vibrate('light');
    if (need === 1) return finishPick([i]);
    setPicked((cur) =>
      cur.includes(i) ? cur.filter((x) => x !== i) : cur.length < need ? [...cur, i] : cur,
    );
  };

  // ---- table layout ----
  const w = Math.min(g.card * 1.45, g.ry * 0.62);
  const cardY = g.cy - w * 0.12;
  const deckX = g.cx - w * 0.8;
  const pileX = g.cx + w * 0.8;
  const remaining = deck.length - drawn;
  const canDraw = stage.kind === 'draw';

  const seats = ctx.players.map((p, i) => {
    const [x, y] = seatPosition(g, i, n, 0, 16, i);
    const selectable = !!pickMode && i !== pickMode.exclude;
    const isPicked = picked.includes(i);
    const isDrawer = stage.kind !== 'setup' && i === drawer;
    const flashed = flash?.seats.includes(i) ?? false;
    const badge = (
      <div
        key={flashed ? flash!.id : 0}
        className={flashed ? 'oh-shake' : undefined}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
      >
        <SeatBadge
          name={p.name}
          avatarId={p.avatarId}
          color={p.color.hex}
          size={g.avatar}
          ring={isPicked ? PINK : isDrawer ? SUN : selectable ? '#fff' : '#2a2a3a'}
          pulse={isDrawer && !pickMode}
          sub={stage.kind === 'setup' ? `#${i + 1}` : t.hitsShort(hits[p.id] ?? 0)}
          subColor={stage.kind === 'setup' ? '#ffd27a' : (hits[p.id] ?? 0) > 0 ? '#ff9fb4' : '#9fe8d8'}
          corner={queen === i ? <DealerDisc size={g.avatar * 0.42} label="👸" /> : undefined}
        />
      </div>
    );
    const style: CSSProperties = {
      position: 'absolute',
      left: x,
      top: y,
      transform: 'translate(-50%, -50%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      zIndex: 3,
    };
    const bubble = flashed && (
      <div key={`b${flash!.id}`} className="ct-bubble" style={hitBubble}>
        +1
      </div>
    );
    return selectable ? (
      <button
        key={p.id}
        type="button"
        className="oh-pick"
        onClick={() => tapSeat(i)}
        style={{
          ...style,
          background: 'none',
          border: 'none',
          padding: 0,
          color: 'inherit',
          font: 'inherit',
        }}
      >
        {badge}
        {bubble}
      </button>
    ) : (
      <div key={p.id} style={style}>
        {badge}
        {bubble}
      </div>
    );
  });

  // ---- panel under (or beside) the table ----
  const small: CSSProperties = { fontSize: 12, color: '#cfe9e4', textAlign: 'center', lineHeight: 1.35 };
  const head = (text: ReactNode, sz = 20) => (
    <div style={{ fontFamily: DISPLAY, fontSize: sz, textAlign: 'center', lineHeight: 1.15 }}>{text}</div>
  );
  // Standing Queen and King rule: above the table in portrait, atop the side panel in landscape.
  const badges = (
    <>
      {queen !== null && <div style={pill}>{t.queenBadge(ctx.players[queen]!.name)}</div>}
      {kingRule && stage.kind !== 'setup' && <div style={pill}>{t.kingBadge(kingRule)}</div>}
    </>
  );

  let panel: ReactNode;
  if (stage.kind === 'setup') {
    panel = (
      <>
        {head(t.seatTitle, 16)}
        <div style={small}>
          {t.seatHint} · {t.firstKingHint}
        </div>
        <RuleRow
          t={t}
          value={draftRule}
          onOpen={() => setRuleSheet(true)}
          onShuffle={() => setDraftRule(otherRule(draftRule))}
        />
        <BigBtn
          label={t.start}
          bg={PINK}
          color="#fff"
          onClick={() => {
            setKingRule(draftRule);
            setStage({ kind: 'draw' });
            ctx.audio.play('go');
            showBanner(0);
          }}
        />
      </>
    );
  } else if (stage.kind === 'draw') {
    panel = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Avatar id={me.avatarId} color={me.color.hex} size={34} />
          {head(t.turnOf(me.name), 22)}
        </div>
        <div style={small}>
          {t.tapDeck} · {t.left(remaining)}
        </div>
        <BigBtn label={`🂠 ${t.drawBtn}`} onClick={draw} />
      </>
    );
  } else {
    const st = stage;
    const info = t.cards[st.card.rank];
    const resolved = st.hits !== null && (action!.kind !== 'king' || st.kingSet);
    const names = (s: number[]) => s.map((x) => ctx.players[x]!.name).join(', ');
    panel = (
      <>
        {head(
          <>
            <span style={{ color: '#ffd27a' }}>{st.card.rank}</span> · {info.title}
          </>,
          21,
        )}
        <div style={small}>
          {action!.kind === 'mini' && st.mini
            ? `${t.miniTitle(t.mini[st.mini].name)} — ${t.mini[st.mini].howTo}`
            : info.rule}
        </div>

        {pickMode && (
          <>
            <div style={{ fontSize: 14, color: SUN, textAlign: 'center' }}>
              👆 {pickMode.title} · {t.tapTable}
            </div>
            {need > 1 && (
              <BigBtn
                label={`${t.confirm} (${picked.length}/${need})`}
                onClick={() => finishPick(picked)}
                bg={PINK}
                color="#fff"
                disabled={picked.length !== need}
              />
            )}
            {pickMode.none && <BigBtn label={pickMode.none} onClick={() => settle([])} bg="#fff" />}
          </>
        )}
        {st.hits === null && action!.kind === 'count' && st.digit === null && (
          <>
            <div style={{ fontSize: 14, color: SUN }}>{t.digit}</div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>
              {[3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  style={{ ...tableButton('#fff', INK), width: 38, padding: '6px 0' }}
                  onClick={() => setStage({ ...st, digit: d })}
                >
                  {d}
                </button>
              ))}
            </div>
          </>
        )}
        {st.hits === null && action!.kind === 'count' && st.digit !== null && (
          <div style={{ ...small, color: '#fff' }}>
            <b style={{ fontFamily: DISPLAY, color: '#ffd27a', fontSize: 15 }}>
              {t.digit}: {st.digit}
            </b>{' '}
            · {t.countHint(me.name)}
          </div>
        )}
        {st.hits === null && action!.kind === 'king' && (
          <>
            <div style={{ fontSize: 14, color: SUN, textAlign: 'center' }}>
              {kingRule ? t.kingDo(kingRule) : t.kingNoRule}
            </div>
            <BigBtn
              label={t.confirm}
              onClick={() => {
                settle(kingRule ? [drawer] : []);
                setDraftRule(kingRule ?? otherRule(''));
              }}
            />
          </>
        )}
        {st.hits !== null && action!.kind === 'king' && !st.kingSet && (
          <>
            <div style={{ fontSize: 14, color: SUN }}>👑 {t.kingNew}</div>
            <RuleRow
              t={t}
              value={draftRule}
              onOpen={() => setRuleSheet(true)}
              onShuffle={() => setDraftRule(otherRule(draftRule))}
            />
            <BigBtn
              label={t.confirm}
              onClick={() => {
                setKingRule(draftRule);
                setStage({ ...st, kingSet: true });
              }}
            />
          </>
        )}
        {st.hits === null && action!.kind === 'mini' && st.mini && (
          <BigBtn
            label={`🎲 ${t.play}`}
            onClick={() => setStage({ ...st, miniOn: true })}
            bg={PINK}
            color="#fff"
          />
        )}
        {action!.kind === 'relax' && <Relax ctx={ctx} t={t} onSkip={next} />}

        {resolved && action!.kind !== 'relax' && (
          <>
            {action!.kind === 'queen' ? (
              <div style={{ fontSize: 14, color: SUN, textAlign: 'center' }}>{t.queenNow(me.name)}</div>
            ) : st.hits!.length === 0 ? (
              head(t.nobody, 18)
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                }}
              >
                <div style={{ display: 'flex' }}>
                  {st.hits!.slice(0, 5).map((s) => (
                    <div key={s} style={{ marginLeft: -6 }}>
                      <Avatar id={ctx.players[s]!.avatarId} color={ctx.players[s]!.color.hex} size={26} />
                    </div>
                  ))}
                </div>
                <span style={{ fontFamily: DISPLAY, fontSize: 16, color: '#ff9fb4' }}>
                  {t.hitList(names(st.hits!))}
                </span>
              </div>
            )}
            <BigBtn label={`${t.next} ➜`} onClick={next} bg={PINK} color="#fff" />
          </>
        )}
      </>
    );
  }

  return (
    <div
      ref={setBox}
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background: THEME.bg,
        fontFamily: 'Kanit, sans-serif',
        color: '#fff',
        userSelect: 'none',
      }}
    >
      <style>{TABLE_CSS + CARD_CSS + OHANA_CSS}</style>
      <Felt g={g} theme={THEME} />

      {/* Top strip: progress, standing Queen and King rule, report button. */}
      <div
        style={{
          position: 'absolute',
          left: 8,
          top: 8,
          width: g.areaW - 100,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 4,
          fontSize: 11.5,
          color: '#cfe9e4',
          zIndex: 4,
        }}
      >
        {stage.kind !== 'setup' && <div>{t.cardNo(drawn, deck.length)}</div>}
        {!g.landscape && badges}
      </div>
      {stage.kind !== 'setup' && (
        <button
          type="button"
          onClick={() => setReporting(true)}
          style={{
            position: 'absolute',
            left: g.areaW - 8,
            top: 8,
            transform: 'translateX(-100%)',
            ...tableButton('#fff', INK),
            fontSize: 13,
            padding: '4px 10px',
            zIndex: 4,
          }}
        >
          {t.report}
        </button>
      )}

      {/* Printed on the felt (no room for it in landscape). */}
      {!g.landscape && (
        <div
          style={{
            position: 'absolute',
            left: g.cx,
            top: cardY + w * 0.95,
            transform: 'translateX(-50%)',
            color: 'rgba(255, 236, 190, .5)',
            fontFamily: DISPLAY,
            fontSize: Math.max(12, g.card * 0.36),
            letterSpacing: 2,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          🌺 OHANA 🌺
        </div>
      )}

      {/* Deck */}
      <button
        type="button"
        aria-label={t.tapToDraw}
        disabled={!canDraw}
        onClick={draw}
        className={canDraw ? 'oh-deck' : undefined}
        style={{
          position: 'absolute',
          left: deckX,
          top: cardY,
          transform: 'translate(-50%, -50%)',
          background: 'none',
          border: 'none',
          padding: 0,
          width: w + 6,
          height: w * 1.4 + 6,
          zIndex: 2,
          cursor: canDraw ? 'pointer' : 'default',
        }}
      >
        {remaining === 0 ? (
          <div
            style={{
              width: w,
              height: w * 1.4,
              borderRadius: w * 0.1,
              border: `2px dashed ${THEME.line}`,
            }}
          />
        ) : (
          [2, 1, 0]
            .filter((k) => remaining > k)
            .map((k) => (
              <div key={k} style={{ position: 'absolute', left: k * 2, top: -k * 2 + 4 }}>
                <CardBack w={w} back={THEME.back} />
              </div>
            ))
        )}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '100%',
            transform: 'translate(-50%, 6px)',
            fontSize: 11,
            color: '#cfe9e4',
            whiteSpace: 'nowrap',
          }}
        >
          {t.left(remaining)}
        </div>
      </button>

      {/* Drawn card (flips in from the deck) or the last one, dimmed. */}
      {cs ? (
        <div
          key={drawn}
          style={{
            position: 'absolute',
            left: pileX,
            top: cardY,
            transform: 'translate(-50%, -50%)',
            zIndex: 2,
          }}
        >
          <FlipCard card={cs.card} w={w} faceUp from={[deckX - pileX, 0]} back={THEME.back} />
        </div>
      ) : (
        drawn > 0 && (
          <div
            style={{
              position: 'absolute',
              left: pileX,
              top: cardY,
              transform: 'translate(-50%, -50%) rotate(-6deg)',
              opacity: 0.5,
            }}
          >
            <CardFront card={deck[drawn - 1]!} w={w} />
          </div>
        )
      )}

      {seats}

      {/* Whose turn: a banner sweeps across the table (nobody passes the phone here). */}
      {banner && (
        <div
          key={banner.id}
          style={{
            position: 'absolute',
            left: 0,
            width: g.areaW,
            top: g.cy - 30,
            height: 60,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 8,
          }}
        >
          <div className="oh-banner" style={bannerStyle}>
            <Avatar
              id={ctx.players[banner.seat]!.avatarId}
              color={ctx.players[banner.seat]!.color.hex}
              size={40}
            />
            🌺 {t.turnOf(ctx.players[banner.seat]!.name)}
          </div>
        </div>
      )}

      <div style={{ ...panelStyle(g), justifyContent: 'safe center', overflowY: 'auto' }}>
        {g.landscape && badges}
        {panel}
      </div>

      {ruleSheet && (
        <Sheet onClose={() => setRuleSheet(false)}>
          <Title size={20}>👑 {t.pickRule}</Title>
          <div style={{ display: 'grid', gap: 6, width: 'min(86vw, 360px)' }}>
            {t.kingRules.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setDraftRule(r);
                  setRuleSheet(false);
                }}
                style={{
                  ...btn(r === draftRule ? SUN : '#fff'),
                  fontSize: 15,
                  padding: '7px 12px',
                  boxShadow: r === draftRule ? `0 3px 0 ${INK}` : 'none',
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {cs && cs.miniOn && cs.mini && cs.hits === null && (
        <Sheet>
          <Title size={20}>🎲 {t.miniTitle(t.mini[cs.mini].name)}</Title>
          <Mini kind={cs.mini} ctx={ctx} t={t} drawer={drawer} fast={fast} onDone={settle} />
        </Sheet>
      )}

      {reporting && (
        <Sheet onClose={() => setReporting(false)}>
          <Report
            t={t}
            players={ctx.players}
            onCancel={() => setReporting(false)}
            onReport={(s) => {
              hitSeats(s);
              setReporting(false);
            }}
          />
        </Sheet>
      )}
    </div>
  );
}

function BigBtn({
  label,
  onClick,
  bg = SUN,
  color = INK,
  disabled = false,
}: {
  label: ReactNode;
  onClick: () => void;
  bg?: string;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{ ...tableButton(bg, color), width: '100%', maxWidth: 300, opacity: disabled ? 0.45 : 1 }}
    >
      {label}
    </button>
  );
}

/** The King rule as a chip (tap for the full list) and a dice button for another one. */
function RuleRow({
  t,
  value,
  onOpen,
  onShuffle,
}: {
  t: OhanaText;
  value: string;
  onOpen: () => void;
  onShuffle: () => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 6, width: '100%', maxWidth: 360 }}>
      <button type="button" onClick={onOpen} style={{ ...ruleChip, flex: 1 }} aria-label={t.pickRule}>
        👑 {value} <span style={{ opacity: 0.6 }}>▾</span>
      </button>
      <button
        type="button"
        onClick={onShuffle}
        style={{ ...ruleChip, flex: 'none', width: 44, textAlign: 'center' }}
        aria-label={t.shuffleRules}
      >
        🎲
      </button>
    </div>
  );
}

/** A light card over the blurred table, for mini-games, rule lists and reports. */
function Sheet({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div
      className="ct-veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 20,
        display: 'grid',
        placeItems: 'center',
        padding: 10,
        background: 'rgba(4, 18, 18, .6)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
    >
      <div
        className="ct-pass"
        style={{
          background: PAPER,
          color: INK,
          border: `3px solid ${INK}`,
          borderRadius: 22,
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          maxWidth: 420,
          width: '100%',
          maxHeight: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        {children}
      </div>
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
      <div style={{ fontFamily: DISPLAY, fontSize: 22 }}>😌 {t.relaxLeft(Math.max(0, left))}</div>
      <BigBtn label={`${left > 0 ? t.skip : t.next} ➜`} onClick={onSkip} bg={PINK} color="#fff" />
    </>
  );
}

function PickPlayers({
  title,
  players,
  onDone,
}: {
  title: string;
  players: readonly SessionPlayer[];
  onDone: (seats: number[]) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <b>{title}</b>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 360 }}>
        {players.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onDone([i])}
            style={{
              ...btn('#fff'),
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
    <>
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
      <PickPlayers title={t.reportReasons[reason]!} players={players} onDone={onReport} />
      <button type="button" style={{ ...btn('#eee'), fontSize: 15, padding: '6px 14px' }} onClick={onCancel}>
        {t.cancel}
      </button>
    </>
  );
}

const pill: CSSProperties = {
  background: 'rgba(0,0,0,.45)',
  border: '1px solid rgba(255,236,190,.35)',
  borderRadius: 999,
  padding: '2px 9px',
  color: '#ffe9b8',
  maxWidth: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',
};

const ruleChip: CSSProperties = {
  background: 'rgba(255,255,255,.1)',
  border: '1px solid rgba(255,236,190,.45)',
  borderRadius: 12,
  color: '#fff',
  fontFamily: 'inherit',
  fontSize: 14,
  padding: '8px 10px',
  textAlign: 'left',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
};

const hitBubble: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: -14,
  transform: 'translateX(-50%)',
  background: '#ff4d6d',
  color: '#fff',
  fontFamily: DISPLAY,
  fontSize: 14,
  padding: '1px 9px',
  borderRadius: 999,
  border: '2px solid #fff',
  boxShadow: '0 3px 8px rgba(0,0,0,.4)',
  zIndex: 6,
  pointerEvents: 'none',
};

const bannerStyle: CSSProperties = {
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 10,
  background:
    'linear-gradient(90deg, rgba(232,70,124,0) 0%, rgba(232,70,124,.92) 18%, rgba(232,70,124,.92) 82%, rgba(232,70,124,0) 100%)',
  color: '#fff',
  fontFamily: DISPLAY,
  fontSize: 22,
  textShadow: '0 2px 4px rgba(0,0,0,.35)',
  whiteSpace: 'nowrap',
};

const OHANA_CSS = `
@keyframes oh-banner { 0% { transform: translateX(-105%) } 20% { transform: translateX(0) } 80% { transform: translateX(0) } 100% { transform: translateX(105%) } }
.oh-banner { animation: oh-banner ${BANNER_MS}ms cubic-bezier(.5,0,.3,1) both }
@keyframes oh-shake { 0%, 100% { transform: none } 20% { transform: translateX(-5px) rotate(-5deg) } 40% { transform: translateX(5px) rotate(5deg) } 60% { transform: translateX(-3px) } 80% { transform: translateX(3px) } }
.oh-shake { animation: oh-shake 480ms ease-in-out }
@keyframes oh-pick { 0%, 100% { filter: drop-shadow(0 0 0 rgba(255,255,255,0)) } 50% { filter: drop-shadow(0 0 9px rgba(255,255,255,.95)) } }
.oh-pick { animation: oh-pick 1s ease-in-out infinite; cursor: pointer }
@keyframes oh-deck { 0%, 100% { transform: translate(-50%, -50%) } 50% { transform: translate(-50%, -57%) } }
.oh-deck { animation: oh-deck 1.2s ease-in-out infinite }
`;
