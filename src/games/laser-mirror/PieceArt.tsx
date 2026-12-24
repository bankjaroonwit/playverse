import { memo } from 'react';
import { LIGHT, type Lean, type Piece } from './logic';

const INK = '#0b1020';
const parts = (mask: number) => [1, 2, 4].filter((c) => mask & c);

/** Each primary has a shape as well: red triangle, green circle, blue square. */
function Mark({ color, x, y, on }: { color: number; x: number; y: number; on: boolean }) {
  const p = {
    fill: on ? LIGHT[color] : '#1e2a44',
    stroke: LIGHT[color],
    strokeWidth: 3.5,
    strokeLinejoin: 'round' as const,
  };
  return (
    <g transform={`translate(${x} ${y})`}>
      {color === 1 ? (
        <path d="M0 -10 L10 8 H-10 Z" {...p} />
      ) : color === 2 ? (
        <circle r="8.5" {...p} />
      ) : (
        <path d="M-8 -8 H8 V8 H-8 Z" {...p} />
      )}
    </g>
  );
}

export function MirrorArt({
  lean,
  glued = false,
  ghost = false,
}: {
  lean: Lean;
  glued?: boolean;
  ghost?: boolean;
}) {
  return (
    <g className="lm-lean" style={{ transform: `rotate(${lean ? 45 : -45}deg)` }}>
      {ghost ? (
        <rect
          x="-50"
          y="-9"
          width="100"
          height="18"
          rx="7"
          fill="none"
          stroke="#fde047"
          strokeWidth="5"
          strokeDasharray="11 8"
        />
      ) : (
        <>
          <rect
            x="-50"
            y="-9"
            width="100"
            height="18"
            rx="7"
            fill={glued ? '#b45309' : '#64748b'}
            stroke={INK}
            strokeWidth="4"
          />
          <rect x="-44" y="-4" width="88" height="8" rx="4" fill="#e6f4ff" />
          <path d="M-34 0 H-8 M4 0 H12" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          {glued && (
            <g fill="#fcd34d" stroke={INK} strokeWidth="3">
              <circle cx="-47" r="8" />
              <circle cx="47" r="8" />
            </g>
          )}
        </>
      )}
    </g>
  );
}

/** Drawn around (0, 0), 100 to a cell. */
export const PieceArt = memo(function PieceArt({
  piece,
  got = 0,
  live,
}: {
  piece: Piece;
  got?: number;
  live: boolean;
}) {
  switch (piece.kind) {
    case 'wall':
      return (
        <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
          <rect x="-46" y="-46" width="92" height="92" rx="10" fill="#7c4a3a" />
          <path d="M-46 -15 H46 M-46 16 H46 M0 -46 V-15 M-24 -15 V16 M24 -15 V16 M0 16 V46" fill="none" />
        </g>
      );
    case 'mirror':
      return <MirrorArt lean={piece.lean} glued />;
    case 'splitter':
      return (
        <g transform={`rotate(${piece.lean ? 45 : -45})`}>
          <path
            d="M-32 -32 H32 V32 H-32 Z"
            transform="rotate(45)"
            fill="#a5f3fc"
            opacity=".25"
            stroke="#a5f3fc"
            strokeWidth="5"
          />
          <rect
            x="-44"
            y="-5"
            width="88"
            height="10"
            rx="5"
            fill="#a5f3fc"
            opacity=".85"
            stroke={INK}
            strokeWidth="3"
          />
        </g>
      );
    case 'emitter':
      return (
        <g transform={`rotate(${(piece.dir - 1) * 90})`}>
          <path
            d="M-42 -32 H14 L26 -18 H44 V18 H26 L14 32 H-42 Z"
            fill="#cbd5e1"
            stroke={INK}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <rect
            x="36"
            y="-12"
            width="12"
            height="24"
            rx="4"
            fill={LIGHT[piece.color]}
            stroke={INK}
            strokeWidth="3"
          />
          <circle cx="-12" r="19" fill={INK} />
          <g transform={`translate(-12 0) rotate(${(1 - piece.dir) * 90})`}>
            <Mark color={piece.color} x={0} y={piece.color === 1 ? 1 : 0} on />
          </g>
        </g>
      );
    case 'target': {
      const need = parts(piece.need);
      const good = live && got === piece.need;
      const extra = live && (got & ~piece.need) !== 0;
      const R = 39;
      const round = 2 * Math.PI * R;
      return (
        <g className={`lm-target${good ? ' good' : ''}`}>
          <circle r={R} fill={good ? '#fffbe0' : '#0f172a'} stroke={INK} strokeWidth="17" />
          {need.map((c, k) => (
            <circle
              key={c}
              r={R}
              fill="none"
              stroke={LIGHT[c]}
              strokeWidth="10"
              strokeDasharray={`${round / need.length - (need.length > 1 ? 7 : 0)} ${round}`}
              transform={`rotate(${-90 + (k * 360) / need.length})`}
            />
          ))}
          {need.map((c, k) => (
            <Mark
              key={c}
              color={c}
              x={need.length === 1 ? 0 : need.length === 2 ? k * 26 - 13 : [0, -14, 14][k]!}
              y={need.length === 3 ? [-12, 11, 11][k]! : c === 1 ? 1 : 0}
              on={live && (got & c) !== 0}
            />
          ))}
          {extra && (
            <path d="M-26 -26 L26 26 M26 -26 L-26 26" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
          )}
        </g>
      );
    }
  }
});
