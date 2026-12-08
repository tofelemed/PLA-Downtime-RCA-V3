import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { UnitPlantTotalVersion } from '../../plant-model/entities/unit-plant-total-version.entity';
import { keysetPage } from '../common/keyset-page';
import { listResponse, ListResponse } from '../common/response';
import { UnitPlantTotalVersionListQueryDto } from './unit-plant-total-v2.dto';
import {
  toUnitPlantTotalVersionView,
  UnitPlantTotalVersionV2View,
} from './unit-plant-total-v2.view';

/** v2 list of the plant-total setting versions of the caller's units, keyset on (effectiveFrom, id). */
@Injectable()
export class UnitPlantTotalV2Service {
  constructor(
    @InjectRepository(UnitPlantTotalVersion)
    private readonly versions: Repository<UnitPlantTotalVersion>,
  ) {}

  async list(
    context: RequestContext,
    query: UnitPlantTotalVersionListQueryDto,
  ): Promise<ListResponse<UnitPlantTotalVersionV2View>> {
    const tenantId = requireTenantId(context);
    const qb = scopedQuery(this.versions, 'v', {
      context,
      unitProperty: 'unitId',
    });
    if (query.unitId) qb.andWhere('v.unitId = :unit', { unit: query.unitId });
    if (query.state) qb.andWhere('v.state = :state', { state: query.state });
    const page = await keysetPage(qb, {
      alias: 'v',
      property: 'effectiveFrom',
      direction: 'ASC',
      cursor: query.cursor,
      limit: query.limit,
      focus: query.focus,
    });
    return listResponse(
      page.items.map(toUnitPlantTotalVersionView),
      page.nextCursor,
      { tenantId },
    );
  }
}
