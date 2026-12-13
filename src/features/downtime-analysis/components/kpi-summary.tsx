import type { ReactNode } from 'react';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import type { DowntimeFilters } from '../model/downtime-filters';
import { tileDrill } from '../model/downtime-links';
import { CONTROLLABLE_TILE, HEADLINE_METRICS, NO_CALCULATED_PERIOD, OTHER_METRICS, SPLIT_METRICS, tilesOf } from '../model/kpi-display';
import { SUMMARY_HELP } from '../model/summary-help';
import { summaryNotices } from '../model/summary-notices';
import { CalendarBasisSection } from './calendar-basis-section';
import { FigureCards } from './figure-cards';
import { CardEmpty, ReportCard } from './report-card';

export interface KpiSummaryProps {
  bundle: DowntimeBundleResult;
  filters: DowntimeFilters;
  /** the page snapshot's status badge (the summary is the overview's first snapshot card) */
  status?: ReactNode;
}

/** The headline with the controllable availability shown by default (owner 13 Dec 2026: no "Show controllable view"). */
const HEADLINE = [...tilesOf(HEADLINE_METRICS), CONTROLLABLE_TILE];
const SPLIT = tilesOf(SPLIT_METRICS);
const OTHER = tilesOf(OTHER_METRICS);

/** The headline row, the stop time split that makes up Total downtime, then the other figures: one card each. */
function SummaryRows({ bundle, filters }: Omit<KpiSummaryProps, 'status'>) {
  const views = bundle.data?.data.summary;
  const drillOf = (metric: string) => tileDrill(metric, filters, { basis: 'summary' });
  return (
    <>
      <FigureCards tiles={HEADLINE} views={views} drillOf={drillOf} testId="figures-headline" />
      <FigureCards tiles={SPLIT} views={views} drillOf={drillOf} testId="figures-split" />
      <FigureCards tiles={OTHER} views={views} drillOf={drillOf} testId="figures-other" />
    </>
  );
}

/**
 * Downtime summary (KPI05 / KPI06, DT04; owner 13 Dec 2026): the period figures of the filters' scope from the page
 * snapshot as KPI cards — label, icon and value, the meaning on hover, the whole card opening its stops — in three rows;
 * the status badge at the head's start, the formulas behind its "?" and its notices behind ONE "!". Nothing is added up
 * here; a missing figure stays "—". Units/days without a calculation run follow under their own "Calendar basis" badge
 * (plan 2.3), never added to the figures above.
 */
export function KpiSummary({ bundle, filters, status }: KpiSummaryProps) {
  const { digits, number } = useNumberFormat();
  const nothingCalculated = bundle.data?.coverage.ratio === 0;
  const notices = summaryNotices({ response: bundle.data, approvedOnly: filters.approvedOnly, digits, count: number }, nothingCalculated);
  return (
    <ReportCard title="Downtime summary" testId="kpi-summary" query={bundle} response={bundle.data} status={nothingCalculated ? undefined : status} help={SUMMARY_HELP} notices={notices} splitHead>
      <div className="space-y-3">
        {nothingCalculated ? <CardEmpty text={NO_CALCULATED_PERIOD} /> : <SummaryRows bundle={bundle} filters={filters} />}
        <CalendarBasisSection calendar={bundle.data?.data.calendarBasis} filters={filters} />
      </div>
    </ReportCard>
  );
}
