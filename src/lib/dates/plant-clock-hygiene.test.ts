import { describe, expect, it } from 'vitest';
import { offenders } from '@/test/source-scan';

/**
 * Task 1.8a: one plant clock in the frontend. The helpers it deleted stay deleted (Task 1.8b adds its own
 * patterns). `offenders()` skips `*.test.*`, so the patterns below never match this file.
 */
describe('plant clock hygiene (1.8a)', () => {
  it('no helper removed in 1.8a is still imported', () => {
    expect(offenders([/./])).toContain('src/main.tsx');
    expect(offenders([/plant-local-time'/, /plantTimeParts/, /choosePlantTimezone/])).toEqual([]);
  });
});
