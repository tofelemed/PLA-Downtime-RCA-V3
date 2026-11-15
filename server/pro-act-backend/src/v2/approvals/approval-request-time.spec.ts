import { EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../../common/context/request-context';
import { ApprovalDefinition } from './approval-catalog';
import { queryInboxRows } from './approval-inbox-query';
import { WORKFLOW_APPROVALS } from './approval-workflows';

const tenantId = '00000000-0000-4000-8000-000000000001';
const manager: RequestContext = {
  ...anonymousContext('approval-request-time'),
  tenantId,
  userId: '00000000-0000-4000-8000-000000000002',
  roles: ['manager_approver'],
  scopes: [
    { kind: 'tenant', id: tenantId, tenantId, role: 'manager_approver' },
  ],
};

const step = (kind: string): ApprovalDefinition => {
  const found = WORKFLOW_APPROVALS.find((item) => item.kind === kind);
  if (!found) throw new Error(`no ${kind} step`);
  return found;
};

/** A query builder that records the inbox's select, filters and order, and answers with no rows. */
function recordingInbox() {
  const selects: string[] = [];
  const wheres: string[] = [];
  const orders: string[] = [];
  const qb: Record<string, unknown> = {};
  const chain =
    (into: string[]) =>
    (sql: string | string[]): unknown => {
      into.push(...(Array.isArray(sql) ? sql : [sql]));
      return qb;
    };
  Object.assign(qb, {
    where: chain(wheres),
    andWhere: chain(wheres),
    select: chain(selects),
    addSelect: chain(selects),
    orderBy: chain(orders),
    addOrderBy: chain(orders),
    setParameter: () => qb,
    leftJoin: () => qb,
    limit: () => qb,
    getRawMany: () => Promise.resolve([]),
  });
  const entityManager = {
    getRepository: () => ({ createQueryBuilder: () => qb }),
  } as unknown as EntityManager;
  return { manager: entityManager, selects, wheres, orders };
}

async function inboxQueryOf(definition: ApprovalDefinition) {
  const recorded = recordingInbox();
  await queryInboxRows(recorded.manager, manager, definition, {
    query: { limit: 20 },
    cursor: {
      at: '2026-11-14T11:53:00.000000Z',
      id: '00000000-0000-4000-8000-000000000003',
      kind: definition.kind,
      binding: 'b',
    },
  });
  return recorded;
}

/**
 * UI review 42.6 (fix round 3, 14 Nov): a pending RCA closure read "created 12 Nov 08:08", when the investigation was
 * created, in the inbox row and in "Your decision", while the closure was requested on 14 Nov 11:53. The approval item's
 * time is when the closure was requested; the page and the cursor read the same time, so paging stays in step.
 */
describe('approval request time (UI review 42.6)', () => {
  it('an RCA closure is requested when the closure was requested, not when the investigation was created', () => {
    // UI review 42.5: once returned or reopened the case's request time is cleared; the history keeps it
    expect(step('rca-closure').createdAt).toMatch(
      /^COALESCE\(r\.closureRequestedAt, \(SELECT al\.at FROM audit_log al .*'rca_case\.closure_requested'.*\), r\.createdAt\)$/,
    );
  });

  it('the inbox row, its order and its cursor all read the closure request time', async () => {
    const { selects, wheres, orders } = await inboxQueryOf(step('rca-closure'));
    const at = step('rca-closure').createdAt as string;
    expect(selects).toContain(
      `to_char(${at} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "at"`,
    );
    expect(orders[0]).toBe(at);
    expect(wheres).toContain(
      `(${at}, r.id, :kind) > (:at::timestamptz, :id::uuid, :cursorKind)`,
    );
  });

  it('every other step keeps the record’s creation time', async () => {
    const { selects, orders } = await inboxQueryOf(step('stop-merge'));
    expect(step('stop-merge').createdAt).toBeUndefined();
    expect(selects.some((sql) => sql.startsWith('to_char(r.createdAt '))).toBe(
      true,
    );
    expect(orders[0]).toBe('r.createdAt');
  });
});

/**
 * UI review 34.9 (fix round 3): the inbox link of a plan version opened the plan page on its current version and only
 * highlighted the history row (`#plan-version-<n>`). It opens the version itself, as the plan page's version select does.
 */
describe('plan version link (UI review 34.9)', () => {
  it('opens that version: /planning/plans/<plan>?version=<n>', () => {
    expect(step('plan').href).toBe(
      "'/planning/plans/' || r.planId || '?version=' || r.version",
    );
  });
});
