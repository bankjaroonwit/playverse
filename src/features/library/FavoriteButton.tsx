import { useState } from 'react';
import { useI18n } from '@/core/i18n';
import { createHapticsService, playSound, unlockAudio } from '@/core/services';
import { useSettings } from '@/stores/settings';
import { Icon, cx } from '@/ui';

const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315];
const haptics = createHapticsService(() => useSettings.getState().haptics);

/**
 * Heart toggle for a game, with a pop, ring and spark burst when it is added.
 * Callers position it (absolute or relative); keyframes fav-* live in styles/index.css.
 */
export function FavoriteButton({ gameId, className }: { gameId: string; className?: string }) {
  const { t } = useI18n();
  const on = useSettings((s) => s.favorites.includes(gameId));
  const toggle = useSettings((s) => s.toggleFavorite);
  // Bumped on every press so the animation restarts; sign says which way it went.
  const [burst, setBurst] = useState(0);

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? t.library.unfavorite : t.library.favorite}
      title={on ? t.library.unfavorite : t.library.favorite}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(gameId);
        setBurst((b) => (on ? -(Math.abs(b) + 1) : Math.abs(b) + 1));
        if (useSettings.getState().sound) void unlockAudio().then(() => playSound(on ? 'tap' : 'score'));
        haptics.vibrate(on ? 'light' : 'success');
      }}
      className={cx(
        'grid size-9 place-items-center rounded-full bg-white/85 shadow-pop-sm backdrop-blur-sm',
        'transition-colors active:scale-95',
        on ? 'text-[#f43f5e]' : 'text-ink/55',
        className,
      )}
    >
      <Icon
        key={burst}
        name="heart"
        size={20}
        fill={on ? 'currentColor' : 'none'}
        style={{
          animation: burst ? `${burst > 0 ? 'fav-pop' : 'fav-unpop'} 420ms ease-out both` : undefined,
        }}
      />
      {burst > 0 && (
        <span key={`b${burst}`} className="pointer-events-none absolute inset-0">
          <span
            className="absolute inset-0 rounded-full border-2 border-[#f43f5e]"
            style={{ animation: 'fav-ring 520ms ease-out both' }}
          />
          {SPARKS.map((a, i) => (
            <span
              key={a}
              className="absolute top-1/2 left-1/2 -mt-[3px] -ml-[3px] size-1.5 rounded-full"
              style={
                {
                  '--a': `${a}deg`,
                  background: i % 2 ? '#fbbf24' : '#f43f5e',
                  animation: `fav-spark 560ms ${i * 12}ms cubic-bezier(.2,.7,.3,1) both`,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}
    </button>
  );
}
