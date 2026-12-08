import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const TRANSITION_ALLOWANCE_OPTIONS = ['planned', 'loss'] as const;
export type TransitionAllowanceOption =
  (typeof TRANSITION_ALLOWANCE_OPTIONS)[number];
/** Decision 20 (29 Nov 2026): a new version may only say `loss`; `planned` stays on stored versions. */
export const TRANSITION_ALLOWANCE_WRITE_OPTIONS = ['loss'] as const;
export type TransitionAllowanceWriteOption =
  (typeof TRANSITION_ALLOWANCE_WRITE_OPTIONS)[number];

const UNIT = 'Unit override; absent = the tenant-wide version';

export class TransitionAllowanceQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: UNIT })
  @IsOptional()
  @IsUUID()
  unitId?: string;
}

/** Engine 2.5.6: the transition-allowance part of a new `oee_policy` version; every other field is kept. */
export class TransitionAllowanceCreateDto {
  @ApiPropertyOptional({ format: 'uuid', description: UNIT })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiProperty({
    enum: TRANSITION_ALLOWANCE_WRITE_OPTIONS,
    description:
      'Grade changes are not scheduled in the plan (decision 20): transition time is a loss against the ' +
      'plan; `planned` is kept only on stored versions',
  })
  @IsIn(TRANSITION_ALLOWANCE_WRITE_OPTIONS)
  transitionAllowanceInPlan: TransitionAllowanceWriteOption;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
