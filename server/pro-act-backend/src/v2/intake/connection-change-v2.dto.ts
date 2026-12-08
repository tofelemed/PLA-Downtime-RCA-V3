import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Body of PATCH /connections/{id}: only the listed fields change (plan 3.7). */
export class UpdateConnectionV2Dto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  displayName?: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description:
      'The whole new endpoint configuration (replaces the stored one). Credential-like keys are 422 ' +
      'SECRET_IN_CONFIG; the adapter validates it (422 INVALID_ENDPOINT_CONFIG).',
  })
  @IsOptional()
  @IsObject()
  endpointConfig?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description:
      'MQTT connections only (plan 1.8): a JSON merge patch (RFC 7396) applied to the stored ' +
      '`endpointConfig.payloadProfile` - `null` removes a key, objects merge, other values replace - so a ' +
      'value-map edit never wipes the topics. The merged configuration is validated like a whole ' +
      'endpointConfig and bumps configVersion. 422 PROFILE_PATCH_UNSUPPORTED for other source types; ' +
      '422 INVALID_CHANGE when sent together with endpointConfig.',
  })
  @IsOptional()
  @IsObject()
  payloadProfilePatch?: Record<string, unknown>;

  @ApiPropertyOptional({
    maxLength: 4096,
    description:
      'Replaces the stored credential (write-only; never returned). Omit to keep the current one.',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  secret?: string;

  @ApiPropertyOptional({
    description: 'false deactivates the connection (its jobs stay as they are)',
  })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  isActive?: boolean;
}
