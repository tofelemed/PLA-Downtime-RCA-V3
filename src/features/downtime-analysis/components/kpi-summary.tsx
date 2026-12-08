import type { ReactNode } from 'react';
import { useCalendarPreference } from '@/lib/dates';
import { useControllableView } from '../hooks/use-controllable-view';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { useSnapshotBasis } from '../hooks/use-snapshot-basis';
import type { DowntimeFilters } from '../model/downtime-filters';
import { tileDrill } from '../model/downtime-links';
import { CONTROLLABLE_TILE, figureText, findMetric, HEADLINE_METRICS, NO_CALCULATED_PERIOD, OTHER_METRICS, SPLIT_METRICS, SUMMARY_TILES, tilesOf } from '../model/kpi-display';
import { summaryHelp } from '../model/summary-help';
import { CalendarBasisSection } from './calendar-basis-section';
import { ControllableSwitch } from './controllable-switch';
import { CountedAtOrigin } from './counted-at-origin';
import { FigureRow } from './figure-row';
import { ProductBasisNote } from './product-basis-note';
import { CardEmpty, ReportCard } from './report-card';
import { SummaryNote } from './summary-note';

export interface KpiSummaryProps {
  bundle: DowntimeBundleResult;
  filters: DowntimeFilters;
  /** the page snapshot's status badge (the summary is the overview's first snapshot card) */
  status?: ReactNode;
}

/** The card's help with the figures as shown and the snapshot's data basis (page 13 rulings 9, 10). */
function useHelp(bundle: DowntimeBundleResult, approvedOnly: boolean) {
  const { digits } = useCalendarPreference();
  const basis = useSnapshotBasis(bundle.data, approvedOnly);
  const summary = bundle.data?.data.summary;
  const figures = Object.fromEntries(SUMMARY_TILES.map((tile) => [tile.metric, figureText(tile, findMetric(summary, tile.metric)?.value, digits)]));
  return summaryHelp({ figures, basis });
}

/** The note, then the headline row (with Controllable availability when switched on), the stop time split and the rest. */
function SummaryRows({ bundle, filters, controllable }: KpiSummaryProps & { controllable: boolean }) {
  const data = bundle.data?.data;
  const drillOf = (metric: string) => tileDrill(metric, filters, { basis: 'summary' });
  const headline = controllable ? [...tilesOf(HEADLINE_METRICS), CONTROLLABLE_TILE] : tilesOf(HEADLINE_METRICS);
  return (
    <>
      <SummaryNote response={bundle.data} summary={data?.summary} coverage={data?.dataCoverage} calendar={data?.calendarBasis} approvedOnly={filters.approvedOnly} />
      <ProductBasisNote basis={data?.productFilterBasis} />
      <FigureRow tiles={headline} views={data?.summary} drillOf={drillOf} testId="figures-headline" />
      <CountedAtOrigin report={data} />
      <FigureRow heading="Stop time split" tiles={tilesOf(SPLIT_METRICS)} views={data?.summary} drillOf={drillOf} testId="figures-split" />
      <FigureRow heading="Other figures" tiles={tilesOf(OTHER_METRICS)} views={data?.summary} drillOf={drillOf} testId="figures-other" />
    </>
  );
}

/**
 * Downtime summary (KPI05 / KPI06, DT04; page 13 rulings 8–18): the period figures of the band's scope from the page
 * snapshot in three rows, every figure on the card (no disclosure), each drilling to its stops; one status badge, one
 * warning note and one help button. Nothing is added up here. The switch adds the controllable availability (SME
 * D15); units/days without a calculation run follow under their own "Calendar basis" badge (plan 2.3).
 */
export function KpiSummary({ bundle, filters, status }: KpiSummaryProps) {
  const [controllable, setControllable] = useControllableView();
  const help = useHelp(bundle, filters.approvedOnly);
  const nothingCalculated = bundle.data?.coverage.ratio === 0;
  return (
    <ReportCard
      title="Downtime summary"
      testId="kpi-summary"
      query={bundle}
      response={bundle.data}
      status={nothingCalculated ? undefined : status}
      showMeta={false}
      sharedStatus
      help={help}
      actions={<ControllableSwitch checked={controllable} onChange={setControllable} />}
    >
      <div className="space-y-4">
        {nothingCalculated ? <CardEmpty text={NO_CALCULATED_PERIOD} /> : <SummaryRows bundle={bundle} filters={filters} controllable={controllable} />}
        <CalendarBasisSection calendar={bundle.data?.data.calendarBasis} filters={filters} />
      </div>
    </ReportCard>
  );
}
