import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet } from 'react-router';
import { AdminRoot } from '@/features/admin/AdminRoot';
import HomePage from '@/pages/HomePage';
import { AppShell, PageFallback } from './AppShell';
import { ErrorPage } from './ErrorPage';

// Route-level code splitting: only Home ships in the initial bundle.
const LibraryPage = lazy(() => import('@/pages/LibraryPage'));
const GameDetailsPage = lazy(() => import('@/pages/GameDetailsPage'));
const loadPlayPage = () => import('@/pages/PlayPage');
const PlayPage = lazy(loadPlayPage);
// Fetch the Game Screen early, so starting a game never shows a page spinner first.
if (typeof window !== 'undefined') setTimeout(() => void loadPlayPage().catch(() => undefined), 1200);
const ResultsPage = lazy(() => import('@/pages/ResultsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const PlayerSetupPage = lazy(() => import('@/pages/PlayerSetupPage'));
const GameConfigPage = lazy(() => import('@/pages/GameConfigPage'));
const ProfilesPage = lazy(() => import('@/pages/ProfilesPage'));
const TouchTestPage = lazy(() => import('@/pages/TouchTestPage'));
const TournamentPage = lazy(() => import('@/features/tournament/TournamentPage'));

export const router = createBrowserRouter(
  [
    {
      errorElement: <ErrorPage />,
      element: (
        <>
          <Outlet />
          <AdminRoot />
        </>
      ),
      children: [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <HomePage /> },
            { path: 'library', element: <LibraryPage /> },
            { path: 'games/:id', element: <GameDetailsPage /> },
            { path: 'setup', element: <PlayerSetupPage /> },
            { path: 'setup/:id', element: <PlayerSetupPage /> },
            { path: 'configure/:id', element: <GameConfigPage /> },
            { path: 'results', element: <ResultsPage /> },
            { path: 'tournament', element: <TournamentPage /> },
            { path: 'profiles', element: <ProfilesPage /> },
            { path: 'settings', element: <SettingsPage /> },
          ],
        },
        {
          path: 'settings/touch',
          element: (
            <Suspense fallback={<PageFallback />}>
              <TouchTestPage />
            </Suspense>
          ),
        },
        {
          // Game Screen: full-screen, outside the navigation shell.
          path: 'play/:id',
          element: (
            // Plain backdrop, no spinner: the game's own intro card takes over at once.
            <Suspense fallback={<div className="fixed inset-0 bg-canvas" />}>
              <PlayPage />
            </Suspense>
          ),
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);
