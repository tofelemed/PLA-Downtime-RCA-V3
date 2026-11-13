import type { RcaPortfolioCauseKind } from '@/api/v2/types/rca-portfolio';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ReliabilityBand } from '../reliability/reliability-band';
import { UnitSearchField } from '../reliability/unit-search-field';
import { useUnitOptions } from '../reliability/use-unit-options';
import { bandSummary, PORTFOLIO_KIND_LABELS, WINDOW_DAYS, WINDOW_LABELS, type PortfolioFilters, type WindowDays } from './portfolio-model';

const KINDS = Object.keys(PORTFOLIO_KIND_LABELS) as RcaPortfolioCauseKind[];
const WINDOWS = WINDOW_DAYS.map(String);

export interface PortfolioBandProps {
  filters: PortfolioFilters;
  onChange: (patch: Partial<PortfolioFilters>) => void;
}

/**
 * The band of Cause portfolio (ruling 23.1): one line, Units (search field) · the window opened ("Last 30 / 90 / 180 /
 * 365 days") · the cause kind ("Root causes" · …), named by their options; below 640 px one button reading "All units ·
 * Last 90 days · Root causes".
 */
export function PortfolioBand({ filters, onChange }: PortfolioBandProps) {
  const units = useUnitOptions(filters.unitId);
  return (
    <ReliabilityBand summary={bandSummary(filters, units.text)}>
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
