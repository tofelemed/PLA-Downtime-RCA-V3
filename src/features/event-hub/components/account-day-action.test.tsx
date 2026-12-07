import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { EventReviewItemView } from '@/api/v2/types/events';

const submit = vi.fn().mockResolvedValue({ requestId: 'req-1' });
const capabilities = { canEditLossAccounting: true };
const request = { submit, isPending: false, isSuccess: false, error: null as unknown };
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/api/v2/queries/unit-cadence', () => ({ useRequestCadence: () => request }));

const { AccountDayAction } = await import('./account-day-action');

/** HDPE-TRAIN Extruder1, sample 2 (the 4 Nov 2026 daily total). Test data only. */
const ITEM: EventReviewItemView = {
  id: 'item-1', eventId: 'event-1', kind: 'declared_grain_mismatch', field: null, state: 'open', resolvedBy: null, resolvedAt: null, createdAt: '2026-11-05T03:21:00Z',
};
const DAILY = { id: 'event-1', unitId: 'unit-ext1', productionDate: '2026-11-04', shiftName: null, eventId: 'MRN-HDPE-EXT1-PLA-20261104-DAILY' };

describe('Account this day per day (P4 4.7, R2)', () => {
  beforeEach(() => {
    submit.mockClear();
    capabilities.canEditLossAccounting = true;
    request.isSuccess = false;
  });

  it('a writer asks for the day cadence of a daily total with exactly the request body', () => {
    render(<AccountDayAction item={ITEM} event={DAILY} />);
    fireEvent.click(screen.getByRole('button', { name: 'Account this day per day' }));
    expect(submit).toHaveBeenCalledWith({
      unitId: 'unit-ext1',
      fromDate: '2026-11-04',
      grain: 'day',
      untilDate: '2026-11-05',
      reason: 'Account 2026-11-04 per day: MRN-HDPE-EXT1-PLA-20261104-DAILY is a daily total',
      reviewItemId: 'item-1',
    });
  });

  it('a shift message on a day period asks for the shift cadence', () => {
    render(<AccountDayAction item={ITEM} event={{ ...DAILY, shiftName: 'Day', eventId: 'MRN-HDPE-EXT1-PLA-20261104-SHIFT-DAY' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Account this day per shift' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ grain: 'shift', reason: 'Account 2026-11-04 per shift: MRN-HDPE-EXT1-PLA-20261104-SHIFT-DAY is a shift total' }));
  });

  it('an operator sees no button', () => {
    capabilities.canEditLossAccounting = false;
    render(<AccountDayAction item={ITEM} event={DAILY} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('once sent it waits for a second person', () => {
    request.isSuccess = true;
    render(<AccountDayAction item={ITEM} event={DAILY} />);
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for a second person to approve');
  });
});
