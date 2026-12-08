import type { Type } from '@nestjs/common';
import { ValidationFailedException } from '../../src/common/errors/validation-failed.exception';
import { createValidationPipe } from '../../src/common/validation/validation-pipe.factory';

/**
 * The fields the global ValidationPipe refuses in `input` for `dto` (pre-flight C03): the sorted, de-duplicated
 * `ValidationFailedException.fieldErrors[].field` (nested fields as `parent.0.child`), or `[]` when the input is valid.
 * `type` is how the pipe sees it (`query` for query DTOs). Any other error (a broken DTO, a transform that throws)
 * propagates.
 */
export async function rejectedFields(
  dto: Type<unknown>,
  input: Record<string, unknown>,
  type: 'body' | 'query' = 'body',
): Promise<string[]> {
  try {
    await createValidationPipe().transform(input, { type, metatype: dto });
    return [];
  } catch (error: unknown) {
    if (!(error instanceof ValidationFailedException)) throw error;
    const fields = new Set(error.fieldErrors.map((field) => field.field));
    return [...fields].sort();
  }
}
