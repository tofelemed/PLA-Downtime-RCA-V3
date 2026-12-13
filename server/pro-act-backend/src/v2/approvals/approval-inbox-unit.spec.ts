import { EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../../common/context/request-context';
import { APPROVAL_DEFINITIONS } from './approval-inbox.service';
import { queryInboxRows } from './approval-inbox-query';

const tenantId = '00000000-0000-4000-8000-000000000001';
const unitId = '00000000-0000-4000-8000-000000000005';

const superAdmin = (): RequestContext => ({
  ...anonymousContext('approval-inbox-unit'),
  tenantId,
  userId: '00000000-0000-4000-8000-000000000002',
  isSuperAdmin: true,
  roles: ['SuperAdmin'],
  scopes: [],
});

/** A query builder that records the inbox's conditions and answers with no rows. */
function recordingInbox() {
  const wheres: string[] = [];
  const parameters: Record<string, unknown> = {};
  const qb: Record<string, unknown> = {};
  const where = (sql: string, values?: Record<string, unknown>) => {
    wheres.push(sql);
    Object.assign(parameters, values ?? {});
    return qb;
  };
  const chain = () => qb;
  Object.assign(qb, {
    where,
    andWhere: where,
    select: chain,
    addSelect: chain,
    setParameter: chain,
    leftJoin: chain,
    orderBy: chain,
    addOrderBy: chain,
    limit: chain,
    getRawMany: () => Promise.resolve([]),
  });
  const manager = {
    getRepository: () => ({ createQueryBuilder: () => qb }),
    connection: { getMetadata: () => ({ tablePath: 'joined' }) },
  } as unknown as EntityManager;
  return { manager, wheres, parameters };
}

const definitionOf = (kind: string) => {
  const definition = APPROVAL_DEFINITIONS.find((item) => item.kind === kind);
  if (!definition) throw new Error(`no ${kind} step`);
  return definition;
};

async function wheresOf(kind: string, query: { unitId?: string }) {
  const inbox = recordingInbox();
  await queryInboxRows(inbox.manager, superAdmin(), definitionOf(kind), {
    query: { limit: 20, ...query },
    cursor: null,
  });
  return inbox;
}

describe('approval inbox — the header unit', () => {
  it('keeps the unit’s records and the plant-wide ones (no unit)', async () => {
    const withUnit = APPROVAL_DEFINITIONS.find(
      (item) => item.unit && !item.secondUnit,
    );
    if (!withUnit) throw new Error('no unit step');
    const inbox = await wheresOf(withUnit.kind, { unitId });
    expect(inbox.wheres).toContain(
      `(${withUnit.unit} = :inboxUnitId::uuid OR ${withUnit.unit} IS NULL)`,
    );
    expect(inbox.parameters.inboxUnitId).toBe(unitId);
  });

  it('matches a flow route on either of its units', async () => {
    const inbox = await wheresOf('flow-route', { unitId });
    expect(inbox.wheres).toContain(
      '(r.fromUnitId = :inboxUnitId::uuid OR r.toUnitId = :inboxUnitId::uuid OR r.fromUnitId IS NULL)',
    );
  });

  it('leaves a kind without a unit plant-wide, and adds nothing without a unit', async () => {
    const plantWide = APPROVAL_DEFINITIONS.find((item) => !item.unit);
    if (!plantWide) throw new Error('no plant-wide step');
    const filtered = await wheresOf(plantWide.kind, { unitId });
    expect(filtered.parameters.inboxUnitId).toBeUndefined();
    const unfiltered = await wheresOf('flow-route', {});
    expect(unfiltered.parameters.inboxUnitId).toBeUndefined();
  });
});
