import type { Orientation } from '@/core/game/contract';
import type { Disposer } from '@/core/services';

/**
 * Input System (docs/LOCAL_MULTIPLAYER.md §4): same-screen zones and touch ownership.
 * A pointer belongs to the zone where it went down, even if the finger drifts.
 */

/** Zone in fractions (0–1) of the play area. `rotate` turns content to face that player. */
export interface ZoneRect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: 0 | 90 | 180 | 270;
}

/**
 * Standard layouts for 1–4 simultaneous players (cap: SAME_SCREEN_MAX_PLAYERS).
 * Portrait: players sit at the top and bottom edges. Landscape: at the short edges first.
 */
export function layoutZones(count: number, orientation: Orientation): ZoneRect[] {
  const z = (
    index: number,
    x: number,
    y: number,
    w: number,
    h: number,
    rotate: ZoneRect['rotate'],
  ): ZoneRect => ({
    index,
    x,
    y,
    w,
    h,
    rotate,
  });
  if (count < 1 || count > 4) throw new Error(`layoutZones supports 1–4 players, got ${count}`);
  if (orientation === 'portrait') {
    switch (count) {
      case 1:
        return [z(0, 0, 0, 1, 1, 0)];
      case 2:
        return [z(0, 0, 0.5, 1, 0.5, 0), z(1, 0, 0, 1, 0.5, 180)];
      case 3:
        return [z(0, 0, 0.5, 0.5, 0.5, 0), z(1, 0.5, 0.5, 0.5, 0.5, 0), z(2, 0, 0, 1, 0.5, 180)];
      default:
        return [
          z(0, 0, 0.5, 0.5, 0.5, 0),
          z(1, 0.5, 0.5, 0.5, 0.5, 0),
          z(2, 0.5, 0, 0.5, 0.5, 180),
          z(3, 0, 0, 0.5, 0.5, 180),
        ];
    }
  }
  switch (count) {
    case 1:
      return [z(0, 0, 0, 1, 1, 0)];
    case 2:
      return [z(0, 0, 0, 0.5, 1, 90), z(1, 0.5, 0, 0.5, 1, 270)];
    case 3:
      return [z(0, 0, 0, 1 / 3, 1, 90), z(1, 1 / 3, 0, 1 / 3, 1, 0), z(2, 2 / 3, 0, 1 / 3, 1, 270)];
    default:
      return [
        z(0, 0, 0.5, 0.5, 0.5, 0),
        z(1, 0.5, 0.5, 0.5, 0.5, 0),
        z(2, 0.5, 0, 0.5, 0.5, 180),
        z(3, 0, 0, 0.5, 0.5, 180),
      ];
  }
}

/** Index of the zone containing a point given in fractions, or -1. */
export function zoneAt(zones: readonly ZoneRect[], fx: number, fy: number): number {
  const hit = zones.find((z) => fx >= z.x && fx < z.x + z.w && fy >= z.y && fy < z.y + z.h);
  return hit ? hit.index : -1;
}

/** Tracks which zone owns each active pointer. */
export class PointerOwnership {
  private owners = new Map<number, number>();

  claim(pointerId: number, zone: number): void {
    this.owners.set(pointerId, zone);
  }
  owner(pointerId: number): number | undefined {
    return this.owners.get(pointerId);
  }
  release(pointerId: number): number | undefined {
    const zone = this.owners.get(pointerId);
    this.owners.delete(pointerId);
    return zone;
  }
  /** Active pointers per zone. */
  countIn(zone: number): number {
    let n = 0;
    for (const z of this.owners.values()) if (z === zone) n++;
    return n;
  }
  get size(): number {
    return this.owners.size;
  }
  clear(): void {
    this.owners.clear();
  }
}

export interface ZonePointer {
  zone: number;
  pointerId: number;
  /** Position in CSS pixels relative to the element. */
  x: number;
  y: number;
  event: PointerEvent;
}

export interface ZoneHandlers {
  down?(p: ZonePointer): void;
  move?(p: ZonePointer): void;
  up?(p: ZonePointer & { cancelled: boolean }): void;
}

/** Wire pointer events on `element` to zones; everything is removed by the disposer. */
export function bindZones(
  element: HTMLElement,
  zones: readonly ZoneRect[],
  handlers: ZoneHandlers,
  disposer: Disposer,
): () => void {
  const owners = new PointerOwnership();
  const point = (e: PointerEvent) => {
    const r = element.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width || 1, h: r.height || 1 };
  };
  const offs = [
    disposer.listen(element, 'pointerdown', (e: PointerEvent) => {
      const p = point(e);
      const zone = zoneAt(zones, p.x / p.w, p.y / p.h);
      if (zone < 0) return;
      e.preventDefault();
      owners.claim(e.pointerId, zone);
      try {
        element.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events can't be captured */
      }
      handlers.down?.({ zone, pointerId: e.pointerId, x: p.x, y: p.y, event: e });
    }),
    disposer.listen(element, 'pointermove', (e: PointerEvent) => {
      const zone = owners.owner(e.pointerId);
      if (zone === undefined || !handlers.move) return;
      const p = point(e);
      handlers.move({ zone, pointerId: e.pointerId, x: p.x, y: p.y, event: e });
    }),
  ];
  const end = (cancelled: boolean) => (e: PointerEvent) => {
    const zone = owners.release(e.pointerId);
    if (zone === undefined) return;
    const p = point(e);
    handlers.up?.({ zone, pointerId: e.pointerId, x: p.x, y: p.y, event: e, cancelled });
  };
  offs.push(disposer.listen(element, 'pointerup', end(false)));
  offs.push(disposer.listen(element, 'pointercancel', end(true)));
  return () => {
    offs.forEach((off) => off());
    owners.clear();
  };
}

export interface InputService {
  /** Simultaneous touches this device supports (measured in Settings when available). */
  readonly maxTouchPoints: number;
  /** Zone layout for `count` players in the current orientation. */
  layoutZones(count: number): ZoneRect[];
  bindZones(element: HTMLElement, zones: readonly ZoneRect[], handlers: ZoneHandlers): () => void;
}

/** Best guess at simultaneous touch support before the player runs the touch test. */
export function reportedTouchPoints(): number {
  if (typeof navigator === 'undefined') return 1;
  return Math.max(1, navigator.maxTouchPoints || 1);
}
