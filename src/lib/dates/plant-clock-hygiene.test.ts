import { describe, expect, it } from 'vitest';
import { offenders } from '@/test/source-scan';

/**
 * Tasks 1.8a / 1.8b: one plant clock in the frontend. The helpers they deleted stay deleted, and no page builds a
 * production-day window from a day start. `offenders()` skips `*.test.*`, so the patterns below never match this file.
 */
describe('plant clock hygiene (1.8a, 1.8b)', () => {
  it('no helper removed in 1.8a is still imported', () => {
    expect(offenders([/./])).toContain('src/main.tsx');
    expect(offenders([/plant-local-time'/, /plantTimeParts/, /choosePlantTimezone/])).toEqual([]);
  });

  it('no page builds a production-day window from a day start, and the day-start hooks are gone', () => {
    expect(offenders([/use-operational-day-start/, /use-production-day-start/, /production-day-window/, /currentPlantMonth/, /T\$\{[^}]*dayStart/, /T\$\{boundary\}/])).toEqual([]);
  });
});
