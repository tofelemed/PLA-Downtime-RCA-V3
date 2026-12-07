import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ShutdownCoordinator } from '../../common/scheduling/shutdown-coordinator.service';
import { resetAppConfigForTests } from '../../config/app-config';
import { policyNotApproved } from '../../policies/policy-errors';
import { RcaTriggerService } from './rca-trigger.service';
import { RcaTriggerSweepJob } from './rca-trigger-sweep.job';

const ROWS = [
  { id: 'ev-1', tenant_id: 'plant-a' },
  { id: 'ev-2', tenant_id: 'plant-a' },
  { id: 'ev-3', tenant_id: 'plant-b' },
];

describe('RcaTriggerSweepJob', () => {
  let warn: jest.SpyInstance;
  let debug: jest.SpyInstance;
  let query: jest.Mock<Promise<typeof ROWS>, [string, unknown[]]>;
  let evaluate: jest.Mock;

  const job = () =>
    new RcaTriggerSweepJob(
      { query } as unknown as DataSource,
      { evaluate } as unknown as RcaTriggerService,
      new ShutdownCoordinator(),
    );

  beforeEach(() => {
    resetAppConfigForTests();
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    debug = jest
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => undefined);
    query = jest
      .fn<Promise<typeof ROWS>, [string, unknown[]]>()
      .mockResolvedValue(ROWS);
    evaluate = jest.fn((tenantId: string) =>
      tenantId === 'plant-a'
        ? Promise.reject(policyNotApproved('rca_policy', 'unit-1'))
        : Promise.resolve([{ outcome: 'fired' }]),
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('selects only open events of plants with an approved rca_policy in force at the event start', async () => {
    await job().sweep(new Date('2026-12-01T08:00:00Z'));

    const sql = query.mock.calls[0][0].replace(/\s+/g, ' ');
    expect(sql).toContain(
      `EXISTS (SELECT 1 FROM "accounting_policies" p WHERE p."tenant_id" = e."tenant_id" AND p."policy_kind" = 'rca_policy'`,
    );
    expect(sql).toContain('(p."unit_id" = e."unit_id" OR p."unit_id" IS NULL)');
    expect(sql).toContain('p."approved_at" IS NOT NULL');
    expect(sql).toContain('p."effective_from" <= e."start_time"');
    expect(sql).toContain('ORDER BY e."start_time", e."id" LIMIT $2');
  });

  it('skips POLICY_NOT_APPROVED with one debug line per plant and keeps sweeping the others', async () => {
    const runner = job();

    expect(await runner.sweep()).toBe(1);
    expect(await runner.sweep()).toBe(1);

    expect(warn).not.toHaveBeenCalled();
    expect(debug).toHaveBeenCalledTimes(1);
    expect(debug).toHaveBeenCalledWith(
      'plant plant-a skipped: no approved RCA rules',
    );
  });

  it('still warns for any other failure', async () => {
    evaluate.mockRejectedValue(new Error('boom'));

    await job().sweep();

    expect(warn).toHaveBeenCalledTimes(3);
  });
});
