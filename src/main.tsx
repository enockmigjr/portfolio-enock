import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/archivo';
import '@fontsource-variable/archivo/wght-italic.css';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './styles/base.css';
import './styles/public-a.css';
import './styles/public-b.css';
import './styles/public-c.css';
import './styles/public-d.css';
import './styles/public-e.css';
import './styles/public-f.css';
import './styles/public-g.css';
import './styles/pages.css';
import './styles/admin.css';
import { App } from './App';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Élément racine introuvable.');

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);