import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { DataState } from '../data-state';

const notConfigured = (kind: string, label: string) =>
  new V2ApiError(422, {
    code: 'POLICY_NOT_APPROVED',
    message: `${label} is not configured: no approved version is in force. Sign off a version in Plant settings.`,
    details: { kind, unitId: null },
    correlationId: 'c-1',
    retryable: false,
  });

const renderState = (error: unknown) =>
  render(
    <MemoryRouter>
      <DataState state="error" error={error} onRetry={() => undefined} />
    </MemoryRouter>,
  );

describe('a plant rule that is not configured (owner N4)', () => {
  it('reads "Plant rule not configured" with the server message naming the rule and a link to its Plant rules card', () => {
    renderState(notConfigured('month_close', 'Month close'));
    expect(screen.getByText('Plant rule not configured')).toBeInTheDocument();
    expect(screen.getByText(/^Month close is not configured: /)).toBeInTheDocument();
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', '/admin?tab=settings#plant-rule-month_close');
  });

  it('a rule without a Plant rules card links to Plant settings; any other failure has no link', () => {
    const view = renderState(notConfigured('loss_accounting', 'Loss accounting'));
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', '/admin?tab=settings');
    view.unmount();
    renderState(new V2ApiError(422, { code: 'UOM_MIXED', message: 'UOM_MIXED', correlationId: 'c-2', retryable: false }));
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
  });
});
