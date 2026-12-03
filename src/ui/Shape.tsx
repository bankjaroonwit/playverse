import type { PlayerShape } from './tokens';

const SHAPES: Record<PlayerShape, string> = {
  circle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  triangle: 'M12 3 22 20H2z',
  square: 'M4 4h16v16H4z',
  diamond: 'M12 2 22 12 12 22 2 12z',
  star: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z',
  heart: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z',
  pentagon: 'M12 2l10 7.3-3.8 11.7H5.8L2 9.3z',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
};

export function Shape({ shape, color, size = 16 }: { shape: PlayerShape; color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={SHAPES[shape]} fill={color} stroke="#231942" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
