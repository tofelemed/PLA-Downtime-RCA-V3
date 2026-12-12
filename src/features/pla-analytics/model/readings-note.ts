import type { OeeReportView } from '@/api/v2/types/reports';

/** The server's readings basis of a report's OEE figures (OEE report, scorecard, rate loss). */
export type ReadingsBasis = Pick<OeeReportView, 'declaredUnitIds' | 'readingsLabel'>;

/** The server shows OEE from declared production for declared units of the shown runs (owner decision 2026-12-12). */
export function hasReadingsOee(report: ReadingsBasis | undefined): boolean {
  return Boolean(report?.readingsLabel) && (report?.declaredUnitIds?.length ?? 0) > 0;
}

/**
 * "OEE from declared production for Extruder1 (declares its losses; the losses stay declared)." — the server's label
 * with the declared units named; null when the report has none (owner decision 2026-12-12).
 */
export function readingsNoteText(report: ReadingsBasis | undefined, unitName: (id: string) => string): string | null {
  const ids = report?.declaredUnitIds ?? [];
  if (!report?.readingsLabel || ids.length === 0) return null;
  const names = ids.map(unitName).join(', ');
  const verb = ids.length === 1 ? 'declares its' : 'declare their';
  return `OEE ${report.readingsLabel} for ${names} (${verb} losses; the losses stay declared).`;
}
