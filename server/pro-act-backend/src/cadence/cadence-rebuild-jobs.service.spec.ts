import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { CadenceRebuildJobsService } from './cadence-rebuild-jobs.service';
import { CadenceRequestsService } from './cadence-requests.service';
import { CadenceRebuildJob } from './entities/cadence-rebuild-job.entity';

const JOB = {
  id: 'job-1',
  tenantId: 't',
  requestId: 'req-1',
  unitId: 'u',
  requestedBy: 'approver',
  reason: null,
} as CadenceRebuildJob;
const REBUILD = {
  fromDate: '2026-10-01',
  toDate: null,
  retiredPeriods: 120,
  createdPeriods: 40,
  keptDates: [],
};

type Statement = { sql: string; params: unknown[]; inRebuild: boolean };
type RecordResult = (manager: EntityManager, result: unknown) => Promise<void>;

/**
 * A repository whose claim answers the job once; every statement is recorded, with whether it ran on the rebuild
 * transaction's manager. `leaseHeld: false` makes the result write match no row (another worker took the lease).
 */
function harness(
  apply: () => Promise<unknown>,
  job = JOB,
  { leaseHeld = true } = {},
) {
  const statements: Statement[] = [];
  let claimed = false;
  const recorder = (inRebuild: boolean) =>
    jest.fn((sql: string, params: unknown[]) => {
      statements.push({ sql, params, inRebuild });
      if (sql.includes('RETURNING "id"')) {
        const rows = claimed ? [] : [{ id: JOB.id }];
        claimed = true;
        return Promise.resolve([rows, rows.length]);
      }
      return Promise.resolve([[], leaseHeld ? 1 : 0]);
    });
  const jobs = {
    query: recorder(false),
    findOneByOrFail: jest.fn().mockResolvedValue(job),
  } as unknown as Repository<CadenceRebuildJob>;
  const rebuild = { query: recorder(true) } as unknown as EntityManager;
  let committed = false;
  const applyQueued = jest.fn(async (_job: unknown, record: RecordResult) => {
    const result = await apply();
    await record(rebuild, result);
    committed = true;
    return result;
  });
  const requests = { applyQueued } as unknown as CadenceRequestsService;
  return {
    service: new CadenceRebuildJobsService(jobs, requests),
    statements,
    applyQueued,
    committed: () => committed,
  };
}
const finishesOf = (statements: Statement[]) =>
  statements.filter((s) => s.sql.includes('"finished_at" = now()'));
const finishOf = (statements: Statement[]) => finishesOf(statements)[0]?.params;
const renewalsOf = (statements: Statement[]) =>
  statements.filter(
    (s) =>
      s.sql.includes('"lease_expiry" = now()') && !s.sql.includes('RETURNING'),
  );

describe('cadence rebuild jobs (P7 perf C)', () => {
  it('claims a queued job, applies the approval as its approver and records the rebuild', async () => {
    const { service, statements, applyQueued } = harness(() =>
      Promise.resolve(REBUILD),
    );
    await expect(service.runPending('worker-1')).resolves.toBe(1);
    expect(applyQueued).toHaveBeenCalledWith(JOB, expect.any(Function));
    expect(statements[0].sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(finishOf(statements)).toEqual([
      'job-1',
      'worker-1',
      'completed',
      JSON.stringify(REBUILD),
      null,
      null,
    ]);
  });

  it('writes the completed result in the rebuild transaction, so a crash after the commit cannot re-apply it (P7 review M1)', async () => {
    const { service, statements } = harness(() => Promise.resolve(REBUILD));
    await service.runPending('worker-1');
    const finishes = finishesOf(statements);
    expect(finishes).toHaveLength(1);
    expect(finishes[0].inRebuild).toBe(true);
  });

  it('rolls the rebuild back when another worker holds the lease, and records nothing (P7 review M1)', async () => {
    const { service, statements, committed } = harness(
      () => Promise.resolve(REBUILD),
      JOB,
      { leaseHeld: false },
    );
    await expect(service.runPending('worker-1')).resolves.toBe(1);
    expect(committed()).toBe(false);
    expect(finishesOf(statements).map((s) => s.inRebuild)).toEqual([true]);
  });

  it('records a refusal by its code, never a stack trace', async () => {
    const refusal = new UnprocessableEntityException({
      code: 'CADENCE_DAY_APPROVED',
      message: 'an approved day is in the range',
    });
    const { service, statements } = harness(() => Promise.reject(refusal));
    await service.runPending('worker-1');
    expect(finishOf(statements)).toEqual([
      'job-1',
      'worker-1',
      'failed',
      null,
      'CADENCE_DAY_APPROVED',
      'an approved day is in the range',
    ]);
  });

  it('records an unexpected error as INTERNAL_ERROR', async () => {
    const { service, statements } = harness(() =>
      Promise.reject(new Error('relation does not exist')),
    );
    await service.runPending('worker-1');
    expect(finishOf(statements)?.slice(2)).toEqual([
      'failed',
      null,
      'INTERNAL_ERROR',
      'The rebuild failed',
    ]);
  });

  it('renews the lease while the rebuild runs, so a long rebuild is not claimed twice (P7 review M1)', async () => {
    jest.useFakeTimers();
    try {
      let release: (value: unknown) => void = () => undefined;
      const { service, statements } = harness(
        () => new Promise((resolve) => (release = resolve)),
      );
      const run = service.runPending('worker-1');
      await jest.advanceTimersByTimeAsync(450_000);
      const renewals = renewalsOf(statements);
      expect(renewals).toHaveLength(2);
      expect(renewals[0].sql).toContain('"lease_owner" = $2');
      expect(renewals[0].params).toEqual(['job-1', 'worker-1', 600]);
      release(REBUILD);
      await expect(run).resolves.toBe(1);
      await jest.advanceTimersByTimeAsync(600_000);
      expect(renewalsOf(statements)).toHaveLength(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('fails a job claimed more than 3 times with ATTEMPTS_EXHAUSTED and does not apply it again (P7 review M1)', async () => {
    const { service, statements, applyQueued } = harness(
      () => Promise.resolve(REBUILD),
      { ...JOB, attempts: 4 },
    );
    await service.runPending('worker-1');
    expect(applyQueued).not.toHaveBeenCalled();
    expect(finishOf(statements)?.slice(2)).toEqual([
      'failed',
      null,
      'ATTEMPTS_EXHAUSTED',
      'the rebuild was attempted too often',
    ]);
  });

  it('reclaims an abandoned job only after a back-off that doubles per attempt (P7 review M1)', async () => {
    const { service, statements } = harness(() => Promise.resolve(REBUILD));
    await service.runPending('worker-1');
    const claim = statements[0];
    expect(claim.sql).toContain(
      '"lease_expiry" + make_interval(secs => $3 * power(2, greatest("attempts" - 1, 0))) < now()',
    );
    expect(claim.params).toEqual(['worker-1', 600, 60]);
  });
});
