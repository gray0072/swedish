import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { routes } from './routes';
import { markUpdateReady, watchForUpdates } from './lib/appUpdate';
import './styles/index.css';

// A new version waits until the learner is off a quiz — see lib/appUpdate.ts.
const updateSW = registerSW({
  onNeedRefresh: () => markUpdateReady(() => updateSW()),
  onRegisteredSW: (_url, registration) => registration && watchForUpdates(registration),
});

// A data router (not <HashRouter>) because `useBlocker` — the guard that asks before a quiz is
// left by Back or a link — only exists there. The URLs are the same `#/…` hashes as before.
const router = createHashRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
