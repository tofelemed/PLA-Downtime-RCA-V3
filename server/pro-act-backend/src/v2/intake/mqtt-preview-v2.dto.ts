import { Transform } from 'class-transformer';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';

/** A bounded, user-supplied packet; neither subscribed nor persisted. */
export class MqttPreviewV2Dto {
  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  topic: string;

  @ApiProperty({
    maxLength: 65536,
    description: 'Raw JSON payload text; decoded by the saved profile',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(65536)
  payload: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Receive instant for timestamp validation, ISO 8601',
  })
  @IsInstant()
  receivedAt: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  retained?: boolean;
}
