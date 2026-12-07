import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ShutdownCoordinator } from '../../common/scheduling/shutdown-coordinator.service';
import { RawPartitionsService } from './raw-partitions.service';

function serviceWith(rows: Array<{ name: string }> = []) {
  const query = jest.fn().mockResolvedValue(rows);
  const service = new RawPartitionsService(
    { query } as unknown as DataSource,
    new ShutdownCoordinator(),
  );
  return { service, query };
}

describe('RawPartitionsService (P3 3.8a, daily partitions)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('ensures the partition once per process and UTC day', async () => {
    const { service, query } = serviceWith();
    await service.ensureFor(new Date('2027-01-05T00:10:00Z'));
    await service.ensureFor(new Date('2027-01-05T23:59:59Z'));
    expect(query).toHaveBeenCalledTimes(1);
    await service.ensureFor(new Date('2027-01-06T00:00:00Z'));
    expect(query).toHaveBeenCalledTimes(2);
    expect(query).toHaveBeenLastCalledWith(
      `SELECT "raw_observations_ensure_partition"($1::timestamptz)`,
      [new Date('2027-01-06T00:00:00Z')],
    );
  });

  it('maintains today and the next seven days and reports each partition once', async () => {
    const { service, query } = serviceWith([
      { name: 'raw_observations_y2026m12' },
      { name: 'raw_observations_y2026m12' },
      { name: 'raw_observations_d20270101' },
    ]);
    expect(await service.maintain()).toEqual([
      'raw_observations_y2026m12',
      'raw_observations_d20270101',
    ]);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('make_interval(days => d)');
    expect(sql).toContain('generate_series(0, $1)');
    expect(params).toEqual([7]);
  });
});
