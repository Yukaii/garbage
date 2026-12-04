import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './welcome.css';
import WelcomeApp from './WelcomeApp';

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <WelcomeApp />
  </StrictMode>
);

// Built pages ship the rendered page (scripts/prerender.ts); the dev server serves an empty root
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
