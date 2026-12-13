import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { actAs } from '@/test/acting-user';
import { EventDetailViews } from './event-detail-views';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

vi.mock('@/api/v2/queries/production-events', () => ({
  useProductionEventHistory: () => ({ data: { revisions: [], reviewItems: [], coding: [], relations: [] }, refetch: vi.fn() }),
}));
vi.mock('./source-effective-table', () => ({ SourceEffectiveTable: () => <p>Effective values</p> }));
vi.mock('./revision-timeline', () => ({ RevisionTimeline: () => <p>Revision timeline</p> }));
vi.mock('@/features/master-data/reliability/work-orders/repair-evidence-panel', () => ({ RepairEvidencePanel: () => <p>Repair evidence</p> }));
vi.mock('../stop-links/stop-links-panel', () => ({ StopLinksPanel: () => <p>Stop relationships</p> }));
vi.mock('./review-items-list', () => ({ ReviewItemsList: () => <p>Source conflict items</p> }));

const event = (physicalType: string): ProductionEventView => ({
  id: 'event-1', canonicalId: 'event-1', eventId: null, tenantId: 'plant-1', unitId: 'unit-1', assetId: null,
  originUnitId: null, originAssetId: null, plannedEndTime: null, planId: null, reasonCodeId: null, rcaId: null,
  eventType: null, status: null, source: null, sourceKind: 'manual', severity: null, description: null,
  startTime: '2026-10-15T10:00:00Z', endTime: '2026-10-15T11:00:00Z', isOpen: false,
  durationSeconds: 3600, elapsedSeconds: 3600, asOf: '2026-10-15T12:00:00Z',
  classification: { physicalType, scheduleClass: 'unplanned', oeeComponent: 'quality', impactMode: 'none', impactFraction: null },
  classificationBasis: null, impactCodeId: null, uncodedShare: null, states: { physical: 'closed', coding: 'coded', rca: 'none' },
  quantity: '2.7', quantityUom: 't', cost: null, value: null, occurrenceId: 'occurrence-1', supersededByEventId: null, rowVersion: 1,
});

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

function open(type: string, tab: string) {
  return render(
    <MemoryRouter initialEntries={[`/events/event-1?tab=${tab}&keep=scope`]}>
      <EventDetailViews event={event(type)} />
      <Location />
    </MemoryRouter>,
  );
}

const nav = () => screen.getByRole('navigation', { name: 'Event details' });
const current = () => within(nav()).getAllByRole('link').find((link) => link.getAttribute('aria-current') === 'page')?.textContent;
const view = () => screen.getByTestId('event-view');

beforeEach(() => actAs('SuperAdmin'));

describe('event detail view deep links (page 30 rulings 24, 25)', () => {
  it.each(['repair', 'related', 'unknown', 'periods'])('shows Values for an unavailable %s view on a non-stop event', (tab) => {
    open('quality_loss', tab);
    expect(current()).toBe('Values');
    expect(view().textContent).toContain('Effective values');
    expect(within(nav()).queryByRole('link', { name: 'Repair' })).toBeNull();
    expect(within(nav()).queryByRole('link', { name: 'Duplicates & repeats' })).toBeNull();
    expect(within(nav()).queryByRole('link', { name: 'Periods' })).toBeNull();
  });

  it.each([['repair', 'Repair evidence'], ['related', 'Stop relationships']])('retains %s deep links for downtime', (tab, content) => {
    open('downtime', tab);
    expect(view().textContent).toContain(content);
  });

  it.each(['conflicts', 'review'])('E-10: the source-conflict view is named for what it holds, without a count (?tab=%s)', (tab) => {
    open('downtime', tab);
    expect(current()).toBe('Source conflicts');
    expect(within(nav()).queryByRole('link', { name: /\(\d+\)/ })).toBeNull();
    expect(view().textContent).toContain('Source conflict items');
  });

  it('keeps unrelated query state when leaving a fallback view', () => {
    open('production_output', 'repair');
    fireEvent.click(within(nav()).getByRole('link', { name: 'History' }));
    expect(screen.getByTestId('location').textContent).toBe('?tab=history&keep=scope');
    expect(view().textContent).toContain('Revision timeline');
  });

  it('owner 13 Dec 2026: Evidence and History for audit readers only; an operator lands on Values', () => {
    actAs('Operator');
    open('downtime', 'history');
    expect(within(nav()).getAllByRole('link').map((link) => link.textContent)).toEqual(['Values', 'Source conflicts', 'Repair', 'Duplicates & repeats']);
    expect(current()).toBe('Values');
    expect(view().textContent).toContain('Effective values');
  });

  it('no "?" on the view card', () => {
    open('downtime', 'conflicts');
    expect(within(view()).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });
});
