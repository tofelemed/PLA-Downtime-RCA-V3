import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  PLANT_POLICY_KINDS,
  PlantPolicyKind,
} from '../../policies/plant-policy-kinds';
import { ListQueryDto } from '../common/list-query.dto';
import { trimmed } from '../units/unit-v2.dto';

const VERSION_STATES = ['proposed', 'approved', 'rejected'] as const;
type VersionState = (typeof VERSION_STATES)[number];

const KIND =
  'The plant rule: month close, reconciliation deadlines, coverage gate, tolerance and coding gates, OEE rules, RCA triggers or work reminders';
const UNIT = 'A unit of the plant; absent = the plant-wide versions';

/** GET /policy-versions: the versions of one plant rule, newest first (keyset on createdAt, id). */
export class PolicyVersionListQueryDto extends ListQueryDto {
  @ApiProperty({ enum: PLANT_POLICY_KINDS, description: KIND })
  @IsIn(PLANT_POLICY_KINDS)
  kind: PlantPolicyKind;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Versions of this unit only; absent = every scope the caller sees',
  })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ enum: VERSION_STATES })
  @IsOptional()
  @IsIn(VERSION_STATES)
  state?: VersionState;
}

/** GET /policy-versions/current: the version in force of one scope and its drafts. */
export class PolicyCurrentQueryDto {
  @ApiProperty({ enum: PLANT_POLICY_KINDS, description: KIND })
  @IsIn(PLANT_POLICY_KINDS)
  kind: PlantPolicyKind;

  @ApiPropertyOptional({ format: 'uuid', description: UNIT })
  @IsOptional()
  @IsUUID()
  unitId?: string;
}

/** POST /policy-versions/:id/reject: why the draft is refused (trimmed first, so blanks never count). */
export class PolicyVersionRejectDto {
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @Transform(trimmed)
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;
}
