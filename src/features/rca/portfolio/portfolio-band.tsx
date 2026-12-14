import type { RcaPortfolioCauseKind } from '@/api/v2/types/rca-portfolio';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ReliabilityBand } from '../reliability/reliability-band';
import { UnitSearchField } from '../reliability/unit-search-field';
import { useUnitOptions } from '../reliability/use-unit-options';
import { PORTFOLIO_KIND_LABELS } from './portfolio-model';

/** Windows the band offered (days back from now). */
const WINDOW_DAYS = [30, 90, 180, 365] as const;
type WindowDays = (typeof WINDOW_DAYS)[number];
const WINDOW_LABELS: Readonly<Record<WindowDays, string>> = { 30: 'Last 30 days', 90: 'Last 90 days', 180: 'Last 180 days', 365: 'Last 365 days' };

const KINDS = Object.keys(PORTFOLIO_KIND_LABELS) as RcaPortfolioCauseKind[];
const WINDOWS = WINDOW_DAYS.map(String);

/** The band's own choices: the window opened, the cause kind and the unit ('' = every unit). */
export interface PortfolioBandFilters {
  days: WindowDays;
  causeKind: RcaPortfolioCauseKind;
  unitId: string;
}

export interface PortfolioBandProps {
  filters: PortfolioBandFilters;
  onChange: (patch: Partial<PortfolioBandFilters>) => void;
}

/**
 * NOT USED since 15 Dec 2026 (the page takes the header window and unit, the cause kind top right); kept at the owner's
 * request. The former band of Cause portfolio (ruling 23.1): Units · the window opened · the cause kind.
 */
export function PortfolioBand({ filters, onChange }: PortfolioBandProps) {
  const units = useUnitOptions(filters.unitId);
  return (
    <ReliabilityBand summary={`${units.text} · ${WINDOW_LABELS[filters.days]} · ${PORTFOLIO_KIND_LABELS[filters.causeKind]}`}>
      <UnitSearchField value={filters.unitId} onChange={(unitId) => onChange({ unitId })} />
      <BandSelect
        id="portfolio-window"
        label="Investigations opened"
        value={String(filters.days)}
        options={WINDOWS}
        labelOf={(days) => WINDOW_LABELS[Number(days) as WindowDays]}
        onChange={(days) => onChange({ days: Number(days) as WindowDays })}
        widthClass="sm:w-40"
      />
      <BandSelect id="portfolio-kind" label="Group by" value={filters.causeKind} options={KINDS} labelOf={(kind) => PORTFOLIO_KIND_LABELS[kind]} onChange={(causeKind) => onChange({ causeKind })} widthClass="sm:w-48" />
    </ReliabilityBand>
  );
}
