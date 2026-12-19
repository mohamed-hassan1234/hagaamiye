import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../lib/i18n';
import { BootstrapProvider } from '../lib/bootstrap';
import fixture from './bootstrap.fixture.json';

/** Renders a page inside the same providers the app uses, with real seeded bootstrap data. */
export function renderRoute(path: string, routePattern: string, element: ReactNode) {
  window.__BOOTSTRAP__ = fixture as any;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <BootstrapProvider fallback={<p>loading</p>}>
          <Routes>
            <Route path={routePattern} element={element} />
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </BootstrapProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
