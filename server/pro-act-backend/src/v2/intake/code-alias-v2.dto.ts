import { ApiProperty } from '@nestjs/swagger';
import { IsIn, Matches } from 'class-validator';
import {
  CODE_FIELDS,
  CodeField,
} from '../../intake/adapters/mqtt/gateway/codes/alias-map';

/** A contract 1.0 code: a letter or digit first, then letters, digits, `_`, `.` or `-`, at most 64 characters. */
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const CODE_MESSAGE =
  'must start with a letter or digit and hold at most 64 letters, digits, _ . or -';

/** `POST /v2/connections/:id/code-aliases` (P3 3.4, 06 §4.2). */
export class CreateCodeAliasV2Dto {
  @ApiProperty({ enum: CODE_FIELDS })
  @IsIn(CODE_FIELDS)
  field: CodeField;

  @ApiProperty({
    description: 'The code the gateway sends (matched ignoring case).',
    pattern: CODE_PATTERN.source,
    example: 'EXT1',
  })
  @Matches(CODE_PATTERN, { message: `sourceCode ${CODE_MESSAGE}` })
  sourceCode: string;

  @ApiProperty({
    description:
      "The plant's code it stands for: a unit, asset (equipment), reason or product code of the plant; a shift " +
      'name is not checked (Phase 4 checks it against the calendar).',
    pattern: CODE_PATTERN.source,
    example: 'Extruder1',
  })
  @Matches(CODE_PATTERN, { message: `targetCode ${CODE_MESSAGE}` })
  targetCode: string;
}
