import { Link } from 'react-router';
import type { GameManifest } from '@/core/game/contract';
import { playerRange } from '@/core/game/registry';
import { useI18n } from '@/core/i18n';
import { Badge, CATEGORY_STYLE, Icon, cx } from '@/ui';
import { GameArt, hasArt } from './GameArt';

export function GameCard({ game, size = 'md' }: { game: GameManifest; size?: 'md' | 'lg' }) {
  const { t, l } = useI18n();
  const cat = CATEGORY_STYLE[game.category];
  const [min, max] = playerRange(game);
  return (
    <Link
      to={`/games/${game.id}`}
      className={cx(
        'group flex flex-col overflow-hidden rounded-card border-2 border-ink bg-surface shadow-pop',
        'transition-transform active:translate-y-[3px] active:shadow-none',
      )}
    >
      <div
        className={cx('flex items-center justify-center', size === 'lg' ? 'h-36 text-7xl' : 'h-24 text-5xl')}
        style={{ backgroundColor: `${cat.hex}26` }}
      >
        <GameArt
          id={game.id}
          emoji={game.emoji}
          className={cx(
            'transition-transform group-hover:scale-105',
            hasArt(game.id) && 'h-full w-full p-1.5',
          )}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t-2 border-ink p-3">
        <h3 className={cx('leading-tight', size === 'lg' ? 'text-xl' : 'text-base')}>{l(game.name)}</h3>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
          <Badge color={cat.hex}>
            {cat.emoji} {t.category[game.category]}
          </Badge>
          <span className="inline-flex items-center gap-0.5">
            <Icon name="users" size={14} /> {t.common.players(min, max)}
          </span>
          {game.dev && <Badge className="bg-ink text-white">{t.common.devOnly}</Badge>}
        </div>
      </div>
    </Link>
  );
}
