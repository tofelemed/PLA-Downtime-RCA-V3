import type { UnitPeriodGrainView } from '@/api/v2/types/unit-cadence';

/** Extruder1's unit id in the cadence tests. */
export const EXT1 = 'ext1';

const row = (id: string, fromDate: string, over: Partial<UnitPeriodGrainView>): UnitPeriodGrainView => ({
  id,
  unitId: EXT1,
  fromDate,
  grain: 'shift',
  reason: 'test',
  requestId: `r-${id}`,
  untilDate: null,
  state: 'approved',
  reviewItemId: null,
  createdBy: 'user-sara',
  createdAt: `${fromDate}T00:00:00.000Z`,
  approvedBy: 'user-reza',
  approvedAt: `${fromDate}T01:00:00.000Z`,
  rejectedBy: null,
  rejectedAt: null,
  rejectionReason: null,
  preview: null,
  ...over,
});

/**
 * Extruder1's PLA cadence on HDPE-TRAIN as the server lists it (newest first date first): per shift from 1 Nov 2026,
 * per day on 4 Nov, per shift again from 5 Nov. Its own copy of the backend fixture's rows (A30). Test data only.
 */
export const EXT1_CADENCE_VIEWS: readonly UnitPeriodGrainView[] = [
  row('g3', '2026-11-05', {}),
  row('g2', '2026-11-04', { grain: 'day', untilDate: '2026-11-05' }),
  row('g1', '2026-11-01', {}),
];

/** Sara's open request: Extruder1 per day on 6 Nov, with its stored preview. */
export const EXT1_PROPOSAL: UnitPeriodGrainView = row('g4', '2026-11-06', {
  grain: 'day',
  untilDate: '2026-11-07',
  state: 'proposed',
  requestId: 'req-4',
  approvedBy: null,
  approvedAt: null,
  preview: { fromDate: '2026-11-06', toDate: '2026-11-07', currentPeriods: 2, openRevisions: 1 },
});
