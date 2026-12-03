import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export function Chip({
  active,
  children,
  className,
  ...rest
}: { active?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill border-2 px-3.5 text-sm font-medium transition-colors',
        active ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  color,
  className,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-xs font-medium',
        className,
      )}
      style={color ? { backgroundColor: `${color}22`, color: 'var(--color-ink)' } : undefined}
    >
      {children}
    </span>
  );
}
