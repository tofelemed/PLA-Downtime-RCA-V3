import { DataSource } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { createValidationPipe } from '../../common/validation/validation-pipe.factory';
import { RcaCaseCommandsService } from '../../rca-case/rca-case-commands.service';
import { priorityOf } from '../../rca-case/rca-case-writer';
import { RcaCasesService } from '../../rca-case/rca-cases.service';
import { RcaCaseSummaryQueryDto, RcaCaseV2CreateDto } from './rca-cases-v2.dto';
import { EventRcaLinkV2Dto } from './rca-links-v2.dto';

const pipe = createValidationPipe();
const tenantId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const unitId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function parse<T>(
  metatype: new () => T,
  value: unknown,
  type: 'body' | 'query' = 'body',
): Promise<T> {
  return pipe.transform(value, { type, metatype }) as Promise<T>;
}

async function rejects(
  metatype: new () => unknown,
  value: unknown,
  type: 'body' | 'query' = 'body',
): Promise<boolean> {
  try {
    await parse(metatype, value, type);
    return false;
  } catch {
    return true;
  }
}

const context: RequestContext = {
  userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  tenantId,
  organizationId: null,
  legacyRole: null,
  roles: ['SuperAdmin'],
  scopes: [],
  isSuperAdmin: true,
  correlationId: 'test',
};

/** The summary service over a data source that records each query and answers with fixed rows. */
function summaryWith(answers: unknown[][]) {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const query = jest.fn((sql: string, params: unknown[]) => {
    calls.push({ sql, params });
    return Promise.resolve(answers[calls.length - 1] ?? []);
  });
  const service = new RcaCaseCommandsService(
    { query } as unknown as DataSource,
    {} as RcaCasesService,
  );
  return { service, calls };
}

describe('P03 D11: a new investigation may start without a priority', () => {
  it('accepts null as "not set" on the create body and the nested event-link create', async () => {
    const parsed = await parse(RcaCaseV2CreateDto, {
      title: 'Trip',
      priority: null,
    });
    expect(parsed.priority).toBeNull();
    const link = await parse(EventRcaLinkV2Dto, {
      create: { title: 'Trip', priority: null },
    });
    expect(link.create?.priority).toBeNull();
  });

  it('still refuses a priority outside the list', async () => {
    expect(
      await rejects(RcaCaseV2CreateDto, { title: 'Trip', priority: 'Urgent' }),
    ).toBe(true);
    expect(
      await rejects(RcaCaseV2CreateDto, { title: 'Trip', priority: '' }),
    ).toBe(true);
  });

  it('stores Medium when the body leaves the priority out, nothing for null, the choice otherwise', () => {
    expect(priorityOf(undefined)).toBe('Medium');
    expect(priorityOf(null)).toBeUndefined();
    expect(priorityOf('High')).toBe('High');
  });
});

describe('P03 D3: the summary counts one unit when asked', () => {
  it('takes an optional unit id and refuses anything else', async () => {
    expect(
      await parse(RcaCaseSummaryQueryDto, { unitId }, 'query'),
    ).toMatchObject({ unitId });
    expect(await parse(RcaCaseSummaryQueryDto, {}, 'query')).toEqual({});
    expect(
      await rejects(RcaCaseSummaryQueryDto, { unitId: 'u1' }, 'query'),
    ).toBe(true);
    expect(await rejects(RcaCaseSummaryQueryDto, { tenantId }, 'query')).toBe(
      true,
    );
  });

  it('narrows the case counts and the action counts to the unit', async () => {
    const { service, calls } = summaryWith([
      [{ status: 'Draft', count: '2', overdue: '1', critical: '0' }],
      [{ overdue: 3, pending: 1 }],
    ]);
    const summary = await service.summary(context, unitId);
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.sql).toContain(
        '($3::uuid IS NULL OR rca.unit_id = $3::uuid)',
      );
      expect(call.params).toEqual([tenantId, null, unitId]);
    }
    expect(summary).toMatchObject({
      total: 2,
      open: 2,
      overdue: 1,
      overdueActions: 3,
      effectivenessPending: 1,
    });
  });

  it('counts every unit of the scope without a unit', async () => {
    const { service, calls } = summaryWith([[], [{ overdue: 0, pending: 0 }]]);
    const summary = await service.summary(context);
    expect(calls.map((call) => call.params)).toEqual([
      [tenantId, null, null],
      [tenantId, null, null],
    ]);
    expect(summary).toMatchObject({ total: 0, open: 0, byStatus: [] });
  });
});
