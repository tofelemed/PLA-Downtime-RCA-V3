import { lazy, Suspense } from 'react';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import { Skeleton } from '@/components/ui/skeleton';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { cn } from '@/lib/utils';
import type { AnalyticsScope } from '../model/analytics-scope';
import { valuationBars, type ValuationRow } from '../model/valuation-page';
import { ValuationKpis } from './valuation-kpis';
import { ValuationTable, type ValuationTableKind } from './valuation-table';

const ValueBars = lazy(() => import('./value-bars').then((m) => ({ default: m.ValueBars })));

const BAR_NOUN: Readonly<Record<ValuationTableKind, [string, string]>> = { unit: ['unit', 'units'], component: ['component', 'components'] };

export interface ValuationBodyProps {
  report: LossValueReportView;
  rows: readonly ValuationRow[];
  kind: ValuationTableKind;
  scope: AnalyticsScope;
  /** the view prices hours (operational cost) */
  byTime?: boolean;
}

/** The KPI row, then a bento: the chart of the largest values beside the table of every row (the table alone when nothing is drawable). */
export function ValuationBody({ report, rows, kind, scope, byTime }: ValuationBodyProps) {
  const bars = valuationBars(rows);
  const usd = report.total.currencies.find((entry) => entry.currency === REPORTING_CURRENCY) ?? null;
  return (
    <div className="space-y-4">
      <ValuationKpis report={report} scope={scope} totalLabel={kind === 'unit' ? 'Loss value' : 'Economic impact'} byTime={byTime} />
      <div className={cn('grid items-start gap-4', bars.length > 0 && 'xl:grid-cols-2')}>
        {bars.length > 0 && (
          <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
            <ValueBars bars={bars} noun={BAR_NOUN[kind]} />
          </Suspense>
        )}
        <ValuationTable kind={kind} rows={rows} total={usd} />
      </div>
    </div>
  );
}

