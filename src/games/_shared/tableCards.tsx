import { useEffect, useState, type CSSProperties } from 'react';
import { isRed, type Card } from './cards';

/**
 * Poker card visuals: a clean face (big corner rank, suit pip), a patterned back, and a
 * card that can deal in from the deck and flip face up with a 3D turn.
 */

const RED = '#e0282e';
const BLACK = '#1d1a2b';

export function CardFront({ card, w }: { card: Card; w: number }) {
  const color = isRed(card) ? RED : BLACK;
  const h = w * 1.4;
  return (
    <div
      style={{
        width: w,
        height: h,
        borderRadius: w * 0.1,
        background: 'linear-gradient(160deg, #ffffff 0%, #f3f0ea 100%)',
        boxShadow: '0 2px 0 rgba(0,0,0,.25), 0 6px 14px rgba(0,0,0,.35)',
        border: '1px solid rgba(0,0,0,.15)',
        position: 'relative',
        color,
        fontFamily: 'Mitr, Kanit, sans-serif',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: w * 0.09,
          top: w * 0.04,
          fontSize: w * (card.rank === '10' ? 0.36 : 0.42),
          fontWeight: 600,
          letterSpacing: card.rank === '10' ? -1.5 : 0,
          lineHeight: 1.1,
        }}
      >
        {card.rank}
      </div>
      <div style={{ position: 'absolute', left: w * 0.1, top: w * 0.48, fontSize: w * 0.28, lineHeight: 1 }}>
        {card.suit}
      </div>
      <div
        style={{
          position: 'absolute',
          right: w * 0.06,
          bottom: w * 0.02,
          fontSize: w * 0.62,
          lineHeight: 1,
        }}
      >
        {card.suit}
      </div>
    </div>
  );
}

export function CardBack({ w, back = ['#e8467c', '#ff6f9f'] }: { w: number; back?: [string, string] }) {
  return (
    <div
      style={{
        width: w,
        height: w * 1.4,
        borderRadius: w * 0.1,
        boxSizing: 'border-box',
        border: `${Math.max(2, w * 0.06)}px solid #fff`,
        background: `repeating-linear-gradient(45deg, ${back[0]} 0 4px, ${back[1]} 4px 8px)`,
        boxShadow: '0 2px 0 rgba(0,0,0,.25), 0 6px 14px rgba(0,0,0,.35)',
        display: 'grid',
        placeItems: 'center',
        color: '#fff',
        fontSize: w * 0.4,
      }}
    >
      ♠
    </div>
  );
}

/**
 * A card that animates in: slides from (dx, dy) as a back, then turns face up.
 * `faceUp` false keeps it as a back; changing it to true flips it in place.
 */
export function FlipCard({
  card,
  w,
  faceUp,
  delay = 0,
  from,
  back,
}: {
  card: Card;
  w: number;
  faceUp: boolean;
  delay?: number;
  /** Slide in from this offset (px) when it first appears. */
  from?: [number, number];
  /** Card back stripe colours (per game theme). */
  back?: [string, string];
}) {
  // Start face down, then turn on the next frame so a card that mounts face up still flips.
  const [up, setUp] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setUp(faceUp));
    return () => cancelAnimationFrame(id);
  }, [faceUp]);
  const wrap: CSSProperties = {
    width: w,
    height: w * 1.4,
    perspective: w * 8,
    flex: 'none',
    animation: from ? `pk-slide 420ms cubic-bezier(.2,.8,.3,1) ${delay}ms both` : undefined,
    ['--dx' as string]: `${from?.[0] ?? 0}px`,
    ['--dy' as string]: `${from?.[1] ?? 0}px`,
  };
  const face: CSSProperties = { position: 'absolute', inset: 0, backfaceVisibility: 'hidden' };
  return (
    <div style={wrap}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          transition: `transform 480ms cubic-bezier(.3,.7,.3,1) ${from ? delay + 300 : 0}ms`,
          transform: up ? 'rotateY(0deg)' : 'rotateY(180deg)',
        }}
      >
        <div style={face}>
          <CardFront card={card} w={w} />
        </div>
        <div style={{ ...face, transform: 'rotateY(180deg)' }}>
          <CardBack w={w} back={back} />
        </div>
      </div>
    </div>
  );
}

export const CARD_CSS = `
@keyframes pk-slide { from { transform: translate(var(--dx), var(--dy)) scale(.55) rotate(-12deg); opacity: 0 } 60% { opacity: 1 } to { transform: none; opacity: 1 } }
`;
