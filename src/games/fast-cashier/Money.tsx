import type { CSSProperties } from 'react';
import { isNote, type Tell } from './logic';

/** Thai money colours: 20 green, 50 blue, 100 red, 500 purple, 1000 brown. */
const NOTE: Record<number, string> = {
  20: '#4fae5b',
  50: '#4391d9',
  100: '#dd5548',
  500: '#8f62c4',
  1000: '#a78462',
};
/** The wrong ink a forger used. */
const WRONG_INK: Record<number, string> = {
  20: '#dd5548',
  50: '#4fae5b',
  100: '#4391d9',
  500: '#4fae5b',
  1000: '#4391d9',
};

/** A toy note (with an elephant) or coin. The note's three marks are what a fake gets wrong. */
export function Money({
  v,
  size,
  tell,
  baht,
  bahtFake,
}: {
  v: number;
  size: 'till' | 'tray' | 'paid';
  tell?: Tell | null;
  baht: string;
  bahtFake: string;
}) {
  if (!isNote(v)) return <span className={`fc-coin c${v} ${size}`}>{v}</span>;
  return (
    <span
      className={`fc-note ${size}`}
      style={{ '--n': tell === 'color' ? WRONG_INK[v] : NOTE[v] } as CSSProperties}
    >
      {size === 'paid' ? (
        <>
          <i>{tell === 'face' ? '🐒' : '🐘'}</i>
          <span>
            <b>{v}</b>
            <small>{tell === 'spelling' ? bahtFake : baht}</small>
          </span>
        </>
      ) : (
        <b>{v}</b>
      )}
    </span>
  );
}
