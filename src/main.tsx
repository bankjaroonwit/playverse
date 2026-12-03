import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import '@fontsource/mitr/500.css';
import '@fontsource/mitr/600.css';
import '@fontsource/kanit/400.css';
import '@fontsource/kanit/500.css';
import './styles/index.css';
import { router } from './app/router';
import { bootstrap } from './app/bootstrap';

bootstrap();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
