import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { useActualsQuality } from '@/api/v2/queries/pla-analytics';
import type { ActualsQualityView } from '@/api/v2/types/pla-analytics';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { plural } from '@/features/ux-kit/format/plural';
import { labelOf } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { AnalyticsCard } from '../components/analytics-card';
import { qualityQuery, type AnalyticsScope } from '../model/analytics-scope';
import { QUALITY_STATE_LABELS } from '../model/display';
import { dispositionsLink } from '../model/links';
import { qualityCardHelp } from '../model/reconciliation-help';
import { CountChip, CountRow, FigureRow } from './status-counts';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

const FIGURE = 'font-semibold tabular-nums';

/**
 * The figures in the status card's row look (page 6 ruling 15): periods and those without actuals, the quality states
 * and coverage bands of the slices (the slice count once, in the label), the lowest coverage, and one Output row per
 * unit of measure with the unit in its label — never summed, nothing computed here.
 */
function QualityRows({ data }: { data: ActualsQualityView }) {
  const { number, decimal, digits } = useNumberFormat();
  return (
    <div className="space-y-3" data-testid="quality-coverage" data-slices={data.slices} data-lowest={data.lowestCoverage ?? ''}>
      <FigureRow title={`Periods (${number(data.periods)})`}>
        <CountChip item={{ key: 'without', label: 'Without actuals', count: data.periodsWithoutActuals }} testId="periods-without-actuals" linked={false} />
      </FigureRow>
      <CountRow title={`Quality state (${plural(data.slices, 'product part', 'product parts', number)})`} testId="quality-state" items={data.qualityStates.map((s) => ({ key: s.state, label: labelOf(QUALITY_STATE_LABELS, s.state), count: s.slices }))} />
      <CountRow title="Coverage" testId="coverage-band" items={data.coverage.map((c) => ({ key: c.key, label: c.label, count: c.slices }))} />
      <FigureRow title="Lowest coverage">
        <span className={FIGURE}>{formatRatio(data.lowestCoverage, 0, digits)}</span>
      </FigureRow>
      {data.quantities.map((q) => (
        <FigureRow key={q.uom ?? '-'} title={`Output (${q.uom ?? 'unit unknown'})`}>
          <span>
            Measured <span className={FIGURE}>{decimal(q.measured)}</span> · Estimated <span className={FIGURE}>{decimal(q.estimated)}</span>
          </span>
        </FigureRow>
      ))}
    </div>
  );
}

/**
 * Actuals quality coverage (AN02): per product slice behind the shown runs the actuals quality state and coverage
 * band, the lowest coverage, and measured vs estimated output per unit of measure — the server's counts and sums of
 * the stored actuals results. On the PLA page the title repeats the view (screen readers only, ruling 15), the card
 * keeps its one incomplete note ("approved" under Approved only) and drills to every period's Actuals & quality
 * ("Periods ↗", ruling 16).
 */
export function QualityTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useActualsQuality(qualityQuery(scope), env.timezone);
  const data = query.data?.data;
  const { number } = useNumberFormat();
  const onPla = useContext(AnalysisSnapshotContext) !== null;
  const drill = (
    <Link className="text-sm font-medium text-primary hover:underline" to={dispositionsLink(scope)}>
      Periods
      <ExitGlyph />
    </Link>
  );
  return (
    <AnalyticsCard
      title="Actuals quality coverage"
      testId="pla-quality"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.periods === 0}
      emptyText="No production periods in this scope."
      titleHidden={onPla}
      help={data ? qualityCardHelp(scope.approvedOnly, data.slices, number) : undefined}
      actions={drill}
    >
      {data && <QualityRows data={data} />}
    </AnalyticsCard>
  );
}
