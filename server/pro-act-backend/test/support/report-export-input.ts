import { EntityManager } from 'typeorm';
import { RequestContext } from '../../src/common/context/request-context';
import { ReportTable } from '../../src/exports/report/report-document';
import { ReportWindowQueryDto } from '../../src/v2/reports/kpi-reports-v2.dto';
import { ReportScope } from '../../src/v2/reports/report-scope';
import {
  BuildInput,
  ReportServices,
} from '../../src/v2/ops-reports/export/report-kind';

/** Shared inputs of the report export builder specs (`src/v2/ops-reports/export/*-document.spec.ts`). */
export const UNIT_A = '00000000-0000-4000-8000-00000000000a';
export const UNIT_B = '00000000-0000-4000-8000-00000000000b';

/** The scope `resolveReportScope` is mocked to return: two units of one tenant. */
export const REPORT_SCOPE = {
  tenantId: 'tenant-1',
  unitIds: [UNIT_A, UNIT_B],
  restricted: null,
  from: new Date('2026-11-01T00:00:00Z'),
  to: new Date('2026-11-03T00:00:00Z'),
} as unknown as ReportScope;

export const envelope = <T>(data: T, isProvisional = false) => ({
  data,
  isProvisional,
  dataQuality: { provisionalCount: isProvisional ? 2 : 0 },
});

/** Unit names by id (`"id"::text`) or by name only (the cover). */
const manager = {
  query: jest.fn((sql: string) =>
    Promise.resolve(
      sql.includes('"id"::text')
        ? [
            { id: UNIT_A, name: 'Reactor A' },
            { id: UNIT_B, name: 'Reactor B' },
          ]
        : [{ name: 'Reactor A' }, { name: 'Reactor B' }],
    ),
  ),
} as unknown as EntityManager;

export function inputOf<Q>(
  query: Q,
  services: Partial<Record<keyof ReportServices, object>>,
  money = true,
): BuildInput<Q> {
  return {
    manager,
    context: { tenantId: 'tenant-1', userId: 'u-1' } as RequestContext,
    query,
    money,
    currency: 'USD',
    services: services as unknown as ReportServices,
  };
}

export const windowQuery = () =>
  Object.assign(new ReportWindowQueryDto(), {
    from: '2026-11-01T00:00:00Z',
    to: '2026-11-03T00:00:00Z',
  });

export const tableTitled = (
  sections: readonly { title: string }[],
  title: string,
) => sections.find((s) => s.title === title) as ReportTable;
