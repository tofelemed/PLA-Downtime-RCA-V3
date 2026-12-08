import { DataSource, QueryRunner } from 'typeorm';
import { loadAppConfig } from '../config/app-config';
import { runMigrationsOnBoot } from './run-migrations-on-boot';

describe('runMigrationsOnBoot (TF-PREP-001 §4.6: migrations are an explicit release step)', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([{}, { DB_MIGRATIONS_RUN: 'false' }])(
    'does not touch the database unless DB_MIGRATIONS_RUN=true (%o)',
    async (env) => {
      const initialize = jest.spyOn(DataSource.prototype, 'initialize');
      await runMigrationsOnBoot(loadAppConfig(env));
      expect(initialize).not.toHaveBeenCalled();
    },
  );

  it('refuses a DB_MIGRATIONS_RUN that is neither true nor false', () => {
    expect(() => loadAppConfig({ DB_MIGRATIONS_RUN: '1' })).toThrow(
      /DB_MIGRATIONS_RUN/,
    );
  });

  it('runs pending migrations in one transaction when DB_MIGRATIONS_RUN=true', async () => {
    jest.spyOn(DataSource.prototype, 'initialize').mockImplementation(function (
      this: DataSource,
    ) {
      return Promise.resolve(this);
    });
    const order: string[] = [];
    const runner = {
      connect: () => Promise.resolve(),
      query: (sql: string) => {
        order.push(sql.includes('unlock') ? 'unlock' : 'lock');
        return Promise.resolve([{ locked: true }]);
      },
      release: () => Promise.resolve(),
    };
    jest
      .spyOn(DataSource.prototype, 'createQueryRunner')
      .mockReturnValue(runner as unknown as QueryRunner);
    const run = jest
      .spyOn(DataSource.prototype, 'runMigrations')
      .mockImplementation(() => {
        order.push('run');
        return Promise.resolve([]);
      });
    const destroy = jest
      .spyOn(DataSource.prototype, 'destroy')
      .mockResolvedValue(undefined);
    await runMigrationsOnBoot({
      DB_MIGRATIONS_RUN: true,
      DB_MIGRATION_LOCK_TIMEOUT_MS: 600_000,
    });
    expect(run).toHaveBeenCalledWith({ transaction: 'all' });
    // two API processes never apply migrations at once: the run happens under the boot lock
    expect(order).toEqual(['lock', 'run', 'unlock']);
    expect(destroy).toHaveBeenCalled();
  });
});
