import { DataSource, EntityManager } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { EventChangeNotifier } from '../../production-event/revisions/event-change.notifier';
import { StopVerificationService } from './stop-verification.service';

jest.mock('../../reconciliation/revision-access', () => ({
  periodInScope: jest.fn(() =>
    Promise.resolve({
      id: 'period-1',
      tenantId: 'tenant-1',
      unitId: 'unit-1',
      localDate: '2026-10-28',
      shiftName: null,
      grain: 'day',
      utcStart: new Date('2026-10-28T02:30:00Z'),
      utcEnd: new Date('2026-10-29T02:30:00Z'),
    }),
  ),
  requireUser: jest.fn(() => 'supervisor'),
}));
jest.mock('../../reconciliation/declared-events', () => ({
  unverifiedLossEventIds: jest.fn(() => Promise.resolve(['loss-1'])),
}));
jest.mock('../../auth/roles/unit-roles', () => ({
  holdsAnyRoleOnUnit: jest.fn(() => true),
}));
jest.mock('../../common/query/scoped-query', () => ({
  restrictedUnitIds: jest.fn(() => null),
}));
jest.mock('../../production-event/revisions/workflow-revision', () => ({
  appendWorkflowRevisions: jest.fn(() => Promise.resolve([])),
}));

const row = (id: string, kind: { isStop: boolean; isLossEvent: boolean }) => ({
  id,
  unit_id: 'unit-1',
  site_id: null,
  is_stop: kind.isStop,
  is_loss_event: kind.isLossEvent,
  reason_code_id: 'reason-1',
  investigation_pending: false,
  verified_at: null,
  validated_at: null,
  has_failure_detail: false,
  coded_by: 'operator',
});

function serviceWith(rows: ReturnType<typeof row>[]) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FOR UPDATE OF e')) return Promise.resolve(rows);
    if (sql.startsWith('SELECT e."id" FROM')) {
      return Promise.resolve([{ id: 'stop-1' }]);
    }
    return Promise.resolve([]);
  });
  const manager = { query } as unknown as EntityManager;
  const dataSource = {
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;
  const notifier = {
    recordIn: jest.fn(),
    eventChanged: jest.fn(),
    legacyUpdated: jest.fn(),
  } as unknown as EventChangeNotifier;
  return { service: new StopVerificationService(dataSource, notifier), query };
}

const context = {
  tenantId: 'tenant-1',
  userId: 'supervisor',
  isSuperAdmin: false,
} as unknown as RequestContext;

/** SME D13 on the declared basis: the period's production loss event is verified with its stops. */
describe('StopVerificationService (declared production loss events)', () => {
  it('the bulk verification of a period takes its unverified stops and matched production loss events', async () => {
    const { service, query } = serviceWith([
      row('loss-1', { isStop: false, isLossEvent: true }),
      row('stop-1', { isStop: true, isLossEvent: false }),
    ]);
    const outcome = await service.verify(context, { periodId: 'period-1' });
    expect(outcome.done).toEqual(['loss-1', 'stop-1']);
    expect(outcome.doneByKind).toEqual({ stops: 1, lossEvents: 1 });
    expect(outcome.skipped).toEqual([]);
    const locked = query.mock.calls.find(([sql]) =>
      sql.includes('FOR UPDATE OF e'),
    ) as unknown as [string, unknown[]];
    expect(locked[1][1]).toEqual(['stop-1', 'loss-1']);
  });

  it('an event that is neither a stop nor a declared production loss event is still skipped NOT_A_STOP', async () => {
    const { service } = serviceWith([
      row('other-1', { isStop: false, isLossEvent: false }),
    ]);
    const outcome = await service.verify(context, { eventIds: ['other-1'] });
    expect(outcome.skipped).toEqual([
      { eventId: 'other-1', reason: 'NOT_A_STOP' },
    ]);
    expect(outcome.doneByKind).toEqual({ stops: 0, lossEvents: 0 });
  });
});
