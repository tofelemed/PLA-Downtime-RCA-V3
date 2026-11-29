import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  VERSION_STATES,
  VersionState,
} from '../../domain/profiles/profile.types';
import {
  REPORTING_CURRENCIES,
  ReportingCurrency,
} from '../../domain/valuation/reporting-currency';
import {
  DEMAND_RULES,
  DemandRule,
  FX_RATE_TYPES,
  FxRateType,
  QUALITY_DISPOSITIONS,
  QualityDisposition,
} from '../../domain/valuation/valuation.types';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ListQueryDto } from '../common/list-query.dto';
import {
  EffectiveDto,
  INSTANT,
  INSTANT_MESSAGE,
} from '../profiles/profile-v2.dto';

const CURRENCY = /^[A-Z]{3}$/;
const CURRENCY_MESSAGE = 'must be an ISO 4217 code';
/** FX rates: up to 14 integer digits and 10 decimals (numeric(24,10)) */
const FX_RATE = /^\d{1,14}(\.\d{1,10})?$/;

/** Body of POST /fx-rates: a draft FX rate version, `1 fromCurrency = rate toCurrency`. */
export class FxRateCreateDto extends EffectiveDto {
  @ApiPropertyOptional({
    enum: FX_RATE_TYPES,
    default: 'economic',
    description:
      'SME V5: the rate table by purpose — economic (treasury evidenced conversion basis), group_reporting ' +
      '(group translation policy) or budget. Name the market or fixing in `source`, not here.',
  })
  @IsOptional()
  @IsIn(FX_RATE_TYPES)
  rateType?: FxRateType;

  @ApiProperty({ example: 'USD' })
  @Matches(CURRENCY, { message: `fromCurrency ${CURRENCY_MESSAGE}` })
  fromCurrency: string;

  @ApiProperty({ example: 'IRR' })
  @Matches(CURRENCY, { message: `toCurrency ${CURRENCY_MESSAGE}` })
  toCurrency: string;

  @ApiProperty({
    example: '500000',
    description: 'Units of toCurrency per 1 fromCurrency; > 0, ≤ 10 decimals',
  })
  @Matches(FX_RATE, {
    message: 'rate must be a decimal string with at most 10 decimals',
  })
  rate: string;

  @ApiProperty({
    description:
      'Where the rate comes from (market or fixing, free text). Required on new drafts (owner D24, page 55 Ask 55.3); ' +
      'rates stored before have none ("Not stated").',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'source must name the market or fixing' })
  @MaxLength(255)
  source: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'SME V7: an authorised provisional rate for dates whose final rate is not approved yet (effectiveTo ' +
      'required, 422 PROVISIONAL_RATE_UNBOUNDED). Converts only where no final rate covers the date; every ' +
      'value it produces is marked provisional and revalued when the final rate is approved.',
  })
  @IsOptional()
  @IsBoolean()
  provisional?: boolean;
}

export class FxRateListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: FX_RATE_TYPES })
  @IsOptional()
  @IsIn(FX_RATE_TYPES)
  rateType?: FxRateType;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @Matches(CURRENCY, { message: `fromCurrency ${CURRENCY_MESSAGE}` })
  fromCurrency?: string;

  @ApiPropertyOptional({ example: 'IRR' })
  @IsOptional()
  @Matches(CURRENCY, { message: `toCurrency ${CURRENCY_MESSAGE}` })
  toCurrency?: string;

  @ApiPropertyOptional({ enum: VERSION_STATES })
  @IsOptional()
  @IsIn(VERSION_STATES)
  state?: VersionState;

  @ApiPropertyOptional({
    description: 'SME V7: only provisional (true) or only final (false) rates',
  })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  provisional?: boolean;
}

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
      'SME V2: impact code id → scrap | downgrade | rework (impact codes of the tenant, 422 INVALID_REFERENCE)',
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
  @IsBoolean()
  manualLineHours?: boolean;

  @ApiProperty({
    example: '2027-01-01T00:00:00Z',
    description:
      'A past instant is a commissioning backdate (owner, 18 Oct 2026): it needs backdateReason (422 ' +
      'BACKDATE_REASON_REQUIRED), must follow the latest approved version (409 BACKDATE_REWRITES_HISTORY) and ' +
      'no period of the plant with an approved revision may overlap [effectiveFrom, now) (409 ' +
      'BACKDATE_OVERLAPS_APPROVED_VALUE, details.periods) unless restateApproved. Checked again at approval.',
  })
  @Matches(INSTANT, { message: `effectiveFrom ${INSTANT_MESSAGE}` })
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
  @IsBoolean()
  restateApproved?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class ValuationPolicyListQueryDto extends ListQueryDto {}
