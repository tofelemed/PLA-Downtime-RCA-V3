import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';
import {
  catalogEventTypes,
  EVENT_FIELD_CATALOG,
} from '../../attribute-mapping/event-field-catalog';
import {
  DURATION_UNITS,
  DurationUnit,
  FIELD_VALUE_TYPES,
  FieldValueType,
} from '../../attribute-mapping/field-rule';

const CATALOG_EVENT_TYPES = catalogEventTypes(EVENT_FIELD_CATALOG);

export class FieldRuleDto {
  @ApiProperty({ description: 'Attribute name as delivered (case-sensitive)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  sourceAttr: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Further attribute names tried in order',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  aliases?: string[];

  @ApiProperty({ description: 'A field of GET /api/v2/field-catalog' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  targetField: string;

  @ApiProperty({ enum: FIELD_VALUE_TYPES })
  @IsIn(FIELD_VALUE_TYPES)
  type: FieldValueType;

  @ApiPropertyOptional({
    enum: DURATION_UNITS,
    description: 'Required for duration rules',
  })
  @IsOptional()
  @IsIn(DURATION_UNITS)
  unit?: DurationUnit;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  required?: boolean;
}

/** Body of POST /attribute-mappings: the next version of a template's tenant override. */
export class AttributeMappingV2CreateDto {
  @ApiProperty({
    description: "PI template name ('*NoTemplate*' for frames without one)",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  templateName: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Connection the override applies to (default: all)',
  })
  @IsOptional()
  @IsUUID()
  connectionId?: string;

  @ApiProperty({
    type: [FieldRuleDto],
    description:
      'Merged field by field over the catalog defaults (only the listed target fields change)',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => FieldRuleDto)
  fieldRules: FieldRuleDto[];

  @ApiPropertyOptional({
    enum: CATALOG_EVENT_TYPES,
    description:
      'Event type of the template (default: the catalog or legacy mapping). Maps a template no mapping names ' +
      '(quarantined unknown_template); replay the quarantined records afterwards.',
  })
  @IsOptional()
  @IsIn(CATALOG_EVENT_TYPES)
  eventType?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Start of validity (default now)',
  })
  @IsOptional()
  @IsInstant()
  effectiveFrom?: string;
}

/** Body of POST /attribute-mappings/preview: one sample record through the typed mapping (PI02). */
export class AttributeMappingPreviewV2Dto {
  @ApiProperty({
    description: "Template of the sample record ('*NoTemplate*' for none)",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  templateName: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Connection whose overrides apply (default: all)',
  })
  @IsOptional()
  @IsUUID()
  connectionId?: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Attribute values as the source delivered them',
  })
  @IsObject()
  attributes: Record<string, unknown>;

  @ApiProperty({ format: 'date-time', description: 'Record start, ISO 8601' })
  @IsInstant()
  startTime: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Record end, ISO 8601 (absent = still open)',
  })
  @IsOptional()
  @IsInstant()
  endTime?: string;

  @ApiPropertyOptional({
    type: [FieldRuleDto],
    description:
      'Draft rules merged field by field over the effective ones (preview before saving a version)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => FieldRuleDto)
  fieldRules?: FieldRuleDto[];
}
