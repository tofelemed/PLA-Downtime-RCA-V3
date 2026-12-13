import { describe, expect, it } from 'vitest';
import { ERROR_CODE_INFO } from './model/exception-flow';

describe('integration console QA fixes (2026-10-19)', () => {
  it('M7: the version refusal reads as words, not a raw key', () => {
    expect(ERROR_CODE_INFO.unsupported_version.label).toBe('Unsupported message version');
  });
});
