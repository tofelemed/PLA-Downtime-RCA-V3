import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { versionSelfApproved } from '../../domain/approvals/self-decision';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { SourceStatusMapping } from '../../periods/entities/source-status-mapping.entity';
import {
  inForceIdsOf,
  SourceStatusMappingsService,
} from '../../periods/source-status-mappings.service';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { SOURCE_OWNERS, STATUS_MAPPING_AUTHORS } from './close-roles';

const SOURCE_SYSTEM = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

export class SourceStatusEntryDto {
  @ApiProperty({ example: 'AUTHORIZED' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  status: string;

  @ApiProperty({
    description:
      'The status is the source’s authorised final (released) record',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  released: boolean;
}

export class SourceStatusMappingCreateDto {
  @ApiProperty({
    example: 'lims',
    description: '`import` = API / file imports of external reports',
  })
  @Matches(SOURCE_SYSTEM)
  sourceSystem: string;

  @ApiProperty({
    format: 'date-time',
    description: 'UTC instant the version applies from',
  })
  @IsInstant()
  effectiveFrom: string;

  @ApiProperty({ type: [SourceStatusEntryDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SourceStatusEntryDto)
  statuses: SourceStatusEntryDto[];

  @ApiPropertyOptional({
    description: 'The source workflow documentation it follows',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** Page 57 Ask 57.1 (a): why a draft is retired (kept with the version and in the audit log). */
export class SourceStatusMappingRetireDto {
  @ApiProperty({ description: 'Why the draft never applies', maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'reason must not be blank' })
  @MaxLength(1000)
  reason: string;
}

export class SourceStatusMappingQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(SOURCE_SYSTEM)
  sourceSystem?: string;
}

export interface SourceStatusMappingV2View {
  id: string;
  sourceSystem: string;
  version: number;
  state: string;
  statuses: Array<{ status: string; released: boolean }>;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdBy: string | null;
  createdByName: string | null;
  /** UI review 57.5: when the version was drafted (who and when, X-4) */
  createdAt: string;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  /** item 1.3: approved by its own author — a SuperAdmin self-approval (owner decision 2026-10-16) */
  selfDecided: boolean;
  /** the approved version imports of this source use now */
  inForce: boolean;
  notes: string | null;
  /** page 57: who retired a draft, when and why (null until retired) */
  retiredBy: string | null;
  retiredByName: string | null;
  retiredAt: string | null;
  retirementReason: string | null;
}

interface ViewExtras {
  inForceIds?: ReadonlySet<string>;
  names?: ReadonlyMap<string, string>;
}

function toView(
  m: SourceStatusMapping,
  extras: ViewExtras = {},
): SourceStatusMappingV2View {
  const nameOf = (id: string | null) =>
    id ? (extras.names?.get(id) ?? null) : null;
  return {
    id: m.id,
    sourceSystem: m.sourceSystem,
    version: m.version,
    state: m.state,
    statuses: m.statuses,
    effectiveFrom: m.effectiveFrom.toISOString(),
    effectiveTo: m.effectiveTo ? m.effectiveTo.toISOString() : null,
    createdBy: m.createdBy,
    createdByName: nameOf(m.createdBy),
    createdAt: m.createdAt.toISOString(),
    approvedBy: m.approvedBy,
    approvedByName: nameOf(m.approvedBy),
    approvedAt: m.approvedAt ? m.approvedAt.toISOString() : null,
    selfDecided: versionSelfApproved(m),
    inForce: (extras.inForceIds ?? inForceIdsOf([m], new Date())).has(m.id),
    notes: m.notes,
    retiredBy: m.retiredBy ?? null,
    retiredByName: nameOf(m.retiredBy ?? null),
    retiredAt: m.retiredAt ? m.retiredAt.toISOString() : null,
    retirementReason: m.retirementReason ?? null,
  };
}

/** Per-source status mappings of external production records (SME R13, phase R-D). */
@ApiTags('v2 · Production periods and actuals')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'source-status-mappings', version: '2' })
export class SourceStatusMappingsV2Controller {
  constructor(private readonly mappings: SourceStatusMappingsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Status mapping versions per source system, newest first, with the version in force now',
    description:
      'Each version carries who drafted it and when (`createdBy`, `createdByName`, `createdAt`), who approved it ' +
      'and when, whether it is in force, and who retired it, when and why.',
  })
  async list(
    @Ctx() ctx: RequestContext,
    @Query() query: SourceStatusMappingQueryDto,
  ): Promise<{ items: SourceStatusMappingV2View[] }> {
    const list = await this.mappings.list(ctx, query.sourceSystem);
    return { items: list.items.map((m) => toView(m, list)) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...STATUS_MAPPING_AUTHORS)
  @ApiOperation({
    summary:
      'Draft a new mapping version of a source system (which statuses are released)',
    description:
      'Requires `Idempotency-Key` and a tenant-wide grant. It applies once the source owner approves it.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async create(
    @Ctx() ctx: RequestContext,
    @Body() body: SourceStatusMappingCreateDto,
  ): Promise<SourceStatusMappingV2View> {
    const created = await this.mappings.create(ctx, {
      sourceSystem: body.sourceSystem,
      effectiveFrom: new Date(body.effectiveFrom),
      statuses: body.statuses,
      notes: body.notes ?? null,
    });
    return toView(created);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...SOURCE_OWNERS)
  @ApiOperation({
    summary:
      'The source owner approves a draft mapping version (except SuperAdmin self-approval)',
    description:
      'SuperAdmin bypasses independence checks; it may perform every stage itself. Required data and workflow states still apply. ' +
      'Requires `Idempotency-Key`. 403 SEPARATION_OF_DUTIES for the author; 422 VERSION_OVERLAP when an approved version starts at or after it; the open approved version ends where this one starts.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async approve(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<SourceStatusMappingV2View> {
    return toView(await this.mappings.approve(ctx, id));
  }

  @Post(':id/retire')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...STATUS_MAPPING_AUTHORS, ...SOURCE_OWNERS)
  @ApiOperation({
    summary:
      'Retire a draft mapping version with a reason (its author or a source owner)',
    description:
      'Requires `Idempotency-Key` and a tenant-wide grant. Only a draft: 409 NOT_DRAFT otherwise. 403 ROLE for a ' +
      'drafter who is neither its author nor a source owner (SuperAdmin allowed). The version reads `retired` with ' +
      '`retiredBy`, `retiredAt` and `retirementReason`, never applies, and leaves the approvals inbox.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async retire(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SourceStatusMappingRetireDto,
  ): Promise<SourceStatusMappingV2View> {
    return toView(await this.mappings.retire(ctx, id, body.reason.trim()));
  }
}
