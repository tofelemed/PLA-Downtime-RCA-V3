import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { RequestContext } from '../../../../../common/context/request-context';
import { applyAlias } from './alias-map';
import { CodeAliasesService } from './code-aliases.service';

const CONTEXT = {
  userId: 'u-admin',
  tenantId: 't1',
} as unknown as RequestContext;

/** One alias table per connection (06 §4.2); a binding works at once (no cache). */
describe('CodeAliasesService', () => {
  let repository: Record<string, jest.Mock>;
  let query: jest.Mock;
  let get: jest.Mock;
  let service: CodeAliasesService;

  beforeEach(() => {
    query = jest.fn().mockResolvedValue([{ found: 1 }]);
    repository = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((row: object) => row),
      save: jest.fn((row: object) =>
        Promise.resolve({ ...row, id: 'alias-1', createdAt: new Date(0) }),
      ),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      manager: { query } as never,
    };
    get = jest.fn().mockResolvedValue({
      id: 'c1',
      endpointConfig: { payloadProfile: { kind: 'gateway' } },
    });
    service = new CodeAliasesService(repository as never, { get } as never);
  });

  it('reads the aliases of one connection into a map, every message', async () => {
    repository.find.mockResolvedValue([
      { field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' },
    ]);
    const map = await service.aliasesOf({ tenantId: 't1', connectionId: 'c1' });
    expect(applyAlias(map, 'unit', 'ext1')).toBe('Extruder1');
    await service.aliasesOf({ tenantId: 't1', connectionId: 'c1' });
    expect(repository.find).toHaveBeenCalledTimes(2);
    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 't1', connectionId: 'c1' },
      }),
    );
  });

  it('creates an alias to a unit code of the plant', async () => {
    const created = await service.create(CONTEXT, 'c1', {
      field: 'unit',
      sourceCode: 'EXT1',
      targetCode: 'Extruder1',
    });
    expect(created).toMatchObject({
      id: 'alias-1',
      field: 'unit',
      sourceCode: 'EXT1',
      targetCode: 'Extruder1',
      createdBy: 'u-admin',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('FROM "units"'),
      ['t1', 'Extruder1'],
    );
    expect(get).toHaveBeenCalledWith(CONTEXT, 'c1');
  });

  it('an alias to a code the plant does not have is 422 ALIAS_TARGET_UNKNOWN', async () => {
    query.mockResolvedValue([]);
    await expect(
      service.create(CONTEXT, 'c1', {
        field: 'unit',
        sourceCode: 'EXT2',
        targetCode: 'Extruder2',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      service.create(CONTEXT, 'c1', {
        field: 'reason',
        sourceCode: 'X',
        targetCode: 'NOPE',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ALIAS_TARGET_UNKNOWN',
      }) as unknown,
    });
    expect(repository.save).not.toHaveBeenCalled();
  });

  it.each([
    ['equipment', 'assets'],
    ['reason', 'reason_codes'],
    ['product', 'products'],
  ] as const)('checks a %s target against %s', async (field, table) => {
    await service.create(CONTEXT, 'c1', {
      field,
      sourceCode: 'S',
      targetCode: 'T',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining(`FROM "${table}"`),
      ['t1', 'T'],
    );
  });

  it('a shift alias is not checked (the calendar check is Phase 4)', async () => {
    await service.create(CONTEXT, 'c1', {
      field: 'shift',
      sourceCode: 'D',
      targetCode: 'Day',
    });
    expect(query).not.toHaveBeenCalled();
    expect(repository.save).toHaveBeenCalled();
  });

  it('the same source code of a field again (any case) is 409 ALIAS_EXISTS', async () => {
    repository.findOne.mockResolvedValue({ id: 'alias-0' });
    await expect(
      service.create(CONTEXT, 'c1', {
        field: 'unit',
        sourceCode: 'ext1',
        targetCode: 'Extruder1',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('a concurrent duplicate caught by the unique index is 409 ALIAS_EXISTS too', async () => {
    repository.save.mockRejectedValue(
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
    await expect(
      service.create(CONTEXT, 'c1', {
        field: 'unit',
        sourceCode: 'EXT1',
        targetCode: 'Extruder1',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ALIAS_EXISTS' }) as unknown,
    });
  });

  it.each([
    ['a PI connection', { piWebApi: {} }],
    ['a legacy MQTT profile', { payloadProfile: { kind: 'feeds' } }],
  ])(
    'an alias on %s is 422 ALIAS_CONNECTION_NOT_GATEWAY',
    async (_label, endpointConfig) => {
      get.mockResolvedValue({ id: 'c1', endpointConfig });
      await expect(
        service.create(CONTEXT, 'c1', {
          field: 'unit',
          sourceCode: 'EXT1',
          targetCode: 'Extruder1',
        }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ALIAS_CONNECTION_NOT_GATEWAY',
        }) as unknown,
      });
      expect(query).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    },
  );

  it('a foreign connection is 404 before anything is read', async () => {
    get.mockRejectedValue(new NotFoundException());
    await expect(service.list(CONTEXT, 'c9')).rejects.toThrow(
      NotFoundException,
    );
    expect(repository.find).not.toHaveBeenCalled();
  });

  it('removes an alias of the connection; another id is 404', async () => {
    await service.remove(CONTEXT, 'c1', 'alias-1');
    expect(repository.delete).toHaveBeenCalledWith({
      id: 'alias-1',
      tenantId: 't1',
      connectionId: 'c1',
    });
    repository.delete.mockResolvedValue({ affected: 0 });
    await expect(service.remove(CONTEXT, 'c1', 'alias-9')).rejects.toThrow(
      NotFoundException,
    );
  });
});
