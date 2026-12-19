import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './lib/i18n';
import './styles.css';
import App, { PageFallback } from './App';
import { BootstrapProvider } from './lib/bootstrap';
import { BootError } from './components/BootError';
import { gsap } from 'gsap';

// dev-only: lets automated visual checks fast-forward animations
if (import.meta.env.DEV) (window as any).gsap = gsap;

const AdminApp = lazy(() => import('./admin/AdminApp'));
const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          {/* The CMS is a separate lazily-loaded bundle and never needs public bootstrap data. */}
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={<PageFallback />}>
                <AdminApp />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <BootstrapProvider fallback={<BootError />}>
                <App />
              </BootstrapProvider>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
