import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { IntegrationPageGate } from './integration-page-gate';

let capabilities: Capabilities = capabilitiesOf([]);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const show = () =>
  render(
    <MemoryRouter initialEntries={['/connectivity']}>
      <IntegrationPageGate title="Connectivity">
        <p>Console</p>
      </IntegrationPageGate>
    </MemoryRouter>,
  );

/** Pages 43–63 C-1: Connectivity's own refusal carries the eyebrow "Administration" (owner 14 Dec 2026), with no breadcrumb. */
describe('IntegrationPageGate', () => {
  it('a refused user meets the eyebrow "Administration" above the title', () => {
    capabilities = capabilitiesOf(['integration_admin']);
    show();
    expect(screen.queryByText('Console')).toBeNull();
    expect(screen.getByText('Administration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Connectivity' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('SuperAdmin opens the page', () => {
    capabilities = capabilitiesOf(['SuperAdmin']);
    show();
    expect(screen.getByText('Console')).toBeInTheDocument();
  });
});
