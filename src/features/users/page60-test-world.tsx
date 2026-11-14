import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocationProbe } from '@/features/rca/pages/page18-location-probe';

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

/** Renders `element` at `entry` under `pattern`; other addresses show "Another page". */
export function renderAt(element: ReactNode, entry: string, pattern: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <LocationProbe onChange={(address) => (where.current = address)} />
        <Routes>
          <Route path={pattern} element={element} />
          <Route path="*" element={<p>Another page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
