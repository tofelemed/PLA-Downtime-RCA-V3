import { Logger } from '@nestjs/common';
import { resetAppConfigForTests } from '../../config/app-config';
import { ShutdownCoordinator } from '../scheduling/shutdown-coordinator.service';
import { DataRetentionJob } from './data-retention.job';
import {
  DataRetentionService,
  RetentionResult,
} from './data-retention.service';

jest.mock('dotenv');

const ENV_KEYS = [
  'AUDIT_REQUEST_LOG_RETENTION_DAYS',
  'AUDIT_TRAIL_RETENTION_DAYS',
  'RAW_RETENTION_DAYS',
  'SAMPLE_RETENTION_DAYS',
  'RETENTION_BATCH',
] as const;

describe('DataRetentionJob', () => {
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};
  let log: jest.SpyInstance;
  let apply: jest.Mock<Promise<RetentionResult>>;

  const job = () =>
    new DataRetentionJob(
      { apply } as unknown as DataRetentionService,
      new ShutdownCoordinator(),
    );

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    resetAppConfigForTests();
    log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    apply = jest.fn<Promise<RetentionResult>, unknown[]>().mockResolvedValue({
      requestLog: 12,
      auditTrail: 3,
      rawPartitions: [],
      samplePartitions: [],
      rawIdentities: 0,
      sourceObjects: 0,
    });
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    resetAppConfigForTests();
    jest.restoreAllMocks();
  });

  it('applies the owner windows by default (audit 30 d, raw 30 d, samples 90 d) and logs what went', async () => {
    await job().run();

    expect(apply).toHaveBeenCalledWith(expect.any(Date), {
      requestLogDays: 30,
      auditTrailDays: 30,
      rawDays: 30,
      sampleDays: 90,
      batchSize: 1000,
    });
    expect(log).toHaveBeenCalledWith(
      'Retention (request log 30 d, audit trail 30 d, raw 30 d, samples 90 d) deleted 12 request-log ' +
        'and 3 audit-trail row(s); dropped raw partitions: none; pruned 0 raw identity row(s) and 0 source ' +
        'object(s); dropped sample partitions: none',
    );
  });

  it('applies configured windows and logs the dropped partitions and the pruned identities and source objects', async () => {
    process.env.AUDIT_TRAIL_RETENTION_DAYS = '60';
    process.env.RAW_RETENTION_DAYS = '365';
    process.env.RETENTION_BATCH = '500';
    resetAppConfigForTests();
    apply.mockResolvedValue({
      requestLog: 0,
      auditTrail: 0,
      rawPartitions: [
        'raw_observations_y2026m01',
        'raw_observations_d20260201',
      ],
      rawIdentities: 4210,
      sourceObjects: 37,
      samplePartitions: [
        'measurement_samples_y2026m06',
        'measurement_samples_y2026m07',
      ],
    });

    await job().run();

    expect(apply).toHaveBeenCalledWith(expect.any(Date), {
      requestLogDays: 30,
      auditTrailDays: 60,
      rawDays: 365,
      sampleDays: 90,
      batchSize: 500,
    });
    expect(log).toHaveBeenCalledWith(
      'Retention (request log 30 d, audit trail 60 d, raw 365 d, samples 90 d) deleted 0 request-log ' +
        'and 0 audit-trail row(s); dropped raw partitions: raw_observations_y2026m01, raw_observations_d20260201; ' +
        'pruned 4210 raw identity row(s) and 37 source object(s); dropped sample ' +
        'partitions: measurement_samples_y2026m06, measurement_samples_y2026m07',
    );
  });

  it('logs an invalid SAMPLE_RETENTION_DAYS and deletes nothing', async () => {
    process.env.SAMPLE_RETENTION_DAYS = '90d';
    resetAppConfigForTests();
    const error = jest.spyOn(Logger.prototype, 'error');

    await job().run();

    expect(apply).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      'Data retention failed',
      expect.stringContaining('SAMPLE_RETENTION_DAYS: must be an integer'),
    );
  });
});
