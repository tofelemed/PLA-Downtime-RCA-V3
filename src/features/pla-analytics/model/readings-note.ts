import type { OeeReportView } from '@/api/v2/types/reports';

/**
 * "OEE from meter readings for Extruder1 (declares its losses; the losses stay declared)." — the server's label with the
 * declared units named; null when the report has none (owner decision 2026-12-08).
 */
export function readingsNoteText(report: Pick<OeeReportView, 'declaredUnitIds' | 'readingsLabel'> | undefined, unitName: (id: string) => string): string | null {
  const ids = report?.declaredUnitIds ?? [];
  if (!report?.readingsLabel || ids.length === 0) return null;
  const names = ids.map(unitName).join(', ');
  const verb = ids.length === 1 ? 'declares its' : 'declare their';
  return `OEE ${report.readingsLabel} for ${names} (${verb} losses; the losses stay declared).`;
}
