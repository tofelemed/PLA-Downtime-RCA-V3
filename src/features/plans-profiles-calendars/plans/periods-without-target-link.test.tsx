import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { describeError } from '@/features/ux-kit/errors';
import { PeriodsWithoutTargetLink } from './periods-without-target-link';

const refusal = (code: string) => new V2ApiError(422, { code, message: 'refused', retryable: false, correlationId: null });
const show = (error: unknown) =>
  render(
    <MemoryRouter>
      <PeriodsWithoutTargetLink error={error} unitId="unit 1" />
    </MemoryRouter>,
  );

describe('approval refused for periods without a target (S2, owner 10 Dec 2026)', () => {
  it('links to Profiles & rates for the plan unit', () => {
    show(refusal('PERIODS_WITHOUT_TARGET'));
    expect(screen.getByRole('link', { name: 'Open Profiles & rates' })).toHaveAttribute('href', '/setup/profiles?unitId=unit%201');
  });

  it('says why in plain words', () => {
    expect(describeError(refusal('PERIODS_WITHOUT_TARGET')).message).toContain('No planning rate covers them');
  });

  it.each([[refusal('PLAN_OVERLAP')], [null], [new Error('network')]])('shows nothing for another outcome', (error) => {
    show(error);
    expect(screen.queryByTestId('periods-without-target-link')).toBeNull();
  });
});
