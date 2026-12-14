import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { KIND_LABELS, type CauseReportFilters } from './cause-report-model';

const KINDS = Object.keys(KIND_LABELS) as Array<CauseReportFilters['kind']>;

export interface CauseReportFiltersProps {
  filters: CauseReportFilters;
  onChange: (patch: Partial<CauseReportFilters>) => void;
}

/**
 * The page's choice, top right in the header (owner 14 Dec 2026, as Bad actors): the cause kind named by its options
 * ("All cause kinds" · "Root causes" · …), its label for screen readers only. The unit is the header's; the ranking
 * counts every investigation to date, so the page has no window of its own.
 */
export function CauseReportFilterFields({ filters, onChange }: CauseReportFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Recurring cause choices" data-testid="cause-report-filters">
      <BandSelect id="cause-report-kind" label="Cause kind" value={filters.kind} options={KINDS} labelOf={(kind) => KIND_LABELS[kind]} onChange={(kind) => onChange({ kind })} widthClass="w-auto" />
    </div>
  );
}
