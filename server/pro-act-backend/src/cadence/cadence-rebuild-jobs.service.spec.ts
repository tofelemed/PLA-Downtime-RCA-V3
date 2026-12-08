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
function harness(apply: () => Promise<unknown>) {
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
    findOneByOrFail: jest.fn().mockResolvedValue(JOB),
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
});
