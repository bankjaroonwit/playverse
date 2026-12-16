import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/mitr/500.css';
import '@fontsource/mitr/600.css';
import '@fontsource/kanit/400.css';
import '@fontsource/kanit/500.css';
import './styles/index.css';
import { router } from './app/router';
import { startAppAudio } from './app/appAudio';
import { bootstrap } from './app/bootstrap';

// After a deploy, a page that was already open still points at the old build's
// chunk files, which no longer exist, so every game and lazy page fails to load.
// Reload once to pick up the new build (at most once a minute, to avoid a loop).
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'playverse:chunk-reload';
  const last = Number(sessionStorage.getItem(KEY) ?? 0);
  if (Date.now() - last < 60_000) return;
  event.preventDefault();
  sessionStorage.setItem(KEY, String(Date.now()));
  window.location.reload();
});

// Offline play: install the service worker that keeps every game on the device.
// It updates itself in the background whenever a new version is deployed.
// Registered after the page has loaded, so caching every game (a few MB) never
// competes with the first screen on a slow connection.
if (import.meta.env.PROD) registerSW();

bootstrap();
// Intro jingle, menu clicks and menu music (audio unlocks on the first tap).
startAppAudio(
  () => router.state.location.pathname,
  (cb) => router.subscribe(cb),
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

// Fade out the opening screen from index.html once the app has drawn, but keep it up
// long enough on fast loads for its intro animation to play.
const splash = document.getElementById('splash');
if (splash) {
  const remove = () => splash.remove();
  window.setTimeout(
    () => {
      splash.classList.add('out');
      splash.addEventListener('transitionend', remove, { once: true });
      window.setTimeout(remove, 600);
    },
    Math.max(0, 1500 - performance.now()),
  );
}
