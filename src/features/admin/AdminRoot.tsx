import { lazy, Suspense, useEffect } from 'react';
import { useAdmin } from '@/stores/admin';

const AdminConsole = lazy(() => import('./AdminConsole'));

/** Is the key press inside something the player is typing into? */
function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/**
 * Opens the admin console with the ` (backquote) key, or by tapping the version number in
 * Settings seven times (phones have no backquote key handy).
 */
export function AdminRoot() {
  const open = useAdmin((s) => s.open);
  const setOpen = useAdmin((s) => s.setOpen);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === '`' || e.key === '~') && !typing(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setOpen(!useAdmin.getState().open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <AdminConsole />
    </Suspense>
  );
}
