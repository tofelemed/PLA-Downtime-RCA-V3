import { DataSource } from 'typeorm';
import { PlantUserDirectory } from './plant-user-directory';

/** A data source that records the statement and answers with no rows. */
function recordingSource() {
  const calls: { sql: string; params: unknown[] }[] = [];
  const dataSource = {
    query: jest.fn((sql: string, params: unknown[]) => {
      calls.push({ sql, params });
      return Promise.resolve([]);
    }),
  } as unknown as DataSource;
  return { directory: new PlantUserDirectory(dataSource), calls };
}

const PLANT = {
  kind: 'plant',
  tenantId: 'plant-a',
  organizationId: null,
} as const;
const BASE = {
  searchEmail: true,
  sort: { field: 'name', direction: 'ASC' },
  limit: 20,
} as const;

describe('PlantUserDirectory.page: the plant-role filter (page 60 Ask 60.2, owner D24)', () => {
  it('matches a grant of one of the roles in the acting plant, or the sign-in type fallback without any grant there', async () => {
    const { directory, calls } = recordingSource();
    await directory.page(PLANT, {
      ...BASE,
      plantRoles: {
        tenantId: 'plant-a',
        roles: ['operator'],
        legacyRoles: ['Operator'],
      },
    });
    const [{ sql, params }] = calls;
    expect(sql).toContain(
      'EXISTS (SELECT 1 FROM "user_scopes" "s" WHERE "s"."user_id" = "u"."id" AND "s"."tenant_id" = $2::uuid AND "s"."role" = ANY ($3::varchar[]))',
    );
    expect(sql).toContain(
      '"u"."tenant_id" = $2::uuid AND "u"."role" = ANY ($4::varchar[]) AND NOT EXISTS (SELECT 1 FROM "user_scopes" "s" WHERE "s"."user_id" = "u"."id" AND "s"."tenant_id" = $2::uuid)',
    );
    expect(params.slice(1, 4)).toEqual(['plant-a', ['operator'], ['Operator']]);
  });

  it('leaves the fallback out when no sign-in type gives one of the roles', async () => {
    const { directory, calls } = recordingSource();
    await directory.page(PLANT, {
      ...BASE,
      plantRoles: {
        tenantId: 'plant-a',
        roles: ['finance_approver'],
        legacyRoles: [],
      },
    });
    expect(calls[0].sql).toContain('"s"."role" = ANY ($3::varchar[])');
    expect(calls[0].sql).not.toContain('NOT EXISTS');
  });

  it('adds nothing without the filter, and keeps the sign-in type filter as it was', async () => {
    const { directory, calls } = recordingSource();
    await directory.page(PLANT, { ...BASE, roles: ['Operator'] });
    expect(calls[0].sql).not.toContain('user_scopes');
    expect(calls[0].sql).toContain('"u"."role" = ANY ($2::varchar[])');
  });
});
