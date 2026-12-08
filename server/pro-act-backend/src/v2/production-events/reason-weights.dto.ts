import { Transform } from 'class-transformer';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDecimal,
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

/**
 * D-T5: one reason of a weighted stop as the coder enters it — a percent of the stop or its duration in
 * seconds (one of the two, the same for every reason). The server normalises the list to fractions.
 */
export class ReasonWeightInputDto {
  @ApiProperty({ format: 'uuid', description: 'Reason (cause) code' })
  @IsUUID()
  reasonCodeId!: string;

  @ApiPropertyOptional({
    example: '60',
    description:
      'Share of the stop in percent (0 < p ≤ 100; the percents add up to 100)',
  })
  @IsOptional()
  @IsDecimal({ decimal_digits: '0,6' })
  percent?: string;

  @ApiPropertyOptional({
    example: 1800,
    description:
      'Share of the stop in seconds (the seconds add up to the closed stop’s duration within 1 s)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  seconds?: number;

  @ApiPropertyOptional({
    example: '2.5',
    description:
      'Tonnes of a production_loss event (the tonnes add up to the event quantity within max(0.001, quantity x 1e-6))',
  })
  @IsOptional()
  @IsDecimal({ decimal_digits: '0,8' })
  quantity?: string;

  @ApiPropertyOptional({
    example: false,
    description:
      'Declared mode: this share of a production_loss is a recovery (booked as a verified-recovery gain). Σ loss shares − Σ recovery shares = the event quantity (percent: = 100). 422 REASON_WEIGHTS_RECOVERY on a stop or without a loss share',
  })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  recovery?: boolean;
}
