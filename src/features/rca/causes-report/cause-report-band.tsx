import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ReliabilityBand } from '../reliability/reliability-band';
import { UnitSearchField } from '../reliability/unit-search-field';
import { useUnitOptions } from '../reliability/use-unit-options';
import { bandSummary, KIND_LABELS, type CauseReportFilters } from './cause-report-model';

const KINDS = Object.keys(KIND_LABELS) as Array<CauseReportFilters['kind']>;

export interface CauseReportBandProps {
  filters: CauseReportFilters;
  onChange: (patch: Partial<CauseReportFilters>) => void;
}

/**
 * The band of Recurring causes (ruling 22.1): one line, the Units search field ("All units" first) and the cause kind
 * named by its options ("All cause kinds" · "Root causes" · …); a second line would hold one control, so there is none.
 * Below 640 px one button reading "All units · All cause kinds".
 */
export function CauseReportBand({ filters, onChange }: CauseReportBandProps) {
  const units = useUnitOptions(filters.unitId);
  return (
    <ReliabilityBand summary={bandSummary(filters, units.text)}>
      <UnitSearchField value={filters.unitId} onChange={(unitId) => onChange({ unitId })} />
      <BandSelect id="cause-report-kind" label="Cause kind" value={filters.kind} options={KINDS} labelOf={(kind) => KIND_LABELS[kind]} onChange={(kind) => onChange({ kind })} widthClass="sm:w-48" />
    </ReliabilityBand>
  );
}
