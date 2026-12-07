import { describe, expect, it } from 'vitest';
import { offenders } from '@/test/source-scan';

/** P6 configuration cleanup (decision 23): the code library that carries a stop's cost is the cost code library. */
describe('configuration cleanup hygiene (frontend)', () => {
  it('the UI says cost code, never impact code', () => {
    expect(offenders([/./])).toContain('src/main.tsx');
    expect(offenders([/[Ii]mpact code/])).toEqual([]);
  });

  it('a cost code carries no cost per hour and there is no impact → valuation mapping', () => {
    // the generated `schema.d.ts` is not scanned (declaration files are skipped); `api:types` regenerates it
    expect(offenders([/costPerHour|impact_to_valuation/])).toEqual([]);
  });
});
