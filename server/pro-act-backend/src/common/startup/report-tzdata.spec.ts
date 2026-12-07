import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { reportTzdataProblems } from './report-tzdata';

describe('reportTzdataProblems (A11, Task 1.6)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reads the zones in use from tenants and reports an invalid one', async () => {
    const query = jest.fn().mockResolvedValue([{ timezone: 'Mars/Olympus' }]);
    const dataSource = { query } as unknown as DataSource;
    // report-tzdata logs at error level today (stale or unknown zone data shifts every shift window)
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    await reportTzdataProblems(dataSource);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('SELECT DISTINCT "timezone" FROM "tenants"'),
    );
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining('Mars/Olympus'),
    );
  });

  it('a failed read is logged, never thrown: the process keeps starting', async () => {
    const dataSource = {
      query: jest.fn().mockRejectedValue(new Error('connection refused')),
    } as unknown as DataSource;
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    await expect(reportTzdataProblems(dataSource)).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining('connection refused'),
    );
  });
});
