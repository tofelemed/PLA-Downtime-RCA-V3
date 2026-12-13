import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import type { MetricFormat } from '../standby/standby-metrics-model';

export interface PolicyVersionFacts {
  version: number;
  /** null = the plant-wide version */
  unitId: string | null;
  effectiveFrom: string;
}

/** The scope a version serves (page 51 P3b): its own unit, the plant, or the plant for a unit without its own version. */
export function policyScopeText(view: Pick<PolicyVersionFacts, 'unitId'>, asked: string): string {
  if (view.unitId) return 'this unit';
  return asked ? 'plant-wide (this unit has no version of its own)' : 'plant-wide';
}

/**
 * "Version 3 · plant-wide (this unit has no version of its own) · in force since 12 Nov 07:54", or "… · in force
 * from the start": which policy version applies to the chosen scope (`asked` = the unit chosen, '' = the plant), in one
 * format for every scope.
 */
export function policyVersionLine(view: PolicyVersionFacts, asked: string, format: Pick<MetricFormat, 'number'> & { dateTime: (iso: string) => string }): string {
  const since = isBuiltInDefaultStart(view.effectiveFrom) ? 'in force from the start' : `in force since ${format.dateTime(view.effectiveFrom)}`;
  return `Version ${format.number(view.version)} · ${policyScopeText(view, asked)} · ${since}`;
}
