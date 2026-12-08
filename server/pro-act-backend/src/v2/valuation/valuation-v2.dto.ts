import { Transform } from 'class-transformer';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';
import {
  REPORTING_CURRENCIES,
  ReportingCurrency,
} from '../../domain/valuation/reporting-currency';
import {
  DEMAND_RULES,
  DemandRule,
  QUALITY_DISPOSITIONS,
  QualityDisposition,
} from '../../domain/valuation/valuation.types';
import { ListQueryDto } from '../common/list-query.dto';

/** Body of POST /valuation-policies: a new (unapproved) `valuation_basis` version of the tenant. */
export class ValuationPolicyCreateDto {
  @ApiProperty({
    enum: ['contribution_margin', 'standard_cost', 'economic_impact'],
    description:
      'SME V8: economic_impact (lost contribution on unrecovered sales + incremental costs) needs demandRule',
  })
  @IsIn(['contribution_margin', 'standard_cost', 'economic_impact'])
  defaultBasis: 'contribution_margin' | 'standard_cost' | 'economic_impact';

  @ApiProperty({ enum: ['exclusive', 'independent_components'] })
  @IsIn(['exclusive', 'independent_components'])
  timeBasisRule: 'exclusive' | 'independent_components';

  @ApiProperty({
    example: ['USD'],
    enum: REPORTING_CURRENCIES,
    isArray: true,
    description:
      'USD only (owner decision 9, 29 Nov 2026): exactly ["USD"]. The FX fields of versions 1–3 (fxPolicy, ' +
      'fxRateType, fxDateRule, fxAverageMaxDeviation) are no longer accepted (422 VALIDATION_FAILED).',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1)
  @IsIn(REPORTING_CURRENCIES, {
    each: true,
    message: 'reportingCurrencies must be ["USD"]',
  })
  reportingCurrencies: ReportingCurrency[];

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  independentImpactCodeIds?: string[];

  @ApiPropertyOptional({
    enum: DEMAND_RULES,
    description:
      'SME V3: presence enables the economic view; demand_constrained_only charges lost contribution only ' +
      'where an approved demand status says the product was sold out',
  })
  @IsOptional()
  @IsIn(DEMAND_RULES)
  demandRule?: DemandRule;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string', enum: [...QUALITY_DISPOSITIONS] },
    description:
      'SME V2: cost code id → scrap | downgrade | rework (cost codes of the tenant, 422 INVALID_REFERENCE)',
  })
  @IsOptional()
  @IsObject()
  qualityDispositions?: Record<string, QualityDisposition>;

  @ApiPropertyOptional({ enum: QUALITY_DISPOSITIONS, nullable: true })
  @IsOptional()
  @IsIn(QUALITY_DISPOSITIONS)
  defaultQualityDisposition?: QualityDisposition | null;

  @ApiPropertyOptional({
    description:
      'SME V4: manual downtime lines get a cost-per-hour value from the hours of their evidenced events',
  })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  manualLineHours?: boolean;

  @ApiProperty({
    format: 'date-time',
    example: '2027-01-01T00:00:00Z',
    description:
      'A past instant is a commissioning backdate (owner, 18 Oct 2026): it needs backdateReason (422 ' +
      'BACKDATE_REASON_REQUIRED), must follow the latest approved version (409 BACKDATE_REWRITES_HISTORY) and ' +
      'no period of the plant with an approved revision may overlap [effectiveFrom, now) (409 ' +
      'BACKDATE_OVERLAPS_APPROVED_VALUE, details.periods) unless restateApproved. Checked again at approval.',
  })
  @IsInstant()
  effectiveFrom: string;

  @ApiPropertyOptional({
    maxLength: 1000,
    description:
      'Why the version is backdated; required with a past effectiveFrom, refused otherwise (422 ' +
      'BACKDATE_REASON_WITHOUT_EFFECTIVE_FROM). Kept on the version.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  backdateReason?: string;

  @ApiPropertyOptional({
    description:
      'Backdate over approved figures: approval queues the revaluation and every approved period in range gets ' +
      'a change proposal (approved snapshots are never rewritten). Only with a backdate (422 RESTATE_WITHOUT_BACKDATE).',
  })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  restateApproved?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class ValuationPolicyListQueryDto extends ListQueryDto {}
