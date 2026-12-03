import type { SessionPlayer } from '@/core/game/contract';
import { Avatar } from '@/ui';
import { btn } from './ui';

/** Music games: the DJ taps whoever answered first (everyone but the DJ). */
export function DjPick({
  title,
  players,
  exclude,
  onPick,
}: {
  title: string;
  players: readonly SessionPlayer[];
  exclude: number;
  onPick: (seat: number) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <b>{title}</b>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 380 }}>
        {players.map((p, seat) =>
          seat === exclude ? null : (
            <button
              key={p.id}
              type="button"
              onClick={() => onPick(seat)}
              style={{
                ...btn('#fff'),
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 17,
                padding: '8px 14px 8px 8px',
              }}
            >
              <Avatar id={p.avatarId} color={p.color.hex} size={32} />
              {p.name}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
