import { EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../../common/context/request-context';
import { countInbox, unionCountQuery } from './approval-inbox-count';
import { APPROVAL_DEFINITIONS } from './approval-inbox.service';

const tenantId = '00000000-0000-4000-8000-000000000001';

describe('approval inbox badge count (P7 perf A)', () => {
  it('joins every kind into one statement, renumbering each part’s placeholders after the previous ones', () => {
    const [sql, parameters] = unionCountQuery([
      [
        'SELECT count(DISTINCT "r"."id") AS n FROM a "r" WHERE "r"."tenant_id" = $1 AND "r"."x" IN ($2, $3)',
        [tenantId, 'u1', 'u2'],
      ],
      [
        'SELECT count(DISTINCT "r"."id") AS n FROM b "r" WHERE "r"."tenant_id" = $1 AND "r"."y" ~* \'^day$|shift\'',
        [tenantId],
      ],
      [
        'SELECT count(DISTINCT "r"."id") AS n FROM c "r" WHERE "r"."tenant_id" = $1 AND "r"."z" <> $2',
        [tenantId, 'me'],
      ],
    ]);
    expect(sql).toBe(
      'SELECT coalesce(sum(n), 0)::int AS "count" FROM (' +
        '(SELECT count(DISTINCT "r"."id") AS n FROM a "r" WHERE "r"."tenant_id" = $1 AND "r"."x" IN ($2, $3))' +
        ' UNION ALL (SELECT count(DISTINCT "r"."id") AS n FROM b "r" WHERE "r"."tenant_id" = $4 AND "r"."y" ~* \'^day$|shift\')' +
        ' UNION ALL (SELECT count(DISTINCT "r"."id") AS n FROM c "r" WHERE "r"."tenant_id" = $5 AND "r"."z" <> $6)' +
        ') inbox_counts',
    );
    expect(parameters).toEqual([
      tenantId,
      'u1',
      'u2',
      tenantId,
      tenantId,
      'me',
    ]);
  });

  it('renumbers two-digit placeholders whole, never as a one-digit prefix', () => {
    const many = Array.from({ length: 11 }, (_, index) => `$${index + 1}`).join(
      ',',
    );
    const [sql] = unionCountQuery([
      ['SELECT 1 AS n WHERE 1 = $1', [1]],
      [
        `SELECT 1 AS n WHERE 1 IN (${many})`,
        Array.from({ length: 11 }, () => 1),
      ],
    ]);
    expect(sql).toContain('IN ($2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)');
  });

  it('answers 0 without a database read when the caller’s roles see no approval kind', async () => {
    const viewer: RequestContext = {
      ...anonymousContext('badge-count'),
      tenantId,
      userId: '00000000-0000-4000-8000-000000000002',
      roles: ['viewer'],
      scopes: [{ kind: 'tenant', id: tenantId, tenantId, role: 'viewer' }],
    };
    const query = jest.fn();
    const manager = {
      query,
      getRepository: jest.fn(() => {
        throw new Error('no read expected');
      }),
    } as unknown as EntityManager;
    await expect(
      countInbox(manager, viewer, APPROVAL_DEFINITIONS, 'true'),
    ).resolves.toBe(0);
    expect(query).not.toHaveBeenCalled();
  });
});
