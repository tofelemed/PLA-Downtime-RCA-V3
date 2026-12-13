import { EntityManager } from 'typeorm';
import { ReportScope } from '../reports/report-scope';
import { monthlyScorecard } from './monthly-scorecard';
import { rateLoss } from './rate-loss';

const RUN = '11111111-1111-4111-8111-111111111111';
const UNIT = '22222222-2222-4222-8222-222222222222';

/** Answers the run list (one shown run) and the declared-basis query; every other query has no rows. */
function managerWith(declaredUnits: string[]): EntityManager {
  const query = jest.fn((sql: string) => {
    if (sql.includes('"loss_basis" = \'declared\''))
      return Promise.resolve(declaredUnits.map((unitId) => ({ unitId })));
    if (sql.includes('"run_ids"'))
      return Promise.resolve([
        { periods: 1, with_run: 1, approved: 1, run_ids: [RUN] },
      ]);
    return Promise.resolve([]);
  });
  return { query } as unknown as EntityManager;
}

const scope = {
  tenantId: '33333333-3333-4333-8333-333333333333',
  unitIds: [],
  restricted: null,
  from: new Date('2026-11-01T00:00:00Z'),
  to: new Date('2026-12-01T00:00:00Z'),
  approvedOnly: false,
  clock: {
    timeZone: 'UTC',
    dayStart: '00:00',
    weekStart: 6,
    calendar: 'gregorian',
  },
  totalUnitIds: [UNIT],
  totalBasis: 'flagged',
  countedFeedsCounted: [],
  upstreamUnitIds: [],
} as unknown as ReportScope;

/**
 * Owner decision 2026-12-08 (P5 follow-up): the scorecard and the rate-loss report name the declared units of their
 * runs and carry the "from declared production" label, as `GET /reports/oee` does, so their OEE columns show on declared
 * plants. A plant without declared units has no label.
 */
describe('declared units on the scorecard and the rate-loss report (owner 2026-12-08)', () => {
  it.each([
    ['monthly scorecard', monthlyScorecard],
    ['rate loss', rateLoss],
  ])(
    '%s carries the readings label for a declared unit',
    async (_name, report) => {
      const { data } = await report(managerWith([UNIT]), scope);
      expect(data.declaredUnitIds).toEqual([UNIT]);
      expect(data.readingsLabel).toBe('from declared production');
    },
  );

  it.each([
    ['monthly scorecard', monthlyScorecard],
    ['rate loss', rateLoss],
  ])(
    '%s has no label when no unit declares its losses',
    async (_name, report) => {
      const { data } = await report(managerWith([]), scope);
      expect(data.declaredUnitIds).toEqual([]);
      expect(data.readingsLabel).toBeNull();
    },
  );
});
