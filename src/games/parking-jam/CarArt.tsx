import { memo } from 'react';
import type { Car } from './logic';

const PAINT = [
  '#ff5fa2',
  '#3b82f6',
  '#f59e0b',
  '#22c55e',
  '#8b5cf6',
  '#ef4444',
  '#14b8a6',
  '#eab308',
  '#64748b',
  '#0ea5e9',
  '#a16207',
  '#84cc16',
  '#f97316',
  '#94a3b8',
];
const INK = '#14202e';

/** A car seen from above, drawn along its lane from the corner of its first cell. */
export const CarArt = memo(function CarArt({ car, k }: { car: Car; k: number }) {
  const L = car.len * 100;
  const paint = PAINT[k % PAINT.length]!;
  const taxi = k === 0;
  const back = !taxi && k % 2 === 1; // some are parked nose first, some tail first
  return (
    <g transform={car.horiz ? undefined : 'translate(100 0) rotate(90)'}>
      <g transform={back ? `translate(${L} 0) scale(-1 1)` : undefined}>
        <rect x="10" y="20" width={L - 14} height="74" rx="20" fill="#000" opacity=".28" />
        {[28, L - 56].map((x) => (
          <g key={x} fill={INK}>
            <rect x={x} y="6" width="28" height="12" rx="5" />
            <rect x={x} y="82" width="28" height="12" rx="5" />
          </g>
        ))}
        <rect
          x="7"
          y="12"
          width={L - 14}
          height="76"
          rx={car.len === 3 ? 14 : 24}
          fill={paint}
          stroke={INK}
          strokeWidth="5"
        />
        {car.len === 3 ? (
          <>
            {/* A lorry: cab at the front, ribbed box behind */}
            <rect
              x="16"
              y="20"
              width={L - 104}
              height="60"
              rx="6"
              fill="#fff"
              opacity=".88"
              stroke={INK}
              strokeWidth="4"
            />
            {[0.25, 0.5, 0.75].map((f) => (
              <path
                key={f}
                d={`M${16 + (L - 104) * f} 22 V78`}
                stroke={INK}
                strokeWidth="2.5"
                opacity=".35"
              />
            ))}
            <path
              d={`M${L - 58} 22 H${L - 40} Q${L - 26} 50 ${L - 40} 78 H${L - 58} Z`}
              fill="#bfe3ff"
              stroke={INK}
              strokeWidth="4"
            />
          </>
        ) : (
          <>
            <path
              d={`M${L - 82} 22 H${L - 66} Q${L - 50} 50 ${L - 66} 78 H${L - 82} Q${L - 74} 50 ${L - 82} 22 Z`}
              fill="#bfe3ff"
              stroke={INK}
              strokeWidth="4"
            />
            <path
              d="M46 24 H34 Q24 50 34 76 H46 Q40 50 46 24 Z"
              fill="#bfe3ff"
              stroke={INK}
              strokeWidth="4"
            />
            <rect x="50" y="22" width={L - 134} height="56" rx="10" fill="#fff" opacity=".22" />
          </>
        )}
        <circle cx={L - 14} cy="27" r="7" fill="#fff6bf" stroke={INK} strokeWidth="3" />
        <circle cx={L - 14} cy="73" r="7" fill="#fff6bf" stroke={INK} strokeWidth="3" />
        <rect x="8" y="22" width="7" height="14" rx="3" fill="#dc2626" />
        <rect x="8" y="64" width="7" height="14" rx="3" fill="#dc2626" />
        {taxi && (
          <g>
            <rect x="58" y="34" width="54" height="32" rx="7" fill="#fde047" stroke={INK} strokeWidth="4" />
            <text x="85" y="57" textAnchor="middle" fontSize="19" fontWeight="700" fill={INK}>
              TAXI
            </text>
          </g>
        )}
      </g>
    </g>
  );
});
