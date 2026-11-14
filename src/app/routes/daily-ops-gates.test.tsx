import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { RouteCapabilityGate } from './route-capability-gate';
import { PRODUCTION_ROUTES } from './production';
import { PLANNING_ROUTES } from './production-planning';
import { withMenuGates } from './route-gates';
import type { AppRoute } from './route-types';

let capabilities: Capabilities = capabilitiesOf([]);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

/** The refusal a role sees at `path` (`at`: the address typed, for a route with a parameter): its route entry's gate, as the app renders it. */
function refuse(path: string, { routes = PLANNING_ROUTES, at = path, roles = ['operator'] }: { routes?: readonly AppRoute[]; at?: string; roles?: string[] } = {}) {
  const entry = withMenuGates(routes).find((candidate) => candidate.path === path);
  capabilities = capabilitiesOf(roles);
  render(
    <MemoryRouter initialEntries={[at]}>
      <Routes>
        <Route path={path} element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>Page</p></RouteCapabilityGate>} />
      </Routes>
    </MemoryRouter>,
  );
  return entry;
}

/** UI review 37.4 / 38.4: the Daily operations pages refuse an operator under their section's eyebrow (C-1). */
describe('Daily operations refusals keep the section eyebrow', () => {
  it('Month close: "Daily operations" above "Month close"', () => {
    expect(refuse('/month-close')).toMatchObject({ requires: 'canViewAnalysis', gateTitle: 'Month close', gateEyebrow: 'Daily operations' });
    expect(screen.getByText('Daily operations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Month close' })).toBeInTheDocument();
    expect(screen.queryByText('Page')).toBeNull();
  });

  it('Measurement uncertainty: "Daily operations" above "Measurement uncertainty"', () => {
    expect(refuse('/measurement-uncertainty')).toMatchObject({ requires: 'canViewAnalysis', gateTitle: 'Measurement uncertainty', gateEyebrow: 'Daily operations' });
    expect(screen.getByText('Daily operations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Measurement uncertainty' })).toBeInTheDocument();
    expect(screen.queryByText('Page')).toBeNull();
  });
});

/** UI review 31.8 (page 31 ruling 22): the event form refuses a reader under the section's eyebrow, with the way back to the list. */
describe('the event form routes keep the eyebrow and lead back to the Event Hub', () => {
  it.each([
    ['/events/new', '/events/new', 'New event'],
    ['/events/:eventId/edit', '/events/e1/edit', 'Edit event'],
  ])('%s: "Daily operations" above "%s", the flat "Event Hub" link to the list, no form', (path, at, title) => {
    expect(refuse(path, { routes: PRODUCTION_ROUTES, at, roles: ['viewer'] })).toMatchObject({ requires: 'canWriteEvents', gateTitle: title, gateEyebrow: 'Daily operations' });
    expect(screen.getByText('Daily operations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Event Hub' })).toHaveAttribute('href', '/events');
    expect(screen.queryByText('Page')).toBeNull();
  });
});
