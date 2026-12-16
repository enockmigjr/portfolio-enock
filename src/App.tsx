import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ContentProvider, useContent } from './lib/content';
import { Home } from './pages/Home';
import { ProjectDetail } from './pages/ProjectDetail';
import { NotFound } from './pages/NotFound';

const AdminApp = lazy(() => import('./admin/AdminApp'));

function BootScreen() {
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <div className="boot-screen__mark">
        EMJ<sup>©</sup>
      </div>
      <p className="boot-screen__text">Chargement du portfolio…</p>
      <div className="boot-screen__bar" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="boot-screen boot-screen--error" role="alert">
      <div className="boot-screen__mark">
        EMJ<sup>©</sup>
      </div>
      <p className="boot-screen__text">{message}</p>
      <button type="button" className="btn-pill btn-pill--acid" onClick={onRetry}>
        <span>Réessayer</span>
      </button>
    </div>
  );
}

function PublicGate({ children }: { children: ReactNode }) {
  const { status, error, reload } = useContent();
  if (status === 'loading') return <BootScreen />;
  if (status === 'error') {
    return <ErrorScreen message={error || 'Impossible de charger le portfolio.'} onRetry={reload} />;
  }
  return <>{children}</>;
}

function PublicRoutes() {
  return (
    <ContentProvider>
      <PublicGate>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/chantiers/:slug" element={<ProjectDetail />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </PublicGate>
    </ContentProvider>
  );
}

export function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<BootScreen />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="*" element={<PublicRoutes />} />
    </Routes>
  );
}