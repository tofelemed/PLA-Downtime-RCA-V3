import type { LedgerKind } from '@/api/v2/types/period-overview';
import { REVISION_OPTIONS } from '../reports/revision-options';
import { CHOSEN_DATES } from './analytics-scope';

/** The units as the band's search field names them: "All units", the one unit's name, or "3 units". */
export function unitsSummaryOf(unitIds: readonly string[], nameOf: (id: string) => string): string {
  if (unitIds.length === 0) return 'All units';
  return unitIds.length === 1 ? nameOf(unitIds[0]) : `${unitIds.length} units`;
}

/** A preset window keeps its label ("Last 30 days"); chosen dates read as the plant-day range the foot strip shows. */
export function windowSummaryOf(windowLabel: string, daysText: string): string {
  return windowLabel && windowLabel !== CHOSEN_DATES ? windowLabel : daysText;
}

export interface BandSummaryParts {
  units: string;
  window: string;
  /** the ledger toggle, when the band shows it */
  ledger?: LedgerKind | null;
  /** the revision select, when the band shows it */
  approvedOnly?: boolean | null;
}

const LEDGER_WORDS: Readonly<Record<LedgerKind, string>> = { plan: 'Plan', capacity: 'Capacity' };

/** "All units · Last 30 days · Include drafts": what the PLA band is set to, in its controls' words (UI review X2). */
export function bandSummaryOf({ units, window, ledger, approvedOnly }: BandSummaryParts): string {
  const revision = approvedOnly === undefined || approvedOnly === null ? null : REVISION_OPTIONS[approvedOnly ? 'approved' : 'shown'];
  return [units, window, ledger ? LEDGER_WORDS[ledger] : null, revision].filter((part): part is string => Boolean(part)).join(' · ');
}
