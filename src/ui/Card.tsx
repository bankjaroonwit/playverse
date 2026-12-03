import type { HTMLAttributes } from 'react';
import { cx } from './cx';

/**
 * Rounded, outlined surface. Pass a `bg-*` or `shadow-*` class to replace the default
 * background or shadow (Tailwind can't resolve two conflicting utilities by order).
 */
export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        'rounded-card border-2 border-ink p-4',
        !/(^|\s)bg-/.test(className) && 'bg-surface',
        !/(^|\s)shadow-/.test(className) && 'shadow-pop',
        className,
      )}
      {...rest}
    />
  );
}
