import { IntegrationHarness } from './harness';

/**
 * Task 1.1 (A08): the pool sets the session time zone of every connection itself (`-c TimeZone=UTC` in
 * the pg startup options), whatever the server's `timezone` default. Source `client` proves the pool
 * option set it, not the server configuration (B-1.1 c). The schema is left as found: no reset, no
 * migrations.
 */
describe('Postgres session time zone of the pool (task 1.1)', () => {
  const harness = new IntegrationHarness();

  beforeAll(() => harness.connect());
  afterAll(() => harness.stop());

  it('every pooled connection sets TimeZone UTC itself', async () => {
    const [row]: Array<{ setting: string; source: string }> =
      await harness.dataSource.query(
        `SELECT setting, source FROM pg_settings WHERE name = 'TimeZone'`,
      );
    expect(row).toEqual({ setting: 'UTC', source: 'client' });
  });
});
