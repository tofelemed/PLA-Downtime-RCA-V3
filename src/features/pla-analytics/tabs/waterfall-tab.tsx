import { lazy, Suspense, type ReactNode } from 'react';
import { Link, type To } from 'react-router-dom';
import { useScopeWaterfall } from '@/api/v2/queries/pla-analytics';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Quantity } from '@/features/ux-kit/quantity';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { KpiTile, type KpiTileSpec } from '../dashboard/kpi-tile';
import { waterfallQuery, type AnalyticsScope } from '../model/analytics-scope';
import { capacityGapLink, statementLink, waterfallBarLink } from '../model/links';
import { ClosesBadge, IncompleteNote, WaterfallDetails } from './waterfall-notes';
import { waterfallBarLabel } from '@/features/plan-dashboard/model/display';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { DeclaredUnavailable } from '../components/declared-unavailable';

const WaterfallChart = lazy(() => import('@/features/plan-dashboard/components/waterfall-chart').then((m) => ({ default: m.WaterfallChart })));

type Bar = ScopeWaterfallView['bars'][number];

function BarLabel({ bar, to }: { bar: Bar; to: To | null }) {
  const testProps = { 'data-testid': 'waterfall-bar', 'data-key': bar.key, 'data-delta': bar.delta ?? '', 'data-end': bar.end };
  return to ? <Link to={to} className="text-primary underline underline-offset-4" {...testProps}>{waterfallBarLabel(bar)}</Link> : <span {...testProps}>{waterfallBarLabel(bar)}</span>;
}

/** The bars that lead somewhere (loss events of an OEE component, reconciliation), as keyboard-reachable links. */
function BarDrills({ bars, linkOf }: { bars: readonly Bar[]; linkOf: (bar: Bar) => To | null }) {
  const linked = bars.flatMap((bar) => {
    const to = linkOf(bar);
    return to ? [{ bar, to }] : [];
  });
  if (linked.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" data-testid="waterfall-drills">
      <span className="text-muted-foreground">Show what is behind a bar:</span>
      {linked.map(({ bar, to }) => (
        <Link key={bar.key} to={to} className="text-primary underline underline-offset-4" data-testid="waterfall-drill" data-key={bar.key}>
          {waterfallBarLabel(bar)}
        </Link>
      ))}
    </p>
  );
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
  const { isDeclared } = useLossAccountingMode();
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
  return (
    <AnalyticsCard
      title={`Waterfall · ${scope.ledger === 'plan' ? 'target → actual' : 'capacity → good'}`}
      testId="pla-waterfall"
      query={query}
      response={response}
      isEmpty={data !== undefined && data.bars.length === 0}
      emptyText="No computable period in this scope for this ledger."
      help={waterfallHelp(scope, response ? <WaterfallDetails response={response} timeZone={env.timezone} /> : null)}
      actions={data ? <ClosesBadge closes={data.closes} /> : undefined}
    >
      {response && data && (
        <div className="space-y-3" data-testid="waterfall" data-ledger={data.ledger} data-closes={String(data.closes)} data-opening={data.opening ?? ''} data-closing={data.closing ?? ''}>
          <WaterfallTotals data={data} scope={scope} />
          <IncompleteNote response={response} approvedOnly={scope.approvedOnly} />
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <WaterfallChart bars={data.bars} uom={data.uom} barLink={linkOf} />
          </Suspense>
          <BarDrills bars={data.bars} linkOf={linkOf} />
          <details><summary className="cursor-pointer text-sm text-primary">View waterfall values</summary>
            <DataTable caption="Waterfall bars" columns={columnsOf(data.uom, linkOf)} rows={data.bars} getRowKey={(bar) => bar.key} pager="none" density="compact" />
          </details>
        </div>
      )}
    </AnalyticsCard>
  );
}

const OPENING: Readonly<Record<'plan' | 'capacity', Required<Pick<KpiTileSpec, 'title' | 'info'>>>> = {
  plan: { title: 'Plan target', info: 'Planned production from the approved plan for the selected periods. The waterfall starts here and steps down through each loss to actual good output.' },
  capacity: { title: 'Sustained capacity', info: 'What the unit can make at its approved sustained rate over the full time of the selected periods, before planned downtime is taken off. The waterfall starts here.' },
};
const CLOSING = { title: 'Actual good output', info: 'On-spec product made in the selected periods. Off-grade output is a quality loss, not counted here. The waterfall ends here.' } as const;

/** The overview card's help (owner D10): the tiles' meanings, where the bars lead, and the data basis — no "?" per tile. */
function waterfallHelp(scope: AnalyticsScope, basis: ReactNode): CardHelpContent {
  const opening = OPENING[scope.ledger === 'plan' ? 'plan' : 'capacity'];
  return {
    eyebrow: 'Production loss analysis',
    sections: [
      { heading: 'Figures', terms: [{ term: opening.title, text: opening.info }, { term: CLOSING.title, text: CLOSING.info }] },
      { heading: 'Where the figures lead', text: 'Per day ↗ opens the Accounting statement rows; Rates ↗ the approved rates. A loss bar opens its loss events, quality its lot dispositions, Unaccounted the reconciliation.' },
      ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
    ],
  };
}

/**
 * Where the waterfall starts and ends, as the dashboard's KPI tiles (uppercase label; meanings in the card help), each drilling
 * down to the rows behind it (owner rule): the statement's per-day Planned / Actual, the capacity ledger's rates.
 */
function WaterfallTotals({ data, scope }: { data: ScopeWaterfallView; scope: AnalyticsScope }) {
  const plan = scope.ledger === 'plan';
  const opening = plan ? { to: statementLink(scope), label: 'Per day' } : { to: capacityGapLink(scope), label: 'Rates' };
  return <div className="grid grid-cols-2 gap-3">
    <KpiTile spec={{ title: OPENING[plan ? 'plan' : 'capacity'].title }} value={<Quantity value={data.opening} uom={data.uom} />} testId="waterfall-total-opening" drill={opening} />
    <KpiTile spec={{ title: CLOSING.title }} value={<Quantity value={data.closing} uom={data.uom} />} testId="waterfall-total-closing" drill={{ to: statementLink(scope), label: 'Per day' }} />
  </div>;
}
