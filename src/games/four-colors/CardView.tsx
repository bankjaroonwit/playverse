import type { CSSProperties, ReactNode } from 'react';
import { INK } from '../_shared/ui';
import type { Card } from './logic';
import { PAINT } from './text';

const WILD_BG = '#2a1f4f';
const QUAD = [PAINT.red.hex, PAINT.blue.hex, PAINT.yellow.hex, PAINT.green.hex];
const FONT = 'Mitr, Kanit, sans-serif';

/** Bold sticker text: coloured fill with a thick ink outline. */
function StickerText({
  children,
  size,
  fill,
  y = 52,
}: {
  children: ReactNode;
  size: number;
  fill: string;
  y?: number;
}) {
  return (
    <text
      x="50"
      y={y}
      fontSize={size}
      fontFamily={FONT}
      fontWeight={700}
      textAnchor="middle"
      dominantBaseline="central"
      fill={fill}
      stroke={INK}
      strokeWidth={size * 0.12}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {children}
    </text>
  );
}

/** The four-colour pinwheel of the wild cards. */
function Pinwheel({ r = 36 }: { r?: number }) {
  return (
    <g>
      {QUAD.map((c, i) => {
        const a0 = (i * Math.PI) / 2 - Math.PI / 4;
        const a1 = a0 + Math.PI / 2;
        return (
          <path
            key={c}
            d={`M50 50 L${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)} A${r} ${r} 0 0 1 ${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)} Z`}
            fill={c}
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
          />
        );
      })}
      <circle cx="50" cy="50" r={r * 0.22} fill="#fff" stroke={INK} strokeWidth="3.5" />
    </g>
  );
}

/** Two strokes on top of each other: a thick ink outline, then the colour. */
function Outlined({ d, color, w }: { d: string; color: string; w: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={w + 7} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** The symbol of a card on a 100×100 board, in `color`. `mini` is the corner version. */
function Symbol({ card, color, mini }: { card: Card; color: string; mini?: boolean }) {
  switch (card.kind) {
    case 'num':
      return (
        <StickerText size={mini ? 78 : 70} fill={color}>
          {card.value}
        </StickerText>
      );
    case 'skip':
      return (
        <>
          <Outlined d="M50 18 a32 32 0 1 1 -0.01 0" color={color} w={12} />
          <Outlined d="M28 72 L72 28" color={color} w={12} />
        </>
      );
    case 'reverse':
      return (
        <>
          <Outlined d="M24 44 A27 27 0 0 1 74 36" color={color} w={11} />
          <path d="M62 22 L82 38 L60 48 Z" fill={color} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <Outlined d="M76 56 A27 27 0 0 1 26 64" color={color} w={11} />
          <path d="M38 78 L18 62 L40 52 Z" fill={color} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        </>
      );
    case 'draw2':
      return (
        <StickerText size={mini ? 58 : 54} fill={color}>
          +2
        </StickerText>
      );
    case 'wild':
      return <Pinwheel r={mini ? 40 : 36} />;
    case 'wild4':
      return mini ? (
        <StickerText size={58} fill="#fff">
          +4
        </StickerText>
      ) : (
        <>
          <Pinwheel r={38} />
          <StickerText size={50} fill="#fff">
            +4
          </StickerText>
        </>
      );
  }
}

/**
 * A Four Colors card. `w` is a CSS length (the card is 1.45× as tall). Without a card it
 * shows the back: four coloured dots on purple.
 */
export function CardView({ card, w, style }: { card?: Card; w: string; style?: CSSProperties }) {
  const base: CSSProperties = {
    width: w,
    height: `calc(${w} * 1.45)`,
    borderRadius: `calc(${w} * 0.14)`,
    border: `calc(${w} * 0.045) solid ${INK}`,
    boxSizing: 'border-box',
    position: 'relative',
    flex: 'none',
    overflow: 'hidden',
    ...style,
  };
  if (!card) {
    return (
      <div style={{ ...base, background: '#5b3fd1', display: 'grid', placeItems: 'center' }}>
        <div
          style={{
            position: 'absolute',
            inset: '9%',
            borderRadius: `calc(${w} * 0.1)`,
            border: `calc(${w} * 0.035) dashed #ffd84d`,
          }}
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8%',
            width: '52%',
            padding: '9%',
            background: '#fff',
            borderRadius: '22%',
            border: `calc(${w} * 0.035) solid ${INK}`,
            boxSizing: 'border-box',
          }}
        >
          {QUAD.map((c) => (
            <span key={c} style={{ aspectRatio: '1', borderRadius: '50%', background: c }} />
          ))}
        </div>
      </div>
    );
  }
  const paint = card.color ? PAINT[card.color] : null;
  const bg = paint?.hex ?? WILD_BG;
  const symbolColor = paint?.hex ?? '#fff';
  const cornerColor = paint ? (paint.text === '#fff' ? '#fff' : paint.dark) : '#fff';
  return (
    <div style={{ ...base, background: bg }}>
      {/* Soft diagonal sheen so the cards don't look flat. */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 45%)',
        }}
      />
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        style={{ position: 'absolute', top: '3%', left: '4%', width: '30%' }}
      >
        <Symbol card={card} color={cornerColor} mini />
      </svg>
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        style={{ position: 'absolute', bottom: '3%', right: '4%', width: '30%', transform: 'rotate(180deg)' }}
      >
        <Symbol card={card} color={cornerColor} mini />
      </svg>
      {paint && (
        <span
          style={{
            position: 'absolute',
            bottom: '5%',
            left: '9%',
            fontSize: `calc(${w} * 0.15)`,
            lineHeight: 1,
            color: paint.text,
            opacity: 0.85,
          }}
        >
          {paint.shape}
        </span>
      )}
      <div
        style={{
          position: 'absolute',
          left: '11%',
          right: '11%',
          top: '50%',
          aspectRatio: '1',
          transform: 'translateY(-50%)',
          borderRadius: '50%',
          background: card.color ? '#fff' : 'transparent',
          border: card.color ? `calc(${w} * 0.04) solid ${INK}` : 'none',
          boxSizing: 'border-box',
        }}
      >
        <svg viewBox="0 0 100 100" aria-hidden style={{ width: '100%', height: '100%', display: 'block' }}>
          <Symbol card={card} color={card.color ? symbolColor : '#fff'} />
        </svg>
      </div>
    </div>
  );
}
