import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { MASTER_DATA_WRITERS } from '../master-data/common/master-data-writer';
import { ProductEnablementService } from './product-enablement.service';
import { ProductV2View } from './product-v2.view';

/** 5.3a (F1): the acting plant enables the organisation grades it makes. */
@ApiTags('v2 · Products')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'products', version: '2' })
export class ProductEnablementV2Controller {
  constructor(private readonly enablement: ProductEnablementService) {}

  @Put(':id/plant-enablement')
  @Idempotent()
  @Roles(...MASTER_DATA_WRITERS)
  @ApiOperation({
    summary: 'Enable an organisation grade at the acting plant',
    description:
      'Requires `Idempotency-Key` and a tenant-wide grant. Profiles, plans and transition standards accept ' +
      'only the plant products and the enabled grades. Enabling twice is a no-op. 422 PRODUCT_IS_PLANT_PRODUCT ' +
      'for a plant product; 404 for a product the plant does not see.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  enable(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ProductV2View> {
    return this.enablement.enable(ctx, id);
  }

  @Delete(':id/plant-enablement')
  @Idempotent()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(...MASTER_DATA_WRITERS)
  @ApiOperation({
    summary: 'Disable an organisation grade at the acting plant',
    description:
      'Requires `Idempotency-Key`. 409 PRODUCT_IN_USE (`details.uses`: profile, plan, signal, demand_status, ' +
      'loss_accounting) while an approved profile, an approved plan slice, a signal in force, an approved demand ' +
      'status in force or an approved loss-accounting version in force (accountingProductId) of the plant uses it; ' +
      '422 PRODUCT_IS_PLANT_PRODUCT for a plant product.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  disable(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.enablement.disable(ctx, id);
  }
}
