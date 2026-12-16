import { useI18n } from '@/core/i18n';
import { cx } from '@/ui';
import { levelFor, rankFor } from './progression';

/** "🎮 Lv 7" pill in the colour of the level's rank. */
export function LevelBadge({
  xp,
  className,
  showRank,
}: {
  xp: number;
  className?: string;
  showRank?: boolean;
}) {
  const { t, l } = useI18n();
  const { level } = levelFor(xp);
  const rank = rankFor(level);
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-pill px-2 py-0.5 font-display text-xs whitespace-nowrap text-ink',
        className,
      )}
      style={{ backgroundColor: rank.hex }}
    >
      {rank.emoji} {t.profiles.level(level)}
      {showRank && <span className="font-sans font-medium opacity-80">· {l(rank.name)}</span>}
    </span>
  );
}

/** Progress through the current level. */
export function XpBar({ xp, className, thin }: { xp: number; className?: string; thin?: boolean }) {
  const { into, need, level } = levelFor(xp);
  return (
    <span
      className={cx('block overflow-hidden rounded-pill bg-surface-2', thin ? 'h-1.5' : 'h-2.5', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={need}
      aria-valuenow={into}
    >
      <span
        className="block h-full rounded-pill transition-[width] duration-700"
        style={{ width: `${(into / need) * 100}%`, backgroundColor: rankFor(level).hex }}
      />
    </span>
  );
}
