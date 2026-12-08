import { UnprocessableEntityException } from '@nestjs/common';
import { Repository } from 'typeorm';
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

/** A repository whose claim answers the job once; every statement is recorded. */
function harness(apply: () => Promise<unknown>, job = JOB) {
  const statements: Array<{ sql: string; params: unknown[] }> = [];
  let claimed = false;
  const query = jest.fn((sql: string, params: unknown[]) => {
    statements.push({ sql, params });
    if (sql.includes('RETURNING "id"')) {
      const rows = claimed ? [] : [{ id: JOB.id }];
      claimed = true;
      return Promise.resolve([rows, rows.length]);
    }
    return Promise.resolve([]);
  });
  const jobs = {
    query,
    findOneByOrFail: jest.fn().mockResolvedValue(job),
  } as unknown as Repository<CadenceRebuildJob>;
  const applyQueued = jest.fn(apply);
  const requests = { applyQueued } as unknown as CadenceRequestsService;
  return {
    service: new CadenceRebuildJobsService(jobs, requests),
    statements,
    applyQueued,
  };
}
const finishOf = (statements: Array<{ sql: string; params: unknown[] }>) =>
  statements.find((s) => s.sql.includes('"finished_at" = now()'))?.params;
const renewalsOf = (statements: Array<{ sql: string; params: unknown[] }>) =>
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
    expect(applyQueued).toHaveBeenCalledWith(JOB);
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
