import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { EventReviewItemView, ReviewItemKind } from '@/api/v2/types/events';

const submit = vi.fn().mockResolvedValue(undefined);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canWriteEvents: true, canEditLossAccounting: true }) }));
vi.mock('@/api/v2/queries/unit-cadence', () => ({ useRequestCadence: () => ({ submit: vi.fn(), isPending: false, isSuccess: false, error: null }) }));
vi.mock('@/api/v2/queries/event-commands', () => ({ useResolveReviewItem: () => ({ submit, isPending: false, error: null }) }));
vi.mock('../hooks/use-plant-format', () => ({ usePlantFormat: () => ({ dateTime: () => '28 Oct 10:00', shortDateTime: () => '28 Oct 10:00' }) }));

const { ReviewItemsList } = await import('./review-items-list');

const EVENT = { id: 'event-1', rowVersion: 3, startTime: '2026-10-28T06:00:00Z', endTime: '2026-10-28T06:30:00Z' };
const item = (kind: ReviewItemKind, field: string | null): EventReviewItemView => ({
  id: `item-${kind}`, eventId: EVENT.id, kind, field, state: 'open', resolvedBy: null, resolvedAt: null, createdAt: '2026-10-28T06:31:00Z',
});

describe('review item decisions (F2)', () => {
  it('a source re-coding is labelled and can only be dismissed', () => {
    const recoded = item('source_reason_changed', 'reason');
    render(<ReviewItemsList event={EVENT} items={[recoded]} />);
    expect(screen.getByText('Source now reports a different reason')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept the source value' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Keep the manual value' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(submit).toHaveBeenCalledWith({ item: recoded, event: EVENT, decision: 'dismiss' });
  });

  it('a source/override conflict keeps the keep / accept decision', () => {
    render(<ReviewItemsList event={EVENT} items={[item('source_vs_override_conflict', 'description')]} />);
    expect(screen.getByRole('button', { name: 'Keep the manual value' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept the source value' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
  });

  it('a grain item of a dated event offers "Account this day per day" beside Dismiss (P4 4.7)', () => {
    const daily = { ...EVENT, unitId: 'unit-ext1', productionDate: '2026-11-04', shiftName: null, eventId: 'MRN-HDPE-EXT1-PLA-20261104-DAILY' };
    render(<ReviewItemsList event={daily} items={[item('declared_grain_mismatch', null)]} />);
    expect(screen.getByText("Does not fit the unit's PLA cadence")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account this day per day' })).toBeInTheDocument();
  });
});
