import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';
import {
  VERSION_STATES,
  VersionState,
} from '../../domain/profiles/profile.types';
import {
  BUFFER_LEVEL_SOURCES,
  BufferLevelSource,
} from '../../plant-model/entities/buffer-level.entity';
import {
  FLOW_ROUTE_ROLES,
  FlowRouteRole,
} from '../../plant-model/entities/plant-flow-route.entity';
import { ListQueryDto } from '../common/list-query.dto';
import { FocusParam } from '../common/focus-param';
import { LEDGERS, Ledger } from '../pla-reports/pla-reports.dto';
import { DECIMAL, EffectiveDto } from '../profiles/profile-v2.dto';
import { ReportWindowQueryDto } from '../reports/kpi-reports-v2.dto';

const DECIMAL_MESSAGE = 'must be a decimal string ≥ 0 with at most 8 decimals';

/** F04: a feed share in (0, 1], at most 8 decimals ('0.5', '0.50', '1', '1.0'; never '0' or '0.0'). */
const FEED_SHARE = /^(0\.(?=\d*[1-9])\d{1,8}|1(\.0{1,8})?)$/;

/** An optional decimal body field (null clears). */
const OptionalDecimal = (field: string) =>
  applyDecorators(
    IsOptional(),
    ValidateIf((_, value) => value !== null),
    Matches(DECIMAL, { message: `${field} ${DECIMAL_MESSAGE}` }),
  );

/** Body of POST /flow-routes: a draft route of the material-flow map (SME E2). */
export class FlowRouteCreateDto extends EffectiveDto {
  @ApiProperty({ format: 'uuid', description: 'Supplying (upstream) unit' })
  @IsUUID()
  fromUnitId: string;

  @ApiProperty({ format: 'uuid', description: 'Supplied (downstream) unit' })
  @IsUUID()
  toUnitId: string;

  @ApiPropertyOptional({
    enum: FLOW_ROUTE_ROLES,
    default: 'feed',
    description:
      'feed = required supply; alternate = can keep the downstream unit fed on its own',
  })
  @IsOptional()
  @IsIn(FLOW_ROUTE_ROLES)
  routeRole?: FlowRouteRole;

  @ApiPropertyOptional({ example: 'Silo S-1', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(255)
  bufferName?: string | null;

  @ApiPropertyOptional({
    example: '100',
    nullable: true,
    description:
      'Usable buffer inventory when no recent level is recorded; absent = max − min operating level, or no buffer',
  })
  @OptionalDecimal('usableInventory')
  usableInventory?: string | null;

  @ApiPropertyOptional({
    example: '20',
    nullable: true,
    description: 'Lowest operating level (a recorded level is usable above it)',
  })
  @OptionalDecimal('minOperatingLevel')
  minOperatingLevel?: string | null;

  @ApiPropertyOptional({ example: '140', nullable: true })
  @OptionalDecimal('maxOperatingLevel')
  maxOperatingLevel?: string | null;

  @ApiPropertyOptional({
    example: 't',
    nullable: true,
    description: 'Inventory unit (required with a buffer)',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(50)
  inventoryUom?: string | null;

  @ApiPropertyOptional({
    example: '20',
    nullable: true,
    description:
      'Downstream draw from the buffer at full rate, inventory unit per hour (required with a buffer, > 0)',
  })
  @OptionalDecimal('drawRatePerHour')
  drawRatePerHour?: string | null;

  @ApiPropertyOptional({
    example: '0.5',
    nullable: true,
    description:
      'F04: share of the downstream unit supply this feed provides, (0, 1]; absent / null = a required feed ' +
      '(losing it stops the unit). Σ of the partial shares into a unit ≤ 1 at approval (422 FEED_SHARES_EXCEED_ONE).',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(FEED_SHARE, {
    message: 'feedShare must be a decimal in (0, 1] with at most 8 decimals',
  })
  feedShare?: string | null;

  @ApiPropertyOptional({
    example: '14',
    nullable: true,
    description:
      'F05: how fast the buffer fills again while supply runs, inventory unit per hour (required with a buffer, > 0; ' +
      'usable inventory ÷ refill rate ≤ 168 h, else 422 BUFFER_REFILL_TOO_SLOW)',
  })
  @OptionalDecimal('refillRatePerHour')
  refillRatePerHour?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(4000)
  notes?: string | null;
}

export class FlowRouteListQueryDto extends ListQueryDto {
  @FocusParam()
  focus?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Routes from or to this unit',
  })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ enum: VERSION_STATES })
  @IsOptional()
  @IsIn(VERSION_STATES)
  state?: VersionState;
}

/** Body of POST /buffer-levels: a recorded level of a route's buffer (SME E2). */
export class BufferLevelCreateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  fromUnitId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  toUnitId: string;

  @ApiProperty({ format: 'date-time', example: '2027-05-01T03:30:00Z' })
  @IsInstant()
  observedAt: string;

  @ApiProperty({ example: '60' })
  @Matches(DECIMAL, { message: `level ${DECIMAL_MESSAGE}` })
  level: string;

  @ApiProperty({
    example: 't',
    description: "The route's inventory unit (422 UOM_MISMATCH)",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  uom: string;

  @ApiPropertyOptional({ enum: BUFFER_LEVEL_SOURCES, default: 'manual' })
  @IsOptional()
  @IsIn(BUFFER_LEVEL_SOURCES)
  source?: BufferLevelSource;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(4000)
  notes?: string | null;
}

export class BufferLevelListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Levels of buffers feeding this unit',
  })
  @IsOptional()
  @IsUUID()
  toUnitId?: string;
}

/** Query of GET /reports/site-loss (SME E2 / Q13). */
export class SiteLossQueryDto extends ReportWindowQueryDto {
  @ApiPropertyOptional({ enum: LEDGERS, default: 'plan' })
  @IsOptional()
  @IsIn(LEDGERS)
  ledger?: Ledger;
}
