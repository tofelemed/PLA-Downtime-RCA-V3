import { Link } from 'react-router-dom';
import type { PlanView } from '@/api/v2/types/plans';
import { PageBand, type BandSecondLine } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { useGridFilterSummary } from '../hooks/use-grid-filter-summary';
import { usePeriodGridParams } from '../hooks/use-period-grid-params';
import { planMetaText } from '../model/plan-meta';
import { OutsidePlanNote } from './outside-plan-note';
import { PeriodGridFilters } from './period-grid-filters';
import { PlanSelect } from './plan-select';

export interface PlanBandProps {
  /** the open plan; null on `/period-accounting` while no plan is chosen (UI review 9.1) */
  planId: string | null;
  /** the open plan once loaded (its meta and the grid's filters wait for it) */
  plan: PlanView | null;
  unitName: string;
  timezone: string;
}

const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';
const EXIT = 'text-sm font-medium text-primary hover:underline';

/** The grid's filters, read from and written to the URL the grid reads. */
function GridFilters({ plan, timezone }: { plan: PlanView; timezone: string }) {
  const { params, onParam, bounds } = usePeriodGridParams({ from: plan.version.validFrom, to: plan.version.validTo }, timezone);
  return <PeriodGridFilters params={params} onParam={onParam} view={params.view} onView={(next) => onParam('view', next === 'approved' ? 'approved' : '')} bounds={bounds} />;
}

/** The notice for a "Go to date" outside the plan, the band's last line. */
function GridDateNote({ plan, timezone }: { plan: PlanView; timezone: string }) {
  const { params, bounds } = usePeriodGridParams({ from: plan.version.validFrom, to: plan.version.validTo }, timezone);
  return <OutsidePlanNote date={params.date} bounds={bounds} />;
}

/**
 * "Plan ↗" (the plan's own page: versions, preview, approval; the main exit) and "All plans ↗" (the plan list) at the
 * band's far end (ruling 9, UI review 9.13: two words apart, one exit glyph). With no plan chosen only the list.
 */
function PlanExits({ planId }: { planId: string | null }) {
  return (
    <>
      {planId && (
        <Link to={`/planning/plans/${planId}`} className={MAIN_EXIT}>
          Plan
          <ExitGlyph />
        </Link>
      )}
      <Link to="/planning" className={EXIT}>
        All plans
        <ExitGlyph />
      </Link>
    </>
  );
}

/**
 * The plan dashboard's band (page 9 rulings 3–9), two planned lines (UI review 9.5, X18): line 1 the plan — selector
 * with its steppers, unit · version and its state — with the exits at the far end; line 2 the grid's filters, which
 * fold into one button and a sheet below 640 px (9.8). It renders while the plan loads or fails, and with no plan
 * chosen, so a plan can be chosen; the meta and the filters wait for the plan.
 */
export function PlanBand({ planId, plan, unitName, timezone }: PlanBandProps) {
  const summary = useGridFilterSummary();
  // an open plan keeps the two-line band while it loads, so the selector is not rebuilt when the plan arrives
  const second: BandSecondLine | undefined = planId
    ? { label: 'Filters', summary, content: plan && <GridFilters plan={plan} timezone={timezone} />, note: plan && <GridDateNote plan={plan} timezone={timezone} /> }
    : undefined;
  return (
    <PageBand label="Plan" testId="plan-band" end={<PlanExits planId={planId} />} second={second}>
      <PlanSelect planId={planId} planName={plan?.name ?? null} />
      {plan && (
        <span className="inline-flex h-9 items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
          <span>{planMetaText(unitName, plan.version.version)}</span>
          <VersionStateBadge state={plan.version.approvalState} />
        </span>
      )}
    </PageBand>
  );
}
