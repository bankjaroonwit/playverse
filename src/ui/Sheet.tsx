import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from './cx';

/** Centered modal sheet. Traps initial focus; Escape triggers onClose when provided. */
export function Sheet({
  open,
  onClose,
  labelledBy,
  children,
  className,
}: {
  open: boolean;
  onClose?: () => void;
  labelledBy?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>('button, [href], [tabindex]')?.focus();
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cx(
          'w-full max-w-sm animate-pop-in rounded-card border-2 border-ink bg-surface p-6 shadow-pop',
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
