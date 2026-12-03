/* eslint-disable react-refresh/only-export-components -- style constants live beside the components that use them */
import type { CSSProperties, ReactNode } from 'react';
import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';

/**
 * Small inline-styled building blocks shared by the DOM party games (Stage 4).
 * Games render inside the platform's play area, so everything is absolutely
 * positioned from the host and uses the PLAYVERSE palette.
 */
export const INK = '#231942';
export const SOFT = '#5b4f7a';
export const PINK = '#ff4d8d';
export const GREEN = '#2ec27e';
export const SUN = '#ffc93c';
export const PAPER = '#fff6e9';
export const DISPLAY = 'Mitr, Kanit, sans-serif';

export const shell: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: 12,
  boxSizing: 'border-box',
  fontFamily: 'Kanit, sans-serif',
  color: INK,
  userSelect: 'none',
  overflow: 'hidden',
};

export const center: CSSProperties = {
  ...shell,
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  gap: 14,
};

export function btn(background = '#fff', color = INK): CSSProperties {
  return {
    fontFamily: DISPLAY,
    border: `3px solid ${INK}`,
    borderRadius: 18,
    background,
    color,
    padding: '12px 20px',
    fontSize: 20,
    boxShadow: `0 4px 0 ${INK}`,
    touchAction: 'manipulation',
    cursor: 'pointer',
  };
}

export function Title({ children, size = 30 }: { children: ReactNode; size?: number }) {
  return <div style={{ fontFamily: DISPLAY, fontSize: size, lineHeight: 1.2 }}>{children}</div>;
}

export function Note({ children, color = SOFT }: { children: ReactNode; color?: string }) {
  return <div style={{ fontSize: 15, color, maxWidth: 340, lineHeight: 1.4 }}>{children}</div>;
}

/** Avatar + name pill. */
export function PlayerTag({
  player,
  size = 30,
  big = false,
}: {
  player: SessionPlayer;
  size?: number;
  big?: boolean;
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Avatar id={player.avatarId} color={player.color.hex} size={size} />
      <span style={{ fontFamily: DISPLAY, fontSize: big ? 26 : 16 }}>{player.name}</span>
    </span>
  );
}

/** One line of everyone's running totals. */
export function ScoreStrip({
  players,
  totals,
  highlight,
}: {
  players: readonly SessionPlayer[];
  totals: Readonly<Record<string, number>>;
  highlight?: string;
}) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13 }}>
      {players.map((p) => (
        <span
          key={p.id}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 8px 2px 2px',
            borderRadius: 999,
            border: `2px solid ${p.id === highlight ? INK : 'transparent'}`,
            background: p.id === highlight ? '#fff' : 'rgba(255,255,255,0.6)',
          }}
        >
          <Avatar id={p.avatarId} color={p.color.hex} size={20} />
          {p.name} <b style={{ fontFamily: DISPLAY }}>{totals[p.id] ?? 0}</b>
        </span>
      ))}
    </div>
  );
}
