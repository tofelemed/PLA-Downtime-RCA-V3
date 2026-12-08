import { describe, expect, it } from 'vitest';
import { V2ApiError } from '@/api/v2/errors';
import { describeError } from './describe-error';

/** P7 7.6 (D-P7-5): a reason code the stop may not use reads as guidance with the server's reason. */
describe('event refusals in plain language', () => {
  it('REASON_CODE_NOT_USABLE: "This reason code cannot be used for this stop" with the reason', () => {
    const message = 'This reason code cannot be used for this stop: the code is retired';
    const friendly = describeError(new V2ApiError(422, { code: 'REASON_CODE_NOT_USABLE', message, fieldErrors: [], correlationId: 'c-1', retryable: false }));
    expect(friendly.title).toBe('This reason code cannot be used for this stop');
    expect(friendly.message).toContain('the code is retired');
  });
});
