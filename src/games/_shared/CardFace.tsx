import { isRed, type Card } from './cards';
import { DISPLAY, INK } from './ui';

/** A playing card; no `card` shows the back (with the game's `back` emoji). */
export function CardFace({ card, size = 160, back = '🌺' }: { card?: Card; size?: number; back?: string }) {
  const w = size;
  const h = size * 1.4;
  const base = {
    width: w,
    height: h,
    borderRadius: size * 0.1,
    border: `3px solid ${INK}`,
    boxShadow: `0 5px 0 ${INK}`,
    boxSizing: 'border-box' as const,
    flex: 'none',
  };
  if (!card)
    return (
      <div
        style={{
          ...base,
          background: 'repeating-linear-gradient(45deg, #ff4d8d 0 10px, #ff7aa8 10px 20px)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <span style={{ fontSize: size * 0.32 }}>{back}</span>
      </div>
    );
  const color = isRed(card) ? '#e5383b' : INK;
  return (
    <div style={{ ...base, background: '#fff', position: 'relative', color, fontFamily: DISPLAY }}>
      <div
        style={{
          position: 'absolute',
          top: 6,
          left: 8,
          fontSize: size * 0.16,
          lineHeight: 1,
          textAlign: 'center',
        }}
      >
        {card.rank}
        <br />
        {card.suit}
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          fontSize: size * 0.42,
        }}
      >
        {card.rank === 'J' || card.rank === 'Q' || card.rank === 'K' ? (
          <span>{card.rank === 'J' ? '🤡' : card.rank === 'Q' ? '👸' : '👑'}</span>
        ) : (
          <span>{card.suit}</span>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 6,
          right: 8,
          fontSize: size * 0.16,
          lineHeight: 1,
          textAlign: 'center',
          transform: 'rotate(180deg)',
        }}
      >
        {card.rank}
        <br />
        {card.suit}
      </div>
    </div>
  );
}
