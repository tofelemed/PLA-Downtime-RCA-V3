import { usePeriodSummaryList } from '@/api/v2/queries/period-summaries';
import type { PeriodSummaryView, RevisionSelector } from '@/api/v2/types/period-overview';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { DataTable } from '@/features/ux-kit/data-table';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarPreference } from '@/lib/dates';
import { usePeriodGrid, type PeriodGridQuery } from '../hooks/use-period-grid';
import { usePeriodGridParams } from '../hooks/use-period-grid-params';
import { residualStatesOf, type ResidualFilter } from '../model/period-grid-params';
import { periodGridHelp, slaPolicyVersionOf } from '../model/period-grid-help';
import { sharedUom } from '../model/period-grid-units';
import { listRegime } from '../model/period-regime';
import { periodRowLabel } from '../model/period-row-label';
import { planBasisText, planCrossesYear, planWindowText } from '../model/plan-facts';
import { periodGridColumns, periodStackedColumns, type GridMode } from './period-grid-columns';

/** What a row hands to the period page: the grid's revision choice and its filters for the way back (ruling 19). */
export interface PeriodOpen {
  view: RevisionSelector;
  gridSearch: string;
}

export interface PeriodGridProps {
  unitId: string;
  from: string;
  to: string;
  timezone: string;
  /** false when the plan's periods were never generated: the empty state says so (page 9 ruling 7) */
  generated?: boolean;
  /** the plan's basis and header target, said once in the card's help (page 9 ruling 20) */
  plan?: Pick<PlanVersionView, 'basis' | 'headerTarget'>;
  onOpen: (period: PeriodSummaryView, open: PeriodOpen) => void;
}

/** What the card needs besides its rows. */
interface CardContext {
  timezone: string;
  emptyText: string;
  /** the policy in force: each row reads its own run's basis and grain, the header the listed rows' */
  mode: GridMode;
  windowFrom: string;
  planWindow: { from: string; to: string };
  plan?: PeriodGridProps['plan'];
  withYear: boolean;
  onOpen: (period: PeriodSummaryView) => void;
}

/**
 * The shared report table look; the grid shows the plan ledger, never provisional figures. Its own empty texts (not
 * generated, no periods, no match) replace the generic "No data for these dates" (page 9 ruling 7, SME S3).
 */
const GRID_LOOK = { provisional: false, ownEmpty: true } as const;

type ListState = Pick<ReturnType<typeof usePeriodGrid>, 'rows' | 'pager' | 'status'>;

function emptyTextOf(generated: boolean, filtered: boolean): string {
  if (!generated) return 'Plan periods not generated yet: generate and approve the plan first.';
  return filtered ? 'No production periods match these filters.' : 'No production periods in the plan window yet: generate and approve the plan first.';
}

/**
 * The "Production periods" card: one help button (D10, ruling 10) and the compact report table of the listed rows.
 * From 640 px the Period column stays at the start edge while the figures scroll (UI review 9.7, X5); below it each
 * period is one stacked row (9.3, X16).
 */
function GridCard({ list, ctx }: { list: ListState; ctx: CardContext }) {
  const pref = useCalendarPreference();
  const { decimal } = useNumberFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const regime = listRegime(list.rows, ctx.mode);
  const window = planWindowText(ctx.planWindow.from, ctx.planWindow.to, ctx.timezone, pref);
  const planBasis = ctx.plan ? planBasisText(ctx.plan, decimal) : undefined;
  const help = periodGridHelp({ regime, window, planBasis, slaVersion: slaPolicyVersionOf(list.rows), timezone: ctx.timezone });
  return (
    <ReportCard title="Production periods" testId="period-grid" help={help} attributes={{ 'data-window-from': ctx.windowFrom }}>
      <DataTable
        caption="Production periods"
        columns={(wide ? periodGridColumns : periodStackedColumns)(ctx.timezone, pref, regime, { uom: sharedUom(list.rows), withYear: ctx.withYear })}
        rows={list.rows}
        getRowKey={(row) => row.periodId}
        pager={list.pager}
        status={list.status}
        density="compact"
        stickyFirstColumn={wide}
        empty={{ title: 'No periods', text: ctx.emptyText }}
        onRowClick={ctx.onOpen}
        rowLabel={(row) => `Open period ${periodRowLabel(row, row.isDayGrain ?? ctx.mode.isDay, pref, ctx.withYear)}`}
      />
    </ReportCard>
  );
}

/** Pages of 20 (one keyset page each). */
function PagedCard({ query, ctx }: { query: PeriodGridQuery; ctx: CardContext }) {
  return <GridCard list={usePeriodGrid(query)} ctx={ctx} />;
}

/** Residual-filtered: a filtered server page may be short while more follow, so the list fills and grows ("Show more"). */
function ResidualCard({ query, residual, ctx }: { query: PeriodGridQuery; residual: ResidualFilter; ctx: CardContext }) {
  const list = usePeriodSummaryList(
    { unitIds: [query.unitId], from: query.from, to: query.to, view: query.view, workflowState: query.workflow ? [query.workflow] : undefined, residualStates: residualStatesOf(residual) },
    'period-grid-residual',
  );
  return <GridCard list={list} ctx={ctx} />;
}

/**
 * Period grid: one row per production period of the plan's unit and window with the server's plan-ledger figures,
 * 20 per page. Its filters (workflow state, Unaccounted, shown revision, "Go to date") sit in the page's band and live
 * in the URL, so a filtered grid can be linked. A row opens the period's workspace on the grid's revision.
 */
function PeriodGridBody({ unitId, from, to, timezone, generated = true, plan: planFacts, onOpen }: PeriodGridProps) {
  const pref = useCalendarPreference();
  const plan = { from, to };
  const { params, window, bounds, gridSearch } = usePeriodGridParams(plan, timezone);
  const query: PeriodGridQuery = { unitId, from: window.from, to: window.to, workflow: params.workflow, view: params.view };
  const { isDay, isDeclared } = useLossAccountingMode(unitId);
  const ctx: CardContext = {
    timezone,
    emptyText: emptyTextOf(generated, Boolean(params.workflow || params.date || params.residual)),
    mode: { isDay, isDeclared },
    windowFrom: window.from,
    planWindow: plan,
    plan: planFacts,
    withYear: planCrossesYear(bounds, pref.calendar),
    onOpen: (row) => onOpen(row, { view: params.view, gridSearch }),
  };
  return params.residual ? <ResidualCard query={query} residual={params.residual} ctx={ctx} /> : <PagedCard query={query} ctx={ctx} />;
}

/** The period list card of `/plans/:planId`: compact report-look table, filtered from the band. */
export function PeriodGrid(props: PeriodGridProps) {
  return (
    <ReportLookContext.Provider value={GRID_LOOK}>
      <PeriodGridBody {...props} />
    </ReportLookContext.Provider>
  );
}
