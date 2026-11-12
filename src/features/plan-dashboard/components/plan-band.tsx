import { Link } from 'react-router-dom';
import type { PlanView } from '@/api/v2/types/plans';
import { PageBand } from '@/features/ux-kit/band';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { usePeriodGridParams } from '../hooks/use-period-grid-params';
import { planMetaText } from '../model/plan-meta';
import { PeriodGridFilters } from './period-grid-filters';
import { PlanSelect } from './plan-select';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

export interface PlanBandProps {
  planId: string;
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

/** "Plan ↗" (the plan's own page, the main exit) and "Plans ↗" (the plan list) at the band's far end (ruling 9). */
function PlanExits({ planId }: { planId: string }) {
  return (
    <>
      <Link to={`/planning/plans/${planId}`} className={MAIN_EXIT}>
        Plan
        <ExitGlyph />
      </Link>
      <Link to="/planning" className={EXIT}>
        Plans
        <ExitGlyph />
      </Link>
    </>
  );
}

/**
 * The plan dashboard's band (page 9 rulings 3–9): the plan selector with its steppers first, the unit, version and
 * version state, the grid's filters, and the exits. It renders while the plan loads or fails, so another plan can be
 * chosen; the meta and the filters wait for the plan.
 */
export function PlanBand({ planId, plan, unitName, timezone }: PlanBandProps) {
  // the phone summary (UI review X2): the plan, its unit and version, as the band shows them
  const summary = plan ? `${plan.name} · ${planMetaText(unitName, plan.version.version)}` : 'Plan';
  return (
    <PageBand label="Plan" testId="plan-band" end={<PlanExits planId={planId} />} summary={summary}>
      <PlanSelect planId={planId} planName={plan?.name ?? null} />
      {plan && (
        <span className="inline-flex h-9 items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
          <span>{planMetaText(unitName, plan.version.version)}</span>
          <VersionStateBadge state={plan.version.approvalState} />
        </span>
      )}
      {plan && <GridFilters plan={plan} timezone={timezone} />}
    </PageBand>
  );
}
