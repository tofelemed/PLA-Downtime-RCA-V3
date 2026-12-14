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

const renderState = (error: unknown, reach: (to: string) => boolean = () => true, at = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[at]}>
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
    // B3 (10 Dec 2026): the plant rules are on Loss accounting rules
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', '/setup/loss-accounting#plant-rule-month_close');
    expect(screen.getByTestId('plant-rule-link')).toHaveTextContent('Open Loss accounting rules');
    // M3: a not-configured state, not a failure: neutral, no Retry (signing off is the only way forward)
    expect(document.querySelector('[data-state]')).toHaveAttribute('data-state', 'not-configured');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('an approved rule that starts after the date never reads "not configured" (owner, 11 Dec 2026)', () => {
    const message = 'Loss accounting: the approved version applies from 11 Dec 2026, 10:17, so it does not cover 11 Nov 2026, 06:00.';
    const details = { kind: 'loss_accounting', unitId: null, requestedAt: '2026-11-11T02:30:00.000Z', appliesFrom: '2026-12-11T06:47:00.000Z' };
    renderState(new V2ApiError(422, { code: 'POLICY_NOT_APPROVED', message, details, correlationId: 'c-3', retryable: false }));
    expect(screen.getByText('Plant rule does not cover this date')).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/not configured/i)).toBeNull();
    expect(document.querySelector('[data-state]')).toHaveAttribute('data-state', 'rule-not-in-force');
    expect(screen.getByTestId('plant-rule-link')).toHaveTextContent('Open Loss accounting rules');
  });

  it.each([
    ['loss_accounting', '/setup/loss-accounting#loss-accounting', 'Open Loss accounting rules'],
    ['valuation_basis', '/finance?tab=policies', 'Open Valuation'],
    ['rca_policy', '/master-data/rca/triggers', 'Open RCA triggers'],
  ])('a %s rule links to the page that holds it', (kind, href, label) => {
    renderState(notConfigured(kind, 'The rule'));
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', href);
    expect(screen.getByTestId('plant-rule-link')).toHaveTextContent(label);
  });

  it('shows no link to a page the user cannot open (an operator without the admin panel)', () => {
    renderState(notConfigured('oee_policy', 'OEE rules'), (to) => !to.startsWith('/setup/loss-accounting'));
    expect(screen.getByText('Plant rule not configured')).toBeInTheDocument();
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });

  it('no link to the page the reader is on: it would only reload it (B3)', () => {
    renderState(notConfigured('loss_accounting', 'Loss accounting'), () => true, '/setup/loss-accounting');
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
    renderState(notConfigured('valuation_basis', 'Valuation'), () => true, '/finance?tab=demand');
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });

  it('a rule of another page still links there from Loss accounting rules', () => {
    renderState(notConfigured('valuation_basis', 'Valuation'), () => true, '/setup/loss-accounting');
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', '/finance?tab=policies');
  });

  it('source priority has no page any more (owner 12 Dec 2026): no link', () => {
    renderState(notConfigured('source_authority', 'Source priority'), () => true, '/setup/loss-accounting');
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });

  it('any other failure has no link', () => {
    renderState(new V2ApiError(422, { code: 'UOM_MIXED', message: 'UOM_MIXED', correlationId: 'c-2', retryable: false }));
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });
});
