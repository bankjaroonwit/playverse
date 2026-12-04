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
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)]"
      >
        <ul className="pointer-events-auto mx-auto grid h-[4.25rem] max-w-md grid-cols-5 rounded-[1.75rem] bg-surface/90 px-1.5 shadow-lift ring-1 ring-line/60 backdrop-blur-md">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex h-full flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors',
                    isActive ? 'text-pop-ink' : 'text-ink-soft',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cx(
                        'grid h-8 w-12 place-items-center rounded-pill transition-all duration-200',
                        isActive ? 'bg-pop text-white' : '',
                      )}
                    >
                      <Icon name={item.icon} size={21} />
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
