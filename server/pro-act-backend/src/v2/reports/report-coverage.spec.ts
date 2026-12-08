import { PlantClock } from '../../domain/time/plant-clock';
import { HDPE_06 } from '../../../test/fixtures/time/hdpe-clock';
import { EntityManager } from 'typeorm';
import { closeCoveredSql } from '../../close/plan-coverage-sql';
import { uncoveredPeriodCount } from './bad-actor-sql';
import { dataCoverage } from './data-coverage';
import { uncoveredGroupKeys } from './plan-coverage-groups';
import { ReportScope } from './report-scope';

/** A manager that records every statement and answers each with one row of zero counts. */
function recordingManager(): { manager: EntityManager; sql: string[] } {
  const sql: string[] = [];
  const query = jest.fn((text: string) => {
    sql.push(text);
    return Promise.resolve([{ rows: 0, without_plan: 0, uncovered: 0 }]);
  });
  return { manager: { query } as unknown as EntityManager, sql };
}

const SCOPE: ReportScope = {
  tenantId: '00000000-0000-4000-8000-000000000001',
  unitIds: ['00000000-0000-4000-8000-000000000003'],
  restricted: null,
  totalUnitIds: ['00000000-0000-4000-8000-000000000003'],
  totalBasis: 'all_selected' as const,
  countedFeedsCounted: [],
  upstreamUnitIds: [],
  from: new Date('2026-10-23T02:30:00Z'),
  to: new Date('2026-11-22T02:30:00Z'),
  approvedOnly: false,
  clock: new PlantClock(HDPE_06),
};

/**
 * Owner D31 (15 Nov 2026, UI review 37.7 "Reports follow the close"): data coverage, the OEE groups no plan or target
 * covers and bad actors' periods left out read the month close's one rule (`closeCoveredSql`), so a period a declared
 * unit calculated on the declared basis counts as covered there too. One coverage rule across the app.
 */
describe('reports follow the month close coverage rule (owner D31)', () => {
  it('data coverage counts the periods neither a plan nor a declared run covers', async () => {
    const { manager, sql } = recordingManager();
    const view = await dataCoverage(manager, SCOPE);
    expect(sql[0]).toContain(
      `count(*) FILTER (WHERE NOT ${closeCoveredSql('p')})::int AS "without_plan"`,
    );
    expect(view.periodsWithoutPlan).toBe(0);
  });

  it('the OEE groups whose every period neither covers', async () => {
    const { manager, sql } = recordingManager();
    await uncoveredGroupKeys(manager, SCOPE, 'p."unit_id"');
    expect(sql[0]).toContain(`HAVING bool_and(NOT ${closeCoveredSql('p')})`);
  });

  it('bad actors’ periods left out because neither covers them', async () => {
    const { manager, sql } = recordingManager();
    await uncoveredPeriodCount(manager, SCOPE);
    expect(sql[0]).toContain(
      `AND NOT ${closeCoveredSql('p')})::int AS "uncovered"`,
    );
  });
});
