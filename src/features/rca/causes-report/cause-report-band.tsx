import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ReliabilityBand } from '../reliability/reliability-band';
import { UnitSearchField } from '../reliability/unit-search-field';
import { useUnitOptions } from '../reliability/use-unit-options';
import { KIND_LABELS, type CauseReportFilters } from './cause-report-model';

const KINDS = Object.keys(KIND_LABELS) as Array<CauseReportFilters['kind']>;

export interface CauseReportBandProps {
  filters: CauseReportFilters;
  /** '' = every unit of your scope */
  unitId: string;
  onChange: (patch: Partial<CauseReportFilters>) => void;
  onUnitChange: (unitId: string) => void;
}

/**
 * Unused since 15 Dec 2026 (the page's choices moved top right in its header, the unit is the header's): the former band
 * of Recurring causes (ruling 22.1), the Units search field and the cause kind named by its options.
 */
export function CauseReportBand({ filters, unitId, onChange, onUnitChange }: CauseReportBandProps) {
  const units = useUnitOptions(unitId);
  return (
    <ReliabilityBand summary={`${units.text} · ${KIND_LABELS[filters.kind]}`}>
      <UnitSearchField value={unitId} onChange={onUnitChange} />
      <BandSelect id="cause-report-kind" label="Cause kind" value={filters.kind} options={KINDS} labelOf={(kind) => KIND_LABELS[kind]} onChange={(kind) => onChange({ kind })} widthClass="sm:w-48" />
    </ReliabilityBand>
  );
}
