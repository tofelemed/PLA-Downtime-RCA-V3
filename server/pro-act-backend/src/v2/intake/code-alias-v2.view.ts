import { ApiProperty } from '@nestjs/swagger';
import {
  CODE_FIELDS,
  CodeField,
} from '../../intake/adapters/mqtt/gateway/codes/alias-map';
import { CodeAlias } from '../../intake/adapters/mqtt/gateway/codes/code-alias.entity';

/** One alias of an MQTT connection (P3 3.4, 06 §4.2). */
export class CodeAliasV2View {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: CODE_FIELDS })
  field: CodeField;

  @ApiProperty({ description: 'The code the gateway sends.' })
  sourceCode: string;

  @ApiProperty({ description: "The plant's code it stands for." })
  targetCode: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  createdBy: string | null;
}

/** `GET /v2/connections/:id/code-aliases`: every alias of the connection (a small table: no pages). */
export class CodeAliasListV2View {
  @ApiProperty({ type: [CodeAliasV2View] })
  items: CodeAliasV2View[];
}

export function toCodeAliasView(alias: CodeAlias): CodeAliasV2View {
  return {
    id: alias.id,
    field: alias.field,
    sourceCode: alias.sourceCode,
    targetCode: alias.targetCode,
    createdAt: alias.createdAt.toISOString(),
    createdBy: alias.createdBy,
  };
}
