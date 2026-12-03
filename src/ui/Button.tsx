import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClass, type ButtonStyleProps } from './buttonClass';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';

interface CommonProps extends ButtonStyleProps {
  icon?: IconName;
  children?: ReactNode;
}

export function Button({
  variant,
  size,
  icon,
  block,
  className,
  children,
  type = 'button',
  ...rest
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass({ variant, size, block, className })} {...rest}>
      {icon && <Icon name={icon} size={size === 'lg' ? 24 : 20} />}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  variant,
  size,
  icon,
  block,
  className,
  children,
  replace,
}: CommonProps & { to: string; replace?: boolean }) {
  return (
    <Link to={to} replace={replace} className={buttonClass({ variant, size, block, className })}>
      {icon && <Icon name={icon} size={size === 'lg' ? 24 : 20} />}
      {children}
    </Link>
  );
}

export function IconButton({
  icon,
  label,
  className,
  ...rest
}: { icon: IconName; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-11 items-center justify-center rounded-2xl border-2 border-ink bg-surface text-ink',
        'shadow-pop-sm active:translate-y-[3px] active:shadow-none',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={22} />
    </button>
  );
}
