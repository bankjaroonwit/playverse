import { Suspense } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { useI18n } from '@/core/i18n';
import { Icon, cx, type IconName } from '@/ui';

const NAV: {
  to: string;
  icon: IconName;
  key: 'home' | 'library' | 'tournament' | 'profiles' | 'settings';
}[] = [
  { to: '/', icon: 'home', key: 'home' },
  { to: '/library', icon: 'grid', key: 'library' },
  { to: '/tournament', icon: 'trophy', key: 'tournament' },
  { to: '/profiles', icon: 'user', key: 'profiles' },
  { to: '/settings', icon: 'gear', key: 'settings' },
];

export function PageFallback() {
  return (
    <div className="flex justify-center py-16">
      <div className="size-10 animate-spin rounded-full border-4 border-line border-t-pop" />
    </div>
  );
}

/** Layout for every page except the Game Screen (which is full-screen, no navigation). */
export function AppShell() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <main className="pt-safe px-safe flex-1 pb-28">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <nav
        aria-label="main"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-3xl border-t-2 border-ink bg-surface/95 backdrop-blur"
      >
        <ul className="grid grid-cols-5">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 pt-1.5 text-[11px] font-medium',
                    isActive ? 'text-pop-ink' : 'text-ink-soft',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cx('rounded-pill px-3 py-0.5 transition-colors', isActive && 'bg-pop/15')}
                    >
                      <Icon name={item.icon} size={22} />
                    </span>
                    {t.nav[item.key]}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ScrollRestoration />
    </div>
  );
}
