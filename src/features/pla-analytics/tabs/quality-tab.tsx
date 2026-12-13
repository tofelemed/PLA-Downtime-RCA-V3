import { useActualsQuality } from '@/api/v2/queries/pla-analytics';
import type { ActualsQualityView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { AnalyticsCard } from '../components/analytics-card';
import { qualityQuery, type AnalyticsScope } from '../model/analytics-scope';
import { QUALITY_STATE_LABELS } from '../model/display';
import { qualityCardHelp } from '../model/reconciliation-help';
import { CountTable } from './count-table';
import { QualityKpis } from './quality-kpis';

type Output = ActualsQualityView['quantities'][number];

/** Measured and estimated output, one row per unit of measure, never added across units (one value per cell). */
function OutputTable({ quantities }: { quantities: readonly Output[] }) {
  const { decimal } = useNumberFormat();
  const columns: Array<DataTableColumn<Output>> = [
    { id: 'uom', header: 'Output unit', cell: (q) => <span data-testid="quality-output-uom">{q.uom ?? 'unit unknown'}</span> },
    { id: 'measured', header: 'Measured', align: 'right', nowrap: true, cell: (q) => decimal(q.measured) },
    { id: 'estimated', header: 'Estimated', align: 'right', nowrap: true, cell: (q) => decimal(q.estimated) },
  ];
  return <DataTable caption="Output" columns={columns} rows={quantities} getRowKey={(q) => q.uom ?? '-'} pager="none" density="compact" empty={{ text: 'No output recorded.' }} />;
}

/**
 * The product parts per quality state and coverage band (the slice count is the KPI row's), and the output per unit of
 * measure, side by side; the counts have no list of their own, so their rows lead nowhere.
 */
function QualityTables({ data }: { data: ActualsQualityView }) {
  const states = data.qualityStates.map((s) => {
    const text = labelOf(QUALITY_STATE_LABELS, s.state);
    return { key: s.state, label: text, text, count: s.slices };
  });
  const bands = data.coverage.map((c) => ({ key: c.key, label: c.label, text: c.label, count: c.slices }));
  return (
    <div className="grid gap-4 lg:grid-cols-3" data-testid="quality-coverage" data-slices={data.slices} data-lowest={data.lowestCoverage ?? ''}>
      <CountTable title="Quality state" countHeader="Product parts" rows={states} testId="quality-state" />
      <CountTable title="Coverage" countHeader="Product parts" rows={bands} testId="coverage-band" />
      <OutputTable quantities={data.quantities} />
    </div>
  );
}

/**
 * Actuals quality coverage (AN02), owner 13 Dec 2026: the KPI row, then one card — per product slice behind the shown
 * runs the actuals quality state and coverage band, and measured vs estimated output per unit of measure, the server's
 * counts and sums of the stored actuals results. The title repeats the view (screen readers only); the card keeps its
 * Provisional mark and its one "!" (incomplete totals, "approved" under Approved only).
 */
export function QualityTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useActualsQuality(qualityQuery(scope), env.timezone);
  const data = query.data?.data;
  const { number } = useNumberFormat();
  return (
    <div className="space-y-4">
      {data && data.periods > 0 && <QualityKpis scope={scope} data={data} />}
      <AnalyticsCard
        title="Actuals quality coverage"
        testId="pla-quality"
        query={query}
        response={query.data}
        approvedOnly={scope.approvedOnly}
        isEmpty={data?.periods === 0}
        emptyText="No production periods in this scope."
        titleHidden
        splitHead
        help={data ? qualityCardHelp(data.slices, number) : undefined}
      >
        {data && <QualityTables data={data} />}
      </AnalyticsCard>
    </div>
  );
}
