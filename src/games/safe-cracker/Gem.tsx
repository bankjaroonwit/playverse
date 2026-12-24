import { memo } from 'react';

/** Every gem has its own shape as well as its own colour, so nobody has to rely on colour. */
const GEMS: readonly { d: string; fill: string }[] = [
  { fill: '#ef4444', d: 'M20 4 A16 16 0 1 1 19.9 4 Z' },
  { fill: '#3b82f6', d: 'M6 6 H34 V34 H6 Z' },
  { fill: '#22c55e', d: 'M20 4 L37 34 H3 Z' },
  { fill: '#facc15', d: 'M20 2 L25 14 L38 15 L28 24 L31 37 L20 30 L9 37 L12 24 L2 15 L15 14 Z' },
  { fill: '#8b5cf6', d: 'M20 2 L36 20 L20 38 L4 20 Z' },
  { fill: '#f472b6', d: 'M20 36 C-4 20 6 2 20 12 C34 2 44 20 20 36 Z' },
  { fill: '#67e8f9', d: 'M20 2 C28 14 34 19 34 25 A14 13 0 0 1 6 25 C6 19 12 14 20 2 Z' },
  { fill: '#fb923c', d: 'M11 5 H29 L38 20 L29 35 H11 L2 20 Z' },
];

export const Gem = memo(function Gem({ g }: { g: number }) {
  const { d, fill } = GEMS[g]!;
  return (
    <svg viewBox="-1 -1 42 42" className="sc-gem" aria-hidden>
      <path d={d} fill={fill} stroke="#14202e" strokeWidth="2.6" strokeLinejoin="round" />
      <path d={d} fill="#fff" opacity=".28" transform="translate(9 7) scale(.45)" />
      <circle cx="14" cy="13" r="2.4" fill="#fff" opacity=".85" />
    </svg>
  );
});
