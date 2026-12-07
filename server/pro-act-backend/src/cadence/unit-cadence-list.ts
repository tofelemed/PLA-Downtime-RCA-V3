import { Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { CursorCodec, invalidCursor } from '../v2/common/cursor-codec';
import { listResponse, ListResponse } from '../v2/common/response';
import { UnitCadenceListQueryDto } from '../v2/cadence/unit-period-grains-v2.dto';
import {
  toUnitPeriodGrainView,
  UnitPeriodGrainV2View,
} from '../v2/cadence/unit-period-grains-v2.view';
import { UnitPeriodGrain } from './entities/unit-period-grain.entity';

/** Keyset position: first date and creation time (exact text) of the page's last row; id breaks ties. */
interface CadenceKey {
  fromDate: string;
  createdAt: string;
}

function decodeKey(cursor: string): CadenceKey & { id: string } {
  const payload = CursorCodec.decode(cursor);
  const [fromDate, createdAt] =
    typeof payload.sortValue === 'string' ? payload.sortValue.split('|') : [];
  if (!fromDate || !createdAt) throw invalidCursor();
  return { fromDate, createdAt, id: payload.id };
}

/**
 * The plant's cadence rows the caller sees (any plant member), newest first date first, then newest request:
 * keyset on (`from_date`, `created_at`, `id`) descending, served by `IDX_unit_period_grains_unit_date`.
 */
export async function listCadenceRows(
  repository: Repository<UnitPeriodGrain>,
  context: RequestContext,
  query: UnitCadenceListQueryDto,
): Promise<ListResponse<UnitPeriodGrainV2View>> {
  const qb = scopedQuery(repository, 'g', { context, unitProperty: 'unitId' });
  if (query.unitId) qb.andWhere('g.unitId = :unitId', { unitId: query.unitId });
  if (query.state) qb.andWhere('g.state = :state', { state: query.state });
  if (query.cursor) {
    const key = decodeKey(query.cursor);
    qb.andWhere(
      '(g.fromDate, g.createdAt, g.id) < (CAST(:keyDate AS date), CAST(:keyAt AS timestamptz), :keyId)',
      { keyDate: key.fromDate, keyAt: key.createdAt, keyId: key.id },
    );
  }
  const rows = await qb
    .addSelect(`"g"."created_at"::text`, 'g_created_at_text')
    .orderBy('g.fromDate', 'DESC')
    .addOrderBy('g.createdAt', 'DESC')
    .addOrderBy('g.id', 'DESC')
    .take(query.limit + 1)
    .getRawAndEntities<{ g_created_at_text: string; g_id: string }>();
  const page = rows.entities.slice(0, query.limit);
  const last = page[page.length - 1];
  const lastRaw = rows.raw.find((raw) => raw.g_id === last?.id);
  const nextCursor =
    rows.entities.length > query.limit && last && lastRaw
      ? CursorCodec.encode({
          sortValue: `${last.fromDate}|${lastRaw.g_created_at_text}`,
          id: last.id,
        })
      : null;
  return listResponse(page.map(toUnitPeriodGrainView), nextCursor, {
    tenantId: requireTenantId(context),
  });
}
