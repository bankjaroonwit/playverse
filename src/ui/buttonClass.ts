import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'sun';
export type ButtonSize = 'md' | 'lg';

export interface ButtonStyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
}

const base =
  'inline-flex items-center justify-center gap-2 font-display font-medium select-none transition-transform ' +
  'active:translate-y-[3px] active:shadow-none disabled:opacity-50 disabled:pointer-events-none min-h-11';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-pop text-white border-2 border-ink shadow-pop-sm',
  sun: 'bg-sun text-ink border-2 border-ink shadow-pop-sm',
  secondary: 'bg-surface text-ink border-2 border-ink shadow-pop-sm',
  ghost: 'bg-transparent text-ink hover:bg-surface-2',
};

const sizes: Record<ButtonSize, string> = {
  md: 'px-4 py-2 text-base rounded-2xl',
  lg: 'px-6 py-3.5 text-lg rounded-3xl',
};

/** Button styling, also usable on links and anchors. */
export function buttonClass({ variant = 'primary', size = 'md', block, className }: ButtonStyleProps) {
  return cx(base, variants[variant], sizes[size], block && 'w-full', className);
}
