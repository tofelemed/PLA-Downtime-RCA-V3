import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { RouteCapabilityGate } from './route-capability-gate';
import { PLANNING_ROUTES } from './production-planning';
import { withMenuGates } from './route-gates';

let capabilities: Capabilities = capabilitiesOf([]);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

/** The refusal an operator sees at `path`: the gate of its route entry, as the app renders it. */
function refuse(path: string) {
  const entry = withMenuGates(PLANNING_ROUTES).find((candidate) => candidate.path === path);
  capabilities = capabilitiesOf(['operator']);
  render(
    <MemoryRouter initialEntries={[path]}>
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
