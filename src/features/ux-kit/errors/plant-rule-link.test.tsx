import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { DataState } from '../data-state';
import { CrumbReachProvider } from '../page-layout/crumb-reach';

const notConfigured = (kind: string, label: string) =>
  new V2ApiError(422, {
    code: 'POLICY_NOT_APPROVED',
    message: `${label} is not configured: no approved version is in force. Sign off a version in Plant settings.`,
    details: { kind, unitId: null },
    correlationId: 'c-1',
    retryable: false,
  });

const renderState = (error: unknown, reach: (to: string) => boolean = () => true) =>
  render(
    <MemoryRouter>
      <CrumbReachProvider reach={reach}>
        <DataState state="error" error={error} onRetry={() => undefined} />
      </CrumbReachProvider>
    </MemoryRouter>,
  );

describe('a plant rule that is not configured (owner N4)', () => {
  it('reads "Plant rule not configured" with the server message naming the rule and a link to its Plant rules card', () => {
    renderState(notConfigured('month_close', 'Month close'));
    expect(screen.getByText('Plant rule not configured')).toBeInTheDocument();
    expect(screen.getByText(/^Month close is not configured: /)).toBeInTheDocument();
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', '/admin?tab=settings#plant-rule-month_close');
    // M3: a not-configured state, not a failure: neutral, no Retry (signing off is the only way forward)
    expect(document.querySelector('[data-state]')).toHaveAttribute('data-state', 'not-configured');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it.each([
    ['loss_accounting', '/admin?tab=settings#loss-accounting', 'Open Plant settings'],
    ['source_authority', '/connectivity/source-authority', 'Open Source priority'],
    ['valuation_basis', '/finance?tab=policies', 'Open Valuation'],
  ])('a %s rule links to the page that holds it', (kind, href, label) => {
    renderState(notConfigured(kind, 'The rule'));
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', href);
    expect(screen.getByTestId('plant-rule-link')).toHaveTextContent(label);
  });

  it('shows no link to a page the user cannot open (an operator without the admin panel)', () => {
    renderState(notConfigured('oee_policy', 'OEE rules'), (to) => !to.startsWith('/admin'));
    expect(screen.getByText('Plant rule not configured')).toBeInTheDocument();
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });

  it('any other failure has no link', () => {
    renderState(new V2ApiError(422, { code: 'UOM_MIXED', message: 'UOM_MIXED', correlationId: 'c-2', retryable: false }));
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });
});
