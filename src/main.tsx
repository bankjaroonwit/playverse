import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import '@fontsource/mitr/500.css';
import '@fontsource/mitr/600.css';
import '@fontsource/kanit/400.css';
import '@fontsource/kanit/500.css';
import './styles/index.css';
import { router } from './app/router';
import { startAppAudio } from './app/appAudio';
import { bootstrap } from './app/bootstrap';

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
