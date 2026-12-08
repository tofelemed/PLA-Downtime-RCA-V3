import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';
import { toArrayParam } from '../../common/dto/query-param.transformers';
import { ReportWindowQueryDto } from './kpi-reports-v2.dto';

export const PRODUCT_FILTER_DESCRIPTION =
  'Repeat for several products: only the lines (and valuation totals) of the selected products, each by the ' +
  'product slice it was booked on (F11). The period counts (`periods`, `approvedPeriods`) still count every ' +
  'period of the window, of every product (`productFilterBasis: lines`). Omitted: every product.';

/** A report window with an optional product filter: the PLA reports keep only the selected products' lines. */
export class ProductFilterQueryDto extends ReportWindowQueryDto {
  @ApiPropertyOptional({
    type: [String],
    description: PRODUCT_FILTER_DESCRIPTION,
  })
  @IsOptional()
  @Transform(toArrayParam)
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  productIds?: string[];
}
