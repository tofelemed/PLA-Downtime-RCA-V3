import { lazy, Suspense } from 'react';
import { Link, type To } from 'react-router-dom';
import { useScopeWaterfall } from '@/api/v2/queries/pla-analytics';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Quantity } from '@/features/ux-kit/quantity';
import { formatQuantity, QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { ChartDrills, type ChartDrillItem } from '../components/chart-drills';
import { KpiTile } from '../dashboard/kpi-tile';
import { waterfallQuery, type AnalyticsScope } from '../model/analytics-scope';
import { capacityGapLink, statementLink, waterfallBarLink } from '../model/links';
import { ClosesBadge, IncompleteNote, WaterfallDetails } from './waterfall-notes';
import { waterfallBarLabel } from '@/features/plan-dashboard/model/display';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { DeclaredUnavailable } from '../components/declared-unavailable';
import { CLOSING, OPENING, waterfallHelp } from '../model/waterfall-help';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

const WaterfallChart = lazy(() => import('@/features/plan-dashboard/components/waterfall-chart').then((m) => ({ default: m.WaterfallChart })));

type Bar = ScopeWaterfallView['bars'][number];
type WaterfallResponse = AnalyticsResponse<ScopeWaterfallView>;

function BarLabel({ bar, to }: { bar: Bar; to: To | null }) {
  const testProps = { 'data-testid': 'waterfall-bar', 'data-key': bar.key, 'data-delta': bar.delta ?? '', 'data-end': bar.end };
  return to ? <Link to={to} className={LINK_CLASS} {...testProps}>{waterfallBarLabel(bar)}</Link> : <span {...testProps}>{waterfallBarLabel(bar)}</span>;
}

/** The bars that lead somewhere (loss events of an OEE component, reconciliation), for the drill row under the chart. */
function barDrills(bars: readonly Bar[], linkOf: (bar: Bar) => To | null): ChartDrillItem[] {
  return bars.flatMap((bar) => {
    const to = linkOf(bar);
    return to ? [{ key: bar.key, label: waterfallBarLabel(bar), to }] : [];
  });
}

function columnsOf(uom: string | null, linkOf: (bar: Bar) => To | null): Array<DataTableColumn<Bar>> {
  return [
    { id: 'bar', header: 'Bar', cell: (bar) => <BarLabel bar={bar} to={linkOf(bar)} /> },
    { id: 'delta', header: 'Change', align: 'right', nowrap: true, cell: (bar) => (bar.delta === null ? '—' : <Quantity value={bar.delta} uom={uom} />) },
    { id: 'end', header: 'Running total', align: 'right', nowrap: true, cell: (bar) => <Quantity value={bar.end} uom={uom} /> },
  ];
}

/**
 * Plan or capacity waterfall of the whole scope (AN02): the server's bars from plan target (or capacity)
 * through every loss kind, tolerance, residual / overproduction to actual, each with start and end;
 * "closes to actual" is the server's exact check, excluded slices are counted with their reasons.
 */
export function WaterfallTab({ scope }: { scope: AnalyticsScope }) {
  const { declared: isDeclared } = useScopeDeclared(scope.unitIds);
  if (isDeclared && scope.ledger === 'capacity') return <DeclaredUnavailable />;
  return <ScopeWaterfall scope={scope} />;
}

/**
 * The overview card (owner D6, 11 Nov 2026): the totals as tiles that drill down, one incomplete-data note, the
 * chart and its drills; where the figures come from behind the title's "?"; the server's close check as a badge.
 */
function ScopeWaterfall({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useScopeWaterfall(waterfallQuery(scope), env.timezone);
  const response = query.data;
  const data = response?.data;
  const linkOf = (bar: Bar) => waterfallBarLink(scope, bar.key);
  const help = useWaterfallHelp(scope, response, env.timezone);
  return (
    <AnalyticsCard
      title={`Waterfall · ${scope.ledger === 'plan' ? 'target → actual' : 'capacity → good'}`}
      testId="pla-waterfall"
      query={query}
      response={response}
      isEmpty={data !== undefined && data.bars.length === 0}
      emptyText="No computable period in this scope for this ledger."
      help={help}
      // both badges by the title, the help button alone at the top right (UI review 1.10)
      badge={data ? <ClosesBadge closes={data.closes} /> : undefined}
    >
      {response && data && (
        <div className="space-y-3" data-testid="waterfall" data-ledger={data.ledger} data-closes={String(data.closes)} data-opening={data.opening ?? ''} data-closing={data.closing ?? ''}>
          <WaterfallTotals data={data} scope={scope} />
          <IncompleteNote response={response} approvedOnly={scope.approvedOnly} />
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <WaterfallChart bars={data.bars} uom={data.uom} barLink={linkOf} />
          </Suspense>
          <ChartDrills lead="Show what is behind a bar:" items={barDrills(data.bars, linkOf)} testId="waterfall-drills" itemTestId="waterfall-drill" />
          <details><summary className="cursor-pointer text-sm text-primary">View waterfall values</summary>
            <DataTable caption="Waterfall bars" columns={columnsOf(data.uom, linkOf)} rows={data.bars} getRowKey={(bar) => bar.key} pager="none" density="compact" />
          </details>
        </div>
      )}
    </AnalyticsCard>
  );
}

/** The card's help with the live figures in the plant's digits and the data basis (UI review 1.4). */
function useWaterfallHelp(scope: AnalyticsScope, response: WaterfallResponse | undefined, timeZone: string) {
  const { digits } = useNumberFormat();
  const data = response?.data;
  return waterfallHelp({
    ledger: scope.ledger === 'plan' ? 'plan' : 'capacity',
    data,
    quantity: (value) => formatQuantity(value, data?.uom, QUANTITY_DIGITS, digits),
    basis: response ? <WaterfallDetails response={response} timeZone={timeZone} /> : null,
  });
}

/**
 * Where the waterfall starts and ends, as the dashboard's KPI tiles (uppercase label; meanings in the card help), each drilling
 * down to the rows behind it (owner rule): the statement's per-day Planned / Actual, the capacity ledger's rates.
 */
function WaterfallTotals({ data, scope }: { data: ScopeWaterfallView; scope: AnalyticsScope }) {
  const plan = scope.ledger === 'plan';
  const opening = plan ? { to: statementLink(scope), label: 'Per day' } : { to: capacityGapLink(scope), label: 'Rates' };
  return <div className="grid grid-cols-2 gap-3">
    <KpiTile spec={{ title: OPENING[plan ? 'plan' : 'capacity'].term }} value={<Quantity value={data.opening} uom={data.uom} />} testId="waterfall-total-opening" drill={opening} />
    <KpiTile spec={{ title: CLOSING.term }} value={<Quantity value={data.closing} uom={data.uom} />} testId="waterfall-total-closing" drill={{ to: statementLink(scope), label: 'Per day' }} />
  </div>;
}
