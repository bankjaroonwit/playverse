import { Link } from 'react-router';
import type { GameManifest } from '@/core/game/contract';
import { playerRange } from '@/core/game/registry';
import { useI18n } from '@/core/i18n';
import { Badge, CATEGORY_STYLE, Icon, cx } from '@/ui';
import { GameArt, hasArt } from './GameArt';
import { coverColor } from './gameColors';

/**
 * Game card: the game's own cover colour with its art, name and player count below.
 * `row` is the fixed-width size used in horizontal carousels.
 */
export function GameCard({ game, size = 'md' }: { game: GameManifest; size?: 'md' | 'lg' | 'row' }) {
  const { t, l } = useI18n();
  const cat = CATEGORY_STYLE[game.category];
  const [min, max] = playerRange(game);
  return (
    <Link
      to={`/games/${game.id}`}
      className={cx(
        'group flex flex-col overflow-hidden rounded-card bg-surface shadow-pop',
        'transition-transform active:scale-[0.97]',
        size === 'row' && 'w-40 shrink-0 snap-start',
      )}
    >
      <div
        className={cx(
          'm-1.5 mb-0 flex items-center justify-center rounded-[1.35rem]',
          size === 'lg' ? 'h-40 text-7xl' : 'h-28 text-5xl',
        )}
        style={{ backgroundColor: coverColor(game) }}
      >
        <GameArt
          id={game.id}
          emoji={game.emoji}
          className={cx(
            'transition-transform duration-300 group-hover:scale-105',
            hasArt(game.id) && 'h-full w-full p-2',
          )}
        />
      </div>
      <div className="flex flex-1 flex-col gap-0.5 px-3 pt-2 pb-3">
        <h3 className={cx('leading-tight', size === 'lg' ? 'text-xl' : 'text-base')}>{l(game.name)}</h3>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
          <span>
            {cat.emoji} {t.category[game.category]}
          </span>
          <span className="inline-flex items-center gap-0.5">
            <Icon name="users" size={14} /> {t.common.players(min, max)}
          </span>
          {game.dev && <Badge className="bg-ink text-white">{t.common.devOnly}</Badge>}
        </div>
      </div>
    </Link>
  );
}
