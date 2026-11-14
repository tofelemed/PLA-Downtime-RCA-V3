import { DataSource } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { SourceStatusMapping } from './entities/source-status-mapping.entity';
import { SourceStatusMappingsService } from './source-status-mappings.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const AUTHOR = '22222222-2222-4222-8222-222222222222';
const OWNER = '33333333-3333-4333-8333-333333333333';
const READER = '44444444-4444-4444-8444-444444444444';

function contextOf(
  userId: string,
  roles: string[],
  isSuperAdmin = false,
): RequestContext {
  return {
    userId,
    tenantId: TENANT,
    organizationId: null,
    legacyRole: null,
    roles,
    scopes: roles.map((role) => ({
      tenantId: TENANT,
      kind: 'tenant',
      role,
    })),
    isSuperAdmin,
    correlationId: 'corr-1',
  } as unknown as RequestContext;
}

const draft = (patch: Partial<SourceStatusMapping> = {}): SourceStatusMapping =>
  ({
    id: 'm2',
    tenantId: TENANT,
    sourceSystem: 'lims',
    version: 2,
    state: 'draft',
    createdBy: AUTHOR,
    statuses: [{ status: 'AUTHORIZED', released: true }],
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    effectiveTo: null,
    ...patch,
  }) as SourceStatusMapping;

/** A data source whose transaction hands a recording manager to the work. */
function serviceWith(row: SourceStatusMapping | null) {
  const updates: Array<Record<string, unknown>> = [];
  const audits: unknown[] = [];
  const manager = {
    findOneBy: jest.fn().mockResolvedValue(row),
    update: jest.fn(
      (_entity: unknown, _id: string, patch: Record<string, unknown>) => {
        updates.push(patch);
        return Promise.resolve();
      },
    ),
    insert: jest.fn((_entity: unknown, rows: unknown) => {
      audits.push(rows);
      return Promise.resolve();
    }),
    findOneByOrFail: jest.fn(() =>
      Promise.resolve({ ...row, ...Object.assign({}, ...updates) }),
    ),
  };
  const dataSource = {
    transaction: (work: (m: typeof manager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;
  return {
    service: new SourceStatusMappingsService(dataSource),
    updates,
    audits,
  };
}

describe('SourceStatusMappingsService.retire (page 57 Ask 57.1 (a))', () => {
  it('lets the author retire a draft with a reason, recording who, when and why', async () => {
    const { service, updates, audits } = serviceWith(draft());
    const retired = await service.retire(
      contextOf(AUTHOR, ['integration_admin']),
      'm2',
      'Wrong source workflow',
    );
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({
      state: 'retired',
      retiredBy: AUTHOR,
      retirementReason: 'Wrong source workflow',
    });
    expect(updates[0].retiredAt).toBeInstanceOf(Date);
    expect(retired.state).toBe('retired');
    expect(JSON.stringify(audits)).toContain('source_status_mapping.retired');
  });

  it('lets another source owner retire it', async () => {
    const { service, updates } = serviceWith(draft());
    await service.retire(
      contextOf(OWNER, ['production_accountant']),
      'm2',
      'Superseded by version 3',
    );
    expect(updates[0]).toMatchObject({ state: 'retired', retiredBy: OWNER });
  });

  it('refuses a version that is not a draft (409 NOT_DRAFT)', async () => {
    const { service, updates } = serviceWith(draft({ state: 'approved' }));
    await expect(
      service.retire(contextOf(AUTHOR, ['integration_admin']), 'm2', 'x'),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ code: 'NOT_DRAFT' }) as unknown,
    });
    expect(updates).toHaveLength(0);
  });

  it('refuses a drafter who is neither the author nor a source owner (403 ROLE)', async () => {
    const { service, updates } = serviceWith(draft());
    await expect(
      service.retire(contextOf(READER, ['integration_admin']), 'm2', 'x'),
    ).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({ code: 'ROLE' }) as unknown,
    });
    expect(updates).toHaveLength(0);
  });

  it('refuses a reader without a drafting or owning role', async () => {
    const { service } = serviceWith(draft());
    await expect(
      service.retire(contextOf(READER, ['analysis_reader']), 'm2', 'x'),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('lets a SuperAdmin retire any draft', async () => {
    const { service, updates } = serviceWith(draft());
    await service.retire(contextOf(READER, ['SuperAdmin'], true), 'm2', 'x');
    expect(updates[0]).toMatchObject({ state: 'retired', retiredBy: READER });
  });

  it('says not found for a foreign or unknown id', async () => {
    const { service } = serviceWith(null);
    await expect(
      service.retire(contextOf(AUTHOR, ['integration_admin']), 'm9', 'x'),
    ).rejects.toMatchObject({ status: 404 });
  });
});
