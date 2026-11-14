import { EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../../common/context/request-context';
import { RCA } from '../../rca/rca.entity';
import {
  caseParticipantSql,
  CLOSURE_INDEPENDENCE_REASON,
  partiesOf,
} from '../../rca-case/case-transition-rules';
import { queryInboxRows, toApprovalItem } from './approval-inbox-query';
import { WORKFLOW_APPROVALS } from './approval-workflows';

type Row = Parameters<typeof toApprovalItem>[2];
const tenantId = '00000000-0000-4000-8000-000000000001';
const userId = '00000000-0000-4000-8000-000000000002';
const READER = ':inboxUserId::uuid';

const closure = WORKFLOW_APPROVALS.find((item) => item.kind === 'rca-closure');

const manager = (extra: Partial<RequestContext> = {}): RequestContext => ({
  ...anonymousContext('rca-closure-independence'),
  tenantId,
  userId,
  roles: ['manager_approver'],
  scopes: [
    { kind: 'tenant', id: tenantId, tenantId, role: 'manager_approver' },
  ],
  ...extra,
});

const row = (extra: Partial<Row> = {}): Row => ({
  id: '00000000-0000-4000-8000-000000000003',
  title: 'Extruder gearbox bearing',
  summary: null,
  state: 'Closure Review',
  at: '2026-11-14T00:00:00.000000Z',
  unitId: null,
  unitName: null,
  authorId: '00000000-0000-4000-8000-000000000009',
  authorName: 'Lead',
  requesterId: '00000000-0000-4000-8000-000000000009',
  href: '/rca/00000000-0000-4000-8000-000000000003#rca-workflow',
  commandId: '00000000-0000-4000-8000-000000000003',
  version: null,
  rowVersion: 3,
  targetPeriodId: null,
  targetPlanId: null,
  targetRevision: null,
  targetMonthKey: null,
  targetEventId: null,
  targetProfileId: null,
  ...extra,
});

/** The fields of a case the closure service reads to decide who took part (`partiesOf`). */
function fieldsPartiesOfReads(): string[] {
  const read = new Set<string>();
  const rca = new Proxy({} as RCA, {
    get: (_target, key) => {
      if (typeof key === 'string') read.add(key);
      return undefined;
    },
  });
  partiesOf(rca);
  return [...read].sort();
}

/** A query builder that records what the inbox asks for and answers with no rows. */
function recordingInbox(): {
  manager: EntityManager;
  wheres: string[];
  selects: string[];
  parameters: Record<string, unknown>;
} {
  const wheres: string[] = [];
  const selects: string[] = [];
  const parameters: Record<string, unknown> = {};
  const qb: Record<string, unknown> = {};
  const where = (sql: string, values?: Record<string, unknown>) => {
    wheres.push(sql);
    Object.assign(parameters, values ?? {});
    return qb;
  };
  const select = (columns: string | string[]) => {
    selects.push(...(Array.isArray(columns) ? columns : [columns]));
    return qb;
  };
  Object.assign(qb, {
    where,
    andWhere: where,
    select,
    addSelect: select,
    setParameter: (key: string, value: unknown) => {
      parameters[key] = value;
      return qb;
    },
    leftJoin: () => qb,
    orderBy: () => qb,
    addOrderBy: () => qb,
    limit: () => qb,
    getRawMany: () => Promise.resolve([]),
  });
  const entityManager = {
    getRepository: () => ({ createQueryBuilder: () => qb }),
  } as unknown as EntityManager;
  return { manager: entityManager, wheres, selects, parameters };
}

/**
 * Overview closure-inbox concern 1 (14 Nov): the inbox blocked only the person who requested closure, while the closure
 * refuses everyone who took part in the investigation (403 SEPARATION_OF_DUTIES). A manager approver on the team saw
 * "can decide" in Pending approvals and got an error on Approve. The inbox now applies the closure's own participant
 * rule, read from the same fields.
 */
describe('RCA closure: the inbox refuses whom the closure refuses (CA1)', () => {
  it('the participant rule reads exactly the fields the closure service reads', () => {
    const sql = caseParticipantSql('r', READER);
    const referenced = [
      ...new Set([...sql.matchAll(/\br\.(\w+)/g)].map((match) => match[1])),
    ].sort();
    expect(referenced).toEqual(fieldsPartiesOfReads());
    expect(referenced).toEqual([
      'closureRequestedBy',
      'createdBy',
      'investigatorIds',
      'teamLeadId',
      'teamMemberIds',
    ]);
  });

  it('never fails on a stored value: no party is null, and team members are matched by the quoted id', () => {
    const sql = caseParticipantSql('r', READER);
    expect(sql.startsWith('coalesce(')).toBe(true);
    expect(sql.endsWith(', false)')).toBe(true);
    expect(sql).toContain(
      `strpos(r.teamMemberIds, '"' || ${READER}::text || '"') > 0`,
    );
    expect(sql).not.toMatch(/teamMemberIds\)?::jsonb/);
    expect(sql).toContain(`r.investigatorIds ? ${READER}::text`);
  });

  it('the RCA closure step takes it as its requester rule, with the words of the separation-of-duties help', () => {
    expect(closure?.requesters?.(READER)).toBe(caseParticipantSql('r', READER));
    expect(closure?.ownReason).toBe(CLOSURE_INDEPENDENCE_REASON);
    expect(CLOSURE_INDEPENDENCE_REASON).toBe(
      'Whoever requested the closure or took part in the investigation cannot approve it.',
    );
  });

  it('the inbox row says whether the reader took part, and “Only what I can decide” leaves those out', async () => {
    if (!closure) throw new Error('no rca-closure step');
    const rule = caseParticipantSql('r', READER);
    const listed = recordingInbox();
    await queryInboxRows(listed.manager, manager(), closure, {
      query: { limit: 20 },
      cursor: null,
    });
    expect(listed.selects).toContain(`${rule} AS "requesterConflict"`);
    expect(listed.parameters.inboxUserId).toBe(userId);
    expect(listed.wheres.some((sql) => sql.includes(rule))).toBe(false);

    const decidable = recordingInbox();
    await queryInboxRows(decidable.manager, manager(), closure, {
      query: { limit: 20, decidable: 'true' },
      cursor: null,
    });
    expect(decidable.wheres).toContain(`NOT ${rule}`);
    expect(
      decidable.wheres.some((sql) => sql.includes('IS DISTINCT FROM')),
    ).toBe(false);
    expect(decidable.parameters.inboxUserId).toBe(userId);
  });

  it('a team member who approves closures cannot decide it and is told why; anyone else may', () => {
    if (!closure) throw new Error('no rca-closure step');
    expect(
      toApprovalItem(manager(), closure, row({ requesterConflict: true })),
    ).toMatchObject({
      canDecide: false,
      decisionBlockedReason: CLOSURE_INDEPENDENCE_REASON,
    });
    expect(
      toApprovalItem(manager(), closure, row({ requesterConflict: false })),
    ).toMatchObject({ canDecide: true, decisionBlockedReason: null });
  });

  it('a SuperAdmin may decide, as the closure lets them', () => {
    if (!closure) throw new Error('no rca-closure step');
    const superAdmin = manager({ isSuperAdmin: true, roles: ['SuperAdmin'] });
    expect(
      toApprovalItem(superAdmin, closure, row({ requesterConflict: true }))
        .canDecide,
    ).toBe(true);
  });

  it('other steps keep their single requester (the column is read only with a requester rule)', () => {
    const proposal = WORKFLOW_APPROVALS.find(
      (item) => item.kind === 'change-proposal',
    );
    if (!proposal) throw new Error('no change-proposal step');
    expect(proposal.requesters).toBeUndefined();
    expect(
      toApprovalItem(
        manager(),
        proposal,
        row({ requesterId: null, requesterConflict: true }),
      ).canDecide,
    ).toBe(true);
    expect(
      toApprovalItem(manager(), proposal, row({ requesterId: userId }))
        .canDecide,
    ).toBe(false);
  });
});
