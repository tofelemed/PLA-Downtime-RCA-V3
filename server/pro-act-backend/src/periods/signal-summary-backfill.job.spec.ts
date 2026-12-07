import { DataSource } from 'typeorm';
import { ShutdownCoordinator } from '../common/scheduling/shutdown-coordinator.service';
import { ActualsRunnerService } from './actuals-runner.service';
import { SignalSummaryBackfillJob } from './signal-summary-backfill.job';

const NOW = new Date('2026-12-07T00:00:00Z');

function jobWith(pages: Array<Array<{ id: string; utc_start: Date }>>) {
  const params: unknown[][] = [];
  const dataSource = {
    query: (_sql: string, values: unknown[]) => {
      params.push(values);
      return Promise.resolve(pages.shift() ?? []);
    },
  } as unknown as DataSource;
  const backfilled: string[] = [];
  const runner = {
    backfillSummaries: (periodId: string) => {
      backfilled.push(periodId);
      if (periodId === 'broken') return Promise.reject(new Error('lock'));
      return Promise.resolve(periodId === 'past' ? 0 : 2);
    },
  } as unknown as ActualsRunnerService;
  const shutdown = { isShuttingDown: false } as ShutdownCoordinator;
  const job = new SignalSummaryBackfillJob(dataSource, runner, shutdown);
  return { job, params, backfilled };
}

describe('SignalSummaryBackfillJob (P3 fix wave, ruling I-1a)', () => {
  it('writes summaries per selected period and counts what it did', async () => {
    const start = new Date('2026-11-20T02:30:00Z');
    const { job, backfilled } = jobWith([
      [
        { id: 'a', utc_start: start },
        { id: 'past', utc_start: start },
        { id: 'broken', utc_start: start },
      ],
    ]);
    expect(await job.backfill(NOW)).toEqual({
      periods: 1,
      rows: 2,
      failed: 1,
    });
    expect(backfilled).toEqual(['a', 'past', 'broken']);
  });

  it('starts at the sample horizon and stops on a short page', async () => {
    const { job, params } = jobWith([[]]);
    await job.backfill(NOW);
    expect(params).toHaveLength(1);
    expect(params[0][0]).toEqual(new Date('2026-09-09T00:00:00Z'));
  });
});
