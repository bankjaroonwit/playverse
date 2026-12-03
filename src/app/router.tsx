import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import HomePage from '@/pages/HomePage';
import { AppShell, PageFallback } from './AppShell';
import { ErrorPage } from './ErrorPage';

// Route-level code splitting: only Home ships in the initial bundle.
const LibraryPage = lazy(() => import('@/pages/LibraryPage'));
const GameDetailsPage = lazy(() => import('@/pages/GameDetailsPage'));
const PlayPage = lazy(() => import('@/pages/PlayPage'));
const ResultsPage = lazy(() => import('@/pages/ResultsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const stub = (name: 'PlayerSetupPage' | 'GameConfigPage' | 'TournamentPage' | 'ProfilesPage') =>
  lazy(() => import('@/pages/StubPages').then((m) => ({ default: m[name] })));
const PlayerSetupPage = stub('PlayerSetupPage');
const GameConfigPage = stub('GameConfigPage');
const TournamentPage = stub('TournamentPage');
const ProfilesPage = stub('ProfilesPage');

export const router = createBrowserRouter([
  {
    errorElement: <ErrorPage />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'library', element: <LibraryPage /> },
          { path: 'games/:id', element: <GameDetailsPage /> },
          { path: 'setup/:id', element: <PlayerSetupPage /> },
          { path: 'configure/:id', element: <GameConfigPage /> },
          { path: 'results', element: <ResultsPage /> },
          { path: 'tournament', element: <TournamentPage /> },
          { path: 'profiles', element: <ProfilesPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
      {
        // Game Screen: full-screen, outside the navigation shell.
        path: 'play/:id',
        element: (
          <Suspense fallback={<PageFallback />}>
            <PlayPage />
          </Suspense>
        ),
      },
    ],
  },
]);
