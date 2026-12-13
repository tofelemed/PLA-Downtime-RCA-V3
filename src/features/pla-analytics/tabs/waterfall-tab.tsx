import { lazy, Suspense } from 'react';
import { Link, useNavigate, type To } from 'react-router-dom';
import { useScopeWaterfall } from '@/api/v2/queries/pla-analytics';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { DataTable, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Quantity } from '@/features/ux-kit/quantity';
import { formatQuantity, QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { waterfallQuery, type AnalyticsScope } from '../model/analytics-scope';
import { capacityGapLink, statementLink, waterfallBarLink } from '../model/links';
import { ClosesBadge, IncompleteGlyph } from './waterfall-notes';
import { waterfallBarLabel } from '@/features/plan-dashboard/model/display';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { DeclaredUnavailable } from '../components/declared-unavailable';
import { CLOSING, OPENING, waterfallHelp } from '../model/waterfall-help';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { EntityIcon } from '@/lib/icons';

const WaterfallChart = lazy(() => import('@/features/plan-dashboard/components/waterfall-chart').then((m) => ({ default: m.WaterfallChart })));

type Bar = ScopeWaterfallView['bars'][number];
type LinkOf = (bar: Bar) => To | null;

/** A row's name: the link to the records behind the bar (the row's keyboard path; the whole row answers the pointer), else text. */
function BarName({ bar, to }: { bar: Bar; to: To | null }) {
  const testProps = { 'data-testid': 'waterfall-bar', 'data-key': bar.key, 'data-delta': bar.delta ?? '', 'data-end': bar.end };
  if (!to) return <span {...testProps}>{waterfallBarLabel(bar)}</span>;
  return (
    <Link to={to} className="text-inherit no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" {...testProps}>
      {waterfallBarLabel(bar)}
    </Link>
  );
}

/** Step, its change and the level after it, one value per cell, the unit once in each heading; a total has no change. */
function columnsOf(uom: string | null, linkOf: LinkOf, quantity: (value: string | null) => string): Array<DataTableColumn<Bar>> {
  return [
    { id: 'bar', header: 'Step', cell: (bar) => <BarName bar={bar} to={linkOf(bar)} /> },
    { id: 'delta', ...unitHeading('Change', uom), align: 'right', nowrap: true, cell: (bar) => (bar.kind === 'total' ? '' : quantity(bar.delta)) },
    { id: 'end', ...unitHeading('Running total', uom), align: 'right', nowrap: true, cell: (bar) => quantity(bar.end) },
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
 * The overview card (owner D6, 11 Nov 2026; owner P01; owner 13 Dec 2026): the totals as KPI cards that drill down, the
 * chart beside its values table — a bar and its row open the records behind it; the identity behind the title's "?",
 * incomplete data as its "!", the server's close check as a badge.
 */
function ScopeWaterfall({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useScopeWaterfall(waterfallQuery(scope), env.timezone);
  const response = query.data;
  const data = response?.data;
  const help = useWaterfallHelp(scope, data);
  return (
    <AnalyticsCard
      title={`Waterfall · ${scope.ledger === 'plan' ? 'target → actual' : 'capacity → good'}`}
      testId="pla-waterfall"
      query={query}
      response={response}
      isEmpty={data !== undefined && data.bars.length === 0}
      emptyText="No computable period in this scope for this ledger."
      help={help}
      titleAside={response && data ? <IncompleteGlyph response={response} approvedOnly={scope.approvedOnly} /> : undefined}
      badge={data ? <ClosesBadge closes={data.closes} /> : undefined}
    >
      {response && data && <WaterfallBody data={data} scope={scope} />}
    </AnalyticsCard>
  );
}

/** The figures: the totals, then the chart beside the bar values (stacked below 1280 px). */
function WaterfallBody({ data, scope }: { data: ScopeWaterfallView; scope: AnalyticsScope }) {
  const linkOf: LinkOf = (bar) => waterfallBarLink(scope, bar.key);
  return (
    <div className="space-y-4" data-testid="waterfall" data-ledger={data.ledger} data-closes={String(data.closes)} data-opening={data.opening ?? ''} data-closing={data.closing ?? ''}>
      <WaterfallTotals data={data} scope={scope} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start">
        <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
          <WaterfallChart bars={data.bars} uom={data.uom} barLink={linkOf} />
        </Suspense>
        <WaterfallValues data={data} linkOf={linkOf} />
      </div>
    </div>
  );
}

/**
 * Every bar's server figures as the global table (owner 13 Dec 2026: no "View values" disclosure): compact, a row that
 * leads somewhere is clickable as a whole (its name is the link), the others are plain rows.
 */
function WaterfallValues({ data, linkOf }: { data: ScopeWaterfallView; linkOf: LinkOf }) {
  const navigate = useNavigate();
  const { decimal } = useNumberFormat();
  const quantity = (value: string | null) => decimal(value, QUANTITY_DIGITS);
  return (
    <DataTable
      caption="Waterfall bars"
      columns={columnsOf(data.uom, linkOf, quantity)}
      rows={data.bars}
      getRowKey={(bar) => bar.key}
      pager="none"
      density="compact"
      onRowClick={(bar) => {
        const to = linkOf(bar);
        if (to) navigate(to);
      }}
      canActivateRow={(bar) => linkOf(bar) !== null}
      rowsHaveLink
    />
  );
}

/** The card's "?": the identity with the live figures in the plant's digits. */
function useWaterfallHelp(scope: AnalyticsScope, data: ScopeWaterfallView | undefined) {
  const { digits } = useNumberFormat();
  return waterfallHelp({
    ledger: scope.ledger === 'plan' ? 'plan' : 'capacity',
    data,
    quantity: (value) => formatQuantity(value, data?.uom, QUANTITY_DIGITS, digits),
  });
}

/**
 * Where the waterfall starts and ends as KPI cards (owner P01: label, icon, value; the meaning on hover), each opening
 * the rows behind it: the statement's per-day Planned / Actual, or the capacity ledger's rates.
 */
function WaterfallTotals({ data, scope }: { data: ScopeWaterfallView; scope: AnalyticsScope }) {
  const opening = OPENING[scope.ledger === 'plan' ? 'plan' : 'capacity'];
  return (
    <KpiCardGrid columns={4}>
      <KpiCard label={opening.term} value={<Quantity value={data.opening} uom={data.uom} />} to={scope.ledger === 'plan' ? statementLink(scope) : capacityGapLink(scope)} icon={EntityIcon.plan} caption={opening.text} testId="waterfall-total-opening" />
      <KpiCard label={CLOSING.term} value={<Quantity value={data.closing} uom={data.uom} />} to={statementLink(scope)} icon={EntityIcon.plant} caption={CLOSING.text} testId="waterfall-total-closing" />
    </KpiCardGrid>
  );
}
