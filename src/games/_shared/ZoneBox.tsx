import type { CSSProperties, ReactNode } from 'react';
import type { ZoneRect } from '@/core/game/contract';

/**
 * Positions a same-screen zone and turns its content to face the player sitting at
 * that edge. For 90°/270° the inner box swaps width and height (container query units),
 * so content is laid out as if the zone were upright.
 */
export function ZoneBox({
  zone,
  children,
  style,
  innerStyle,
  onPointerDown,
}: {
  zone: ZoneRect;
  children: ReactNode;
  style?: CSSProperties;
  innerStyle?: CSSProperties;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const sideways = zone.rotate === 90 || zone.rotate === 270;
  return (
    <div
      onPointerDown={onPointerDown}
      style={{
        position: 'absolute',
        left: `${zone.x * 100}%`,
        top: `${zone.y * 100}%`,
        width: `${zone.w * 100}%`,
        height: `${zone.h * 100}%`,
        containerType: 'size',
        overflow: 'hidden',
        touchAction: 'none',
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: sideways ? '100cqh' : '100cqw',
          height: sideways ? '100cqw' : '100cqh',
          transform: `translate(-50%, -50%) rotate(${zone.rotate}deg)`,
          ...innerStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}
